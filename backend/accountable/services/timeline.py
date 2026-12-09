"""Timelines: activities and stage changes for an organization, contact or
deal, merged into one list, newest first, paged with a cursor.

Entries are ordered by (time, kind, id), all descending. The cursor names the
last entry shown, so the next page starts right after it with no gaps or
repeats, even when many entries share a time.
"""

from datetime import datetime

from sqlalchemy import Connection, and_, literal, or_, select, union_all

from ..db import activities, contacts, deals, organizations, stage_changes
from ..errors import FieldError, NotFound
from ..schemas import TimelineEntry, TimelinePage
from .activities import entry_select, to_entry

PAGE_SIZE = 30

sc_deal = deals.alias("sc_deal")
sc_org = organizations.alias("sc_org")
sc_contact = contacts.alias("sc_contact")


def stage_change_select():
    """Stage changes as timeline entries, with the same columns as activities."""
    return select(
        literal("stage_change").label("kind"),
        stage_changes.c.id,
        literal(None).label("type"),
        literal(None).label("description"),
        stage_changes.c.changed_at.label("occurred_at"),
        literal(None).label("follow_up_date"),
        literal(False).label("follow_up_done"),
        stage_changes.c.from_stage,
        stage_changes.c.to_stage,
        literal(None).label("contact_id"),
        literal(None).label("contact_name"),
        stage_changes.c.deal_id,
        sc_deal.c.name.label("deal_name"),
        sc_org.c.id.label("organization_id"),
        sc_org.c.name.label("organization_name"),
    ).select_from(
        stage_changes.join(sc_deal, sc_deal.c.id == stage_changes.c.deal_id).join(
            sc_org, sc_org.c.id == sc_deal.c.organization_id
        )
    )


def encode_cursor(entry: TimelineEntry) -> str:
    moment = entry.occurred_at.replace(tzinfo=None).isoformat(sep=" ")
    return f"{moment}|{entry.kind}|{entry.id}"


def decode_cursor(cursor: str) -> tuple[datetime, str, int]:
    try:
        moment, kind, entry_id = cursor.split("|")
        if kind not in ("activity", "stage_change"):
            raise ValueError(kind)
        return datetime.fromisoformat(moment), kind, int(entry_id)
    except ValueError as exc:
        raise FieldError({"before": "That cursor isn't valid."}) from exc


def merged(activity_where, stage_change_where, before: str | None, limit: int):
    """The union of both kinds of entry, newest first, after the cursor."""
    parts = []
    if activity_where is not None:
        parts.append(entry_select().where(activity_where))
    if stage_change_where is not None:
        parts.append(stage_change_select().where(stage_change_where))
    union = (
        union_all(*parts).subquery("entries") if len(parts) > 1 else parts[0].subquery("entries")
    )
    query = select(union)
    if before:
        moment, kind, entry_id = decode_cursor(before)
        c = union.c
        query = query.where(
            or_(
                c.occurred_at < moment,
                and_(c.occurred_at == moment, c.kind < kind),
                and_(c.occurred_at == moment, c.kind == kind, c.id < entry_id),
            )
        )
    return query.order_by(union.c.occurred_at.desc(), union.c.kind.desc(), union.c.id.desc()).limit(
        limit
    )


def _page(conn: Connection, query, limit: int) -> TimelinePage:
    rows = conn.execute(query).mappings().all()
    items = [to_entry(r) for r in rows[:limit]]
    next_cursor = encode_cursor(items[-1]) if len(rows) > limit else None
    return TimelinePage(items=items, next_cursor=next_cursor)


def _exists(conn: Connection, table, record_id: int, what: str) -> None:
    if not conn.execute(select(table.c.id).where(table.c.id == record_id)).first():
        raise NotFound(what)


def for_deal(
    conn: Connection, deal_id: int, before: str | None = None, limit: int = PAGE_SIZE
) -> TimelinePage:
    _exists(conn, deals, deal_id, "Deal")
    query = merged(
        activities.c.deal_id == deal_id, stage_changes.c.deal_id == deal_id, before, limit + 1
    )
    return _page(conn, query, limit)


def for_contact(
    conn: Connection, contact_id: int, before: str | None = None, limit: int = PAGE_SIZE
) -> TimelinePage:
    """A contact's activities. Stage changes belong to deals, so they show on
    the deal's and the organization's timelines."""
    _exists(conn, contacts, contact_id, "Contact")
    query = merged(activities.c.contact_id == contact_id, None, before, limit + 1)
    return _page(conn, query, limit)


def for_organization(
    conn: Connection, organization_id: int, before: str | None = None, limit: int = PAGE_SIZE
) -> TimelinePage:
    """Every activity on the organization's contacts and deals (each once),
    and every stage change of its deals."""
    _exists(conn, organizations, organization_id, "Organization")
    org_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    org_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    query = merged(
        or_(activities.c.contact_id.in_(org_contacts), activities.c.deal_id.in_(org_deals)),
        stage_changes.c.deal_id.in_(org_deals),
        before,
        limit + 1,
    )
    return _page(conn, query, limit)


def recent(conn: Connection, limit: int = 7) -> list[TimelineEntry]:
    """The newest activities and stage changes across everything. Each kind's
    newest few come from its time index first, so this doesn't sort every
    entry there is."""
    newest_activities = (
        entry_select()
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(limit)
        .subquery()
    )
    newest_changes = (
        stage_change_select()
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
        .subquery()
    )
    union = union_all(select(newest_activities), select(newest_changes)).subquery("entries")
    query = (
        select(union)
        .order_by(union.c.occurred_at.desc(), union.c.kind.desc(), union.c.id.desc())
        .limit(limit)
    )
    return [to_entry(r) for r in conn.execute(query).mappings()]
