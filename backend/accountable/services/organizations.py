"""Organizations: list with counts and open pipeline, CRUD, delete impact."""

from sqlalchemy import Connection, func, insert, literal, select, update

from .. import rules
from ..db import contacts, deals, organizations
from ..errors import NotFound
from ..schemas import (
    ContactSummary,
    DeleteImpact,
    Organization,
    OrganizationCreate,
    OrganizationRow,
    OrganizationUpdate,
    Page,
)
from . import cleanup
from . import deals as deal_service
from .common import count_of, order_by, paged, required, search_filter

open_deals = deals.c.stage.in_(rules.OPEN_STAGES)

contact_count = (
    select(func.count())
    .where(contacts.c.organization_id == organizations.c.id)
    .scalar_subquery()
    .label("contact_count")
)
open_deal_count = (
    select(func.count())
    .where(deals.c.organization_id == organizations.c.id, open_deals)
    .scalar_subquery()
    .label("open_deal_count")
)
open_pipeline = (
    select(func.coalesce(func.sum(deals.c.value_cents), 0))
    .where(deals.c.organization_id == organizations.c.id, open_deals)
    .scalar_subquery()
    .label("open_pipeline_cents")
)

SORTS = {
    "name": [organizations.c.name],
    "industry": [organizations.c.industry],
    "website": [organizations.c.website],
    "contacts": [contact_count],
    "open_deals": [open_deal_count],
    "open_pipeline": [open_pipeline],
}


def _select():
    return select(organizations, contact_count, open_deal_count, open_pipeline)


def list_organizations(
    conn: Connection,
    *,
    search: str | None = None,
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 50,
) -> Page[OrganizationRow]:
    query = _select()
    where = search_filter(
        search, organizations.c.name, organizations.c.website, organizations.c.industry
    )
    if where is not None:
        query = query.where(where)
    count_query = count_of(
        select(organizations.c.id).where(where) if where is not None else select(organizations.c.id)
    )
    query = query.order_by(*order_by(sort, order, SORTS, organizations.c.id))
    rows, total = paged(conn, query, count_query, page, page_size)
    return Page[OrganizationRow](
        items=[OrganizationRow.model_validate(dict(r)) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def _row(conn: Connection, organization_id: int):
    row = conn.execute(_select().where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        raise NotFound("Organization")
    return row


def get(conn: Connection, organization_id: int) -> Organization:
    row = _row(conn, organization_id)
    contact_rows = conn.execute(
        select(
            contacts.c.id,
            (contacts.c.first_name + literal(" ") + contacts.c.last_name).label("name"),
            contacts.c.first_name,
            contacts.c.last_name,
            contacts.c.job_title,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.status,
        )
        .where(contacts.c.organization_id == organization_id)
        .order_by(contacts.c.last_name, contacts.c.first_name, contacts.c.id)
    ).mappings()
    return Organization(
        **dict(row),
        contacts=[ContactSummary.model_validate(dict(c)) for c in contact_rows],
        deals=deal_service.deals_where(conn, deals.c.organization_id == organization_id),
    )


def create(conn: Connection, data: OrganizationCreate) -> Organization:
    organization_id = conn.execute(
        insert(organizations).values(**data.model_dump()).returning(organizations.c.id)
    ).scalar_one()
    return get(conn, organization_id)


def update_organization(
    conn: Connection, organization_id: int, data: OrganizationUpdate
) -> Organization:
    _row(conn, organization_id)
    fields = data.model_dump(exclude_unset=True)
    required(fields, "name")
    if fields:
        conn.execute(
            update(organizations).where(organizations.c.id == organization_id).values(**fields)
        )
    return get(conn, organization_id)


def _deal_ids(organization_id: int):
    return select(deals.c.id).where(deals.c.organization_id == organization_id)


def delete_impact(conn: Connection, organization_id: int) -> DeleteImpact:
    row = _row(conn, organization_id)
    deal_count = conn.execute(
        select(func.count()).where(deals.c.organization_id == organization_id)
    ).scalar_one()
    return DeleteImpact(
        contacts=row["contact_count"],
        deals=deal_count,
        activities=cleanup.count_orphans(conn, deal_ids=_deal_ids(organization_id)),
    )


def delete(conn: Connection, organization_id: int) -> None:
    """Keeps the contacts (with no organization) and deletes the deals, their
    stage changes and the activities linked only to them."""
    _row(conn, organization_id)
    cleanup.delete_orphans(conn, deal_ids=_deal_ids(organization_id))
    conn.execute(organizations.delete().where(organizations.c.id == organization_id))
