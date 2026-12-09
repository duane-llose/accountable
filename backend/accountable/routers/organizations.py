from typing import Annotated, Literal

from fastapi import APIRouter, Query

from ..deps import Conn
from ..schemas import (
    DeleteImpact,
    Organization,
    OrganizationCreate,
    OrganizationRow,
    OrganizationUpdate,
    Page,
)
from ..services import organizations as service

router = APIRouter(prefix="/organizations", tags=["organizations"])

Sort = Literal["name", "industry", "website", "contacts", "open_deals", "open_pipeline"]


@router.get("", response_model=Page[OrganizationRow])
def list_organizations(
    conn: Conn,
    search: str | None = None,
    sort: Sort = "name",
    order: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 50,
):
    return service.list_organizations(
        conn, search=search, sort=sort, order=order, page=page, page_size=page_size
    )


@router.post("", response_model=Organization, status_code=201)
def create_organization(conn: Conn, data: OrganizationCreate):
    return service.create(conn, data)


@router.get("/{organization_id}", response_model=Organization)
def get_organization(conn: Conn, organization_id: int):
    return service.get(conn, organization_id)


@router.patch("/{organization_id}", response_model=Organization)
def update_organization(conn: Conn, organization_id: int, data: OrganizationUpdate):
    return service.update_organization(conn, organization_id, data)


@router.get("/{organization_id}/delete-impact", response_model=DeleteImpact)
def organization_delete_impact(conn: Conn, organization_id: int):
    return service.delete_impact(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(conn: Conn, organization_id: int) -> None:
    service.delete(conn, organization_id)
