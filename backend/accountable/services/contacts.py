"""Contacts: list with search and status filter, CRUD, delete impact."""

from sqlalchemy import Connection, case, func, insert, literal, select, update

from .. import rules
from ..db import contacts, deals, organizations
from ..errors import FieldError, NotFound
from ..schemas import Contact, ContactCreate, ContactRow, ContactUpdate, DeleteImpact, Page
from . import cleanup
from . import deals as deal_service
from .common import count_of, order_by, paged, required, search_filter

full_name = contacts.c.first_name + literal(" ") + contacts.c.last_name
status_rank = case({key: i for i, key in enumerate(rules.STATUS_KEYS)}, value=contacts.c.status)

SORTS = {
    "name": [contacts.c.last_name, contacts.c.first_name],
    "organization": [organizations.c.name],
    "job_title": [contacts.c.job_title],
    "status": [status_rank],
    "email": [contacts.c.email],
    "phone": [contacts.c.phone],
}


def _select():
    return select(
        contacts,
        full_name.label("name"),
        organizations.c.name.label("organization_name"),
    ).select_from(
        contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
    )


def _to_row(row) -> dict:
    data = dict(row)
    data["organization"] = (
        {"id": row["organization_id"], "name": row["organization_name"]}
        if row["organization_id"]
        else None
    )
    return data


def list_contacts(
    conn: Connection,
    *,
    search: str | None = None,
    status: str | None = None,
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 50,
) -> Page[ContactRow]:
    query = _select()
    where = search_filter(
        search,
        contacts.c.first_name,
        contacts.c.last_name,
        contacts.c.email,
        contacts.c.job_title,
        organizations.c.name,
    )
    if where is not None:
        query = query.where(where)
    if status:
        query = query.where(contacts.c.status == status)
    count_query = count_of(query)
    query = query.order_by(*order_by(sort, order, SORTS, contacts.c.id))
    rows, total = paged(conn, query, count_query, page, page_size)
    return Page[ContactRow](
        items=[ContactRow.model_validate(_to_row(r)) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def _row(conn: Connection, contact_id: int):
    row = conn.execute(_select().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("Contact")
    return row


def get(conn: Connection, contact_id: int) -> Contact:
    row = _row(conn, contact_id)
    return Contact(
        **_to_row(row),
        deals=deal_service.deals_where(conn, deals.c.contact_id == contact_id),
    )


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    found = conn.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if not found:
        raise FieldError({"organization_id": "Choose an organization that exists."})


def create(conn: Connection, data: ContactCreate) -> Contact:
    _check_organization(conn, data.organization_id)
    contact_id = conn.execute(
        insert(contacts).values(**data.model_dump()).returning(contacts.c.id)
    ).scalar_one()
    return get(conn, contact_id)


def update_contact(conn: Connection, contact_id: int, data: ContactUpdate) -> Contact:
    _row(conn, contact_id)
    fields = data.model_dump(exclude_unset=True)
    required(fields, "first_name", "last_name", "status")
    if "organization_id" in fields:
        _check_organization(conn, fields["organization_id"])
    if fields:
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**fields))
    return get(conn, contact_id)


def delete_impact(conn: Connection, contact_id: int) -> DeleteImpact:
    _row(conn, contact_id)
    deal_count = conn.execute(
        select(func.count()).where(deals.c.contact_id == contact_id)
    ).scalar_one()
    return DeleteImpact(
        deals=deal_count,
        activities=cleanup.count_orphans(conn, contact_ids=[contact_id]),
    )


def delete(conn: Connection, contact_id: int) -> None:
    """Keeps the contact's deals (with no main contact) and deletes the
    activities linked only to the contact."""
    _row(conn, contact_id)
    cleanup.delete_orphans(conn, contact_ids=[contact_id])
    conn.execute(contacts.delete().where(contacts.c.id == contact_id))
