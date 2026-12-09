from typing import Annotated, Literal

from fastapi import APIRouter, Query

from ..deps import Conn
from ..schemas import (
    Contact,
    ContactCreate,
    ContactRow,
    ContactUpdate,
    DeleteImpact,
    Page,
    StatusKey,
)
from ..services import contacts as service

router = APIRouter(prefix="/contacts", tags=["contacts"])

Sort = Literal["name", "organization", "job_title", "status", "email", "phone"]


@router.get("", response_model=Page[ContactRow])
def list_contacts(
    conn: Conn,
    search: str | None = None,
    status: StatusKey | None = None,
    sort: Sort = "name",
    order: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 50,
):
    return service.list_contacts(
        conn, search=search, status=status, sort=sort, order=order, page=page, page_size=page_size
    )


@router.post("", response_model=Contact, status_code=201)
def create_contact(conn: Conn, data: ContactCreate):
    return service.create(conn, data)


@router.get("/{contact_id}", response_model=Contact)
def get_contact(conn: Conn, contact_id: int):
    return service.get(conn, contact_id)


@router.patch("/{contact_id}", response_model=Contact)
def update_contact(conn: Conn, contact_id: int, data: ContactUpdate):
    return service.update_contact(conn, contact_id, data)


@router.get("/{contact_id}/delete-impact", response_model=DeleteImpact)
def contact_delete_impact(conn: Conn, contact_id: int):
    return service.delete_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(conn: Conn, contact_id: int) -> None:
    service.delete(conn, contact_id)
