"""The first matches for the form pickers."""

from sqlalchemy import Connection, literal, or_, select

from ..db import contacts, deals, organizations
from ..schemas import ContactOption, DealOption, Ref
from .common import search_filter

LIMIT = 20


def organization_options(conn: Connection, q: str | None) -> list[Ref]:
    query = select(organizations.c.id, organizations.c.name)
    where = search_filter(q, organizations.c.name)
    if where is not None:
        query = query.where(where)
    rows = conn.execute(
        query.order_by(organizations.c.name, organizations.c.id).limit(LIMIT)
    ).mappings()
    return [Ref.model_validate(dict(r)) for r in rows]


def contact_options(
    conn: Connection, q: str | None, organization_id: int | None
) -> list[ContactOption]:
    """With `organization_id`, the contacts at that organization plus those
    with no organization (concern 10)."""
    query = select(
        contacts.c.id,
        (contacts.c.first_name + literal(" ") + contacts.c.last_name).label("name"),
        contacts.c.organization_id,
        organizations.c.name.label("organization_name"),
    ).select_from(
        contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
    )
    where = search_filter(q, contacts.c.first_name, contacts.c.last_name, organizations.c.name)
    if where is not None:
        query = query.where(where)
    if organization_id is not None:
        query = query.where(
            or_(contacts.c.organization_id == organization_id, contacts.c.organization_id.is_(None))
        )
    rows = conn.execute(
        query.order_by(contacts.c.last_name, contacts.c.first_name, contacts.c.id).limit(LIMIT)
    ).mappings()
    return [
        ContactOption(
            id=r["id"],
            name=r["name"],
            organization={"id": r["organization_id"], "name": r["organization_name"]}
            if r["organization_id"]
            else None,
        )
        for r in rows
    ]


def deal_options(conn: Connection, q: str | None, contact_id: int | None) -> list[DealOption]:
    query = select(
        deals.c.id,
        deals.c.name,
        deals.c.organization_id,
        organizations.c.name.label("organization_name"),
        deals.c.contact_id,
        (contacts.c.first_name + literal(" ") + contacts.c.last_name).label("contact_name"),
    ).select_from(
        deals.join(organizations, organizations.c.id == deals.c.organization_id).outerjoin(
            contacts, contacts.c.id == deals.c.contact_id
        )
    )
    where = search_filter(q, deals.c.name, organizations.c.name)
    if where is not None:
        query = query.where(where)
    if contact_id is not None:
        query = query.where(deals.c.contact_id == contact_id)
    rows = conn.execute(query.order_by(deals.c.name, deals.c.id).limit(LIMIT)).mappings()
    return [
        DealOption(
            id=r["id"],
            name=r["name"],
            organization={"id": r["organization_id"], "name": r["organization_name"]},
            contact={"id": r["contact_id"], "name": r["contact_name"]} if r["contact_id"] else None,
        )
        for r in rows
    ]
