"""Activities: log, edit, mark done and delete, and the follow-up groups."""

from datetime import timedelta

from sqlalchemy import Connection, and_, func, insert, literal, select, update

from .. import clock
from ..db import activities, contacts, deals, organizations
from ..errors import FieldError, NotFound
from ..schemas import (
    Activity,
    ActivityCreate,
    ActivityUpdate,
    FollowUpGroup,
    FollowUps,
    TimelineEntry,
)

FOLLOW_UP_LIMIT = 100

act_contact = contacts.alias("act_contact")
act_deal = deals.alias("act_deal")
deal_org = organizations.alias("deal_org")
contact_org = organizations.alias("contact_org")


def entry_select():
    """Activities as timeline entries, with the names of what they link to."""
    return select(
        literal("activity").label("kind"),
        activities.c.id,
        activities.c.type,
        activities.c.description,
        activities.c.occurred_at,
        activities.c.follow_up_date,
        activities.c.follow_up_done,
        literal(None).label("from_stage"),
        literal(None).label("to_stage"),
        activities.c.contact_id,
        (act_contact.c.first_name + literal(" ") + act_contact.c.last_name).label("contact_name"),
        activities.c.deal_id,
        act_deal.c.name.label("deal_name"),
        func.coalesce(deal_org.c.id, contact_org.c.id).label("organization_id"),
        func.coalesce(deal_org.c.name, contact_org.c.name).label("organization_name"),
    ).select_from(
        activities.outerjoin(act_contact, act_contact.c.id == activities.c.contact_id)
        .outerjoin(act_deal, act_deal.c.id == activities.c.deal_id)
        .outerjoin(deal_org, deal_org.c.id == act_deal.c.organization_id)
        .outerjoin(contact_org, contact_org.c.id == act_contact.c.organization_id)
    )


def _ref(row, prefix: str):
    ref_id = row[f"{prefix}_id"]
    return {"id": ref_id, "name": row[f"{prefix}_name"]} if ref_id else None


def to_entry(row, model=TimelineEntry):
    return model(
        kind=row["kind"],
        id=row["id"],
        type=row["type"],
        description=row["description"],
        occurred_at=row["occurred_at"],
        follow_up_date=row["follow_up_date"],
        follow_up_done=bool(row["follow_up_done"]),
        from_stage=row["from_stage"],
        to_stage=row["to_stage"],
        contact=_ref(row, "contact"),
        deal=_ref(row, "deal"),
        organization=_ref(row, "organization"),
    )


def get(conn: Connection, activity_id: int) -> Activity:
    row = conn.execute(entry_select().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("Activity")
    return to_entry(row, Activity)


def _check_links(conn: Connection, contact_id: int | None, deal_id: int | None) -> None:
    if contact_id is None and deal_id is None:
        message = "Choose a contact or a deal."
        raise FieldError({"contact_id": message, "deal_id": message})
    if (
        contact_id is not None
        and not conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first()
    ):
        raise FieldError({"contact_id": "Choose a contact that exists."})
    if (
        deal_id is not None
        and not conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first()
    ):
        raise FieldError({"deal_id": "Choose a deal that exists."})


def create(conn: Connection, data: ActivityCreate) -> Activity:
    contact_id = data.contact_id
    if data.deal_id is not None and contact_id is None:
        # Logged on a deal: link the deal's main contact too, so it shows in
        # both timelines. The link is fixed from now on.
        contact_id = conn.execute(
            select(deals.c.contact_id).where(deals.c.id == data.deal_id)
        ).scalar()
    _check_links(conn, contact_id, data.deal_id)
    activity_id = conn.execute(
        insert(activities)
        .values(
            type=data.type,
            contact_id=contact_id,
            deal_id=data.deal_id,
            description=data.description,
            occurred_at=data.occurred_at or clock.now(),
            follow_up_date=data.follow_up_date,
            follow_up_done=data.follow_up_done,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return get(conn, activity_id)


def update_activity(conn: Connection, activity_id: int, data: ActivityUpdate) -> Activity:
    current = (
        conn.execute(select(activities).where(activities.c.id == activity_id)).mappings().first()
    )
    if current is None:
        raise NotFound("Activity")
    fields = data.model_dump(exclude_unset=True)
    for name in ("type", "description", "occurred_at", "follow_up_done"):
        if name in fields and fields[name] is None:
            raise FieldError({name: "This field is required."})
    _check_links(
        conn,
        fields.get("contact_id", current["contact_id"]),
        fields.get("deal_id", current["deal_id"]),
    )
    if fields:
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**fields))
    return get(conn, activity_id)


def delete(conn: Connection, activity_id: int) -> None:
    result = conn.execute(activities.delete().where(activities.c.id == activity_id))
    if result.rowcount == 0:
        raise NotFound("Activity")


def follow_ups(conn: Connection) -> FollowUps:
    """Open follow-ups: overdue, due today, and due in the next 7 days."""
    today = clock.today()
    # "= 0" rather than "IS 0", so SQLite uses the partial index of open follow-ups.
    open_follow_up = and_(
        activities.c.follow_up_done == False, activities.c.follow_up_date.is_not(None)
    )
    groups = {
        "overdue": activities.c.follow_up_date < today,
        "today": activities.c.follow_up_date == today,
        "upcoming": and_(
            activities.c.follow_up_date > today,
            activities.c.follow_up_date <= today + timedelta(days=7),
        ),
    }
    result = {}
    for name, condition in groups.items():
        where = and_(open_follow_up, condition)
        total = conn.execute(select(func.count()).select_from(activities).where(where)).scalar_one()
        rows = conn.execute(
            entry_select()
            .where(where)
            .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
            .limit(FOLLOW_UP_LIMIT)
        ).mappings()
        result[name] = FollowUpGroup(count=total, items=[to_entry(r) for r in rows])
    return FollowUps(**result)
