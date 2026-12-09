"""Deals: CRUD, the single path for stage changes, and positions."""

from datetime import date

from sqlalchemy import Connection, case, func, insert, literal, select, update

from .. import clock, rules
from ..db import contacts, deals, organizations, stage_changes
from ..errors import FieldError, NotFound
from ..schemas import Deal, DealCreate, DealMove, DealUpdate, DeleteImpact, Page
from . import cleanup
from .common import count_of, order_by, paged, required, search_filter

contact_name = (contacts.c.first_name + literal(" ") + contacts.c.last_name).label("contact_name")
stage_rank = case({key: i for i, key in enumerate(rules.STAGE_KEYS)}, value=deals.c.stage)

SORTS = {
    "name": [deals.c.name],
    "organization": [organizations.c.name],
    "contact": [contacts.c.last_name, contacts.c.first_name],
    "stage": [stage_rank],
    "value": [deals.c.value_cents],
    "probability": [deals.c.probability],
    "expected": [deals.c.value_cents * deals.c.probability],
    "close_date": [deals.c.close_date],
}

STATES = {
    "open": deals.c.stage.in_(rules.OPEN_STAGES),
    "won": deals.c.stage == "won",
    "lost": deals.c.stage == "lost",
}


def base_select():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contact_name,
    ).select_from(
        deals.join(organizations, organizations.c.id == deals.c.organization_id).outerjoin(
            contacts, contacts.c.id == deals.c.contact_id
        )
    )


def to_model(row) -> Deal:
    return Deal(
        id=row["id"],
        name=row["name"],
        organization={"id": row["organization_id"], "name": row["organization_name"]},
        contact={"id": row["contact_id"], "name": row["contact_name"]}
        if row["contact_id"]
        else None,
        stage=row["stage"],
        value_cents=row["value_cents"],
        probability=row["probability"],
        expected_cents=rules.expected_cents(row["value_cents"], row["probability"]),
        close_date=row["close_date"],
        position=row["position"],
        late=rules.is_late(row["stage"], row["close_date"], clock.today()),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def list_deals(
    conn: Connection,
    *,
    search: str | None = None,
    state: str | None = None,
    sort: str = "close_date",
    order: str = "asc",
    page: int = 1,
    page_size: int = 50,
) -> Page[Deal]:
    query = base_select()
    where = search_filter(
        search,
        deals.c.name,
        organizations.c.name,
        contacts.c.first_name,
        contacts.c.last_name,
    )
    if where is not None:
        query = query.where(where)
    if state:
        query = query.where(STATES[state])
    count_query = count_of(query)
    query = query.order_by(*order_by(sort, order, SORTS, deals.c.id))
    rows, total = paged(conn, query, count_query, page, page_size)
    return Page[Deal](
        items=[to_model(r) for r in rows], total=total, page=page, page_size=page_size
    )


def _row(conn: Connection, deal_id: int):
    row = conn.execute(base_select().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("Deal")
    return row


def get(conn: Connection, deal_id: int) -> Deal:
    return to_model(_row(conn, deal_id))


def deals_where(conn: Connection, condition) -> list[Deal]:
    rows = conn.execute(
        base_select().where(condition).order_by(stage_rank, deals.c.close_date, deals.c.id)
    )
    return [to_model(r) for r in rows.mappings()]


def _check_organization(
    conn: Connection, organization_id: int, field: str = "organization_id"
) -> None:
    found = conn.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if not found:
        raise FieldError({field: "Choose an organization that exists."})


def _check_contact(conn: Connection, contact_id: int | None, field: str = "contact_id") -> None:
    if contact_id is None:
        return
    found = conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first()
    if not found:
        raise FieldError({field: "Choose a contact that exists."})


def bottom_position(conn: Connection, stage: str, exclude_id: int | None = None) -> float:
    query = select(func.max(deals.c.position)).where(deals.c.stage == stage)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    current = conn.execute(query).scalar()
    return rules.POSITION_STEP if current is None else current + rules.POSITION_STEP


def record_stage_change(
    conn: Connection, deal_id: int, from_stage: str | None, to_stage: str
) -> None:
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=clock.now()
        )
    )


def change_stage(
    conn: Connection,
    deal_id: int,
    new_stage: str,
    *,
    probability: int | None = None,
    close_date: date | None = None,
    position: float | None = None,
) -> None:
    """The one path for every stage change: from the form, the deal page's
    stage control and the pipeline.

    It sets the stage and its probability (unless one is given with it), sets
    the close date to today for Won and Lost (unless one is given with it),
    moves the card to the bottom of its new column (unless a position is
    given), and records the change in the deal's history.
    """
    current = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar_one()
    if current == new_stage:
        return
    values: dict = {
        "stage": new_stage,
        "probability": rules.STAGE_PROBABILITY[new_stage] if probability is None else probability,
        "position": bottom_position(conn, new_stage, deal_id) if position is None else position,
    }
    if close_date is not None:
        values["close_date"] = close_date
    elif not rules.is_open(new_stage):
        values["close_date"] = clock.today()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    record_stage_change(conn, deal_id, current, new_stage)


def create(conn: Connection, data: DealCreate) -> Deal:
    _check_organization(conn, data.organization_id)
    _check_contact(conn, data.contact_id)
    probability = (
        rules.STAGE_PROBABILITY[data.stage] if data.probability is None else data.probability
    )
    deal_id = conn.execute(
        insert(deals)
        .values(
            name=data.name,
            organization_id=data.organization_id,
            contact_id=data.contact_id,
            stage=data.stage,
            value_cents=data.value_cents,
            probability=probability,
            close_date=data.close_date,
            position=bottom_position(conn, data.stage),
        )
        .returning(deals.c.id)
    ).scalar_one()
    record_stage_change(conn, deal_id, None, data.stage)
    return get(conn, deal_id)


def update_deal(conn: Connection, deal_id: int, data: DealUpdate) -> Deal:
    current = _row(conn, deal_id)
    fields = data.model_dump(exclude_unset=True)
    required(fields, "name", "organization_id", "stage", "value_cents", "close_date")
    if "organization_id" in fields:
        _check_organization(conn, fields["organization_id"])
    if "contact_id" in fields:
        _check_contact(conn, fields["contact_id"])

    new_stage = fields.pop("stage", current["stage"])
    if new_stage != current["stage"]:
        change_stage(
            conn,
            deal_id,
            new_stage,
            probability=fields.pop("probability", None),
            close_date=fields.pop("close_date", None),
        )
    if fields:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**fields))
    return get(conn, deal_id)


def _neighbour(conn: Connection, neighbour_id: int, stage: str, deal_id: int, field: str) -> float:
    row = conn.execute(
        select(deals.c.stage, deals.c.position).where(deals.c.id == neighbour_id)
    ).first()
    if row is None or neighbour_id == deal_id:
        raise FieldError({field: "That card isn't on the board."})
    if row.stage != stage:
        raise FieldError({field: "That card is in another column."})
    return row.position


def _position_between(
    conn: Connection, deal_id: int, stage: str, after_id: int | None, before_id: int | None
) -> tuple[float, float | None, float | None]:
    """The new position, and the positions of the cards above and below it."""
    others = deals.c.stage == stage
    others &= deals.c.id != deal_id
    above = _neighbour(conn, after_id, stage, deal_id, "after_id") if after_id else None
    below = _neighbour(conn, before_id, stage, deal_id, "before_id") if before_id else None

    if above is not None and below is None:
        below = conn.execute(
            select(func.min(deals.c.position)).where(others, deals.c.position > above)
        ).scalar()
    elif below is not None and above is None:
        above = conn.execute(
            select(func.max(deals.c.position)).where(others, deals.c.position < below)
        ).scalar()
    elif above is None and below is None:
        above = conn.execute(select(func.max(deals.c.position)).where(others)).scalar()

    if above is not None and below is not None:
        if above >= below:
            raise FieldError({"after_id": "Those cards aren't next to each other."})
        return (above + below) / 2, above, below
    if above is not None:
        return above + rules.POSITION_STEP, above, None
    if below is not None:
        return below - rules.POSITION_STEP, None, below
    return rules.POSITION_STEP, None, None


def renumber(conn: Connection, stage: str) -> None:
    """Spreads a column's cards out again, in steps of 1024, keeping their order."""
    ids = (
        conn.execute(
            select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
        )
        .scalars()
        .all()
    )
    for index, deal_id in enumerate(ids, start=1):
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(position=index * rules.POSITION_STEP)
        )


def move(conn: Connection, deal_id: int, data: DealMove) -> Deal:
    current = _row(conn, deal_id)
    position, above, below = _position_between(
        conn, deal_id, data.stage, data.after_id, data.before_id
    )
    if data.stage != current["stage"]:
        change_stage(conn, deal_id, data.stage, position=position)
    else:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))
    too_close = (above is not None and position - above < rules.POSITION_MIN_GAP) or (
        below is not None and below - position < rules.POSITION_MIN_GAP
    )
    if too_close:
        renumber(conn, data.stage)
    return get(conn, deal_id)


def delete_impact(conn: Connection, deal_id: int) -> DeleteImpact:
    _row(conn, deal_id)
    return DeleteImpact(activities=cleanup.count_orphans(conn, deal_ids=[deal_id]))


def delete(conn: Connection, deal_id: int) -> None:
    _row(conn, deal_id)
    cleanup.delete_orphans(conn, deal_ids=[deal_id])
    conn.execute(deals.delete().where(deals.c.id == deal_id))
