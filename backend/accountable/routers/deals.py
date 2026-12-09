from typing import Annotated, Literal

from fastapi import APIRouter, Query

from ..deps import Conn
from ..schemas import Deal, DealCreate, DealMove, DealUpdate, DeleteImpact, Page
from ..services import deals as service

router = APIRouter(prefix="/deals", tags=["deals"])

Sort = Literal[
    "name", "organization", "contact", "stage", "value", "probability", "expected", "close_date"
]


@router.get("", response_model=Page[Deal])
def list_deals(
    conn: Conn,
    search: str | None = None,
    state: Literal["open", "won", "lost"] | None = None,
    sort: Sort = "close_date",
    order: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 50,
):
    return service.list_deals(
        conn, search=search, state=state, sort=sort, order=order, page=page, page_size=page_size
    )


@router.post("", response_model=Deal, status_code=201)
def create_deal(conn: Conn, data: DealCreate):
    return service.create(conn, data)


@router.get("/{deal_id}", response_model=Deal)
def get_deal(conn: Conn, deal_id: int):
    return service.get(conn, deal_id)


@router.patch("/{deal_id}", response_model=Deal)
def update_deal(conn: Conn, deal_id: int, data: DealUpdate):
    return service.update_deal(conn, deal_id, data)


@router.post("/{deal_id}/move", response_model=Deal)
def move_deal(conn: Conn, deal_id: int, data: DealMove):
    return service.move(conn, deal_id, data)


@router.get("/{deal_id}/delete-impact", response_model=DeleteImpact)
def deal_delete_impact(conn: Conn, deal_id: int):
    return service.delete_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(conn: Conn, deal_id: int) -> None:
    service.delete(conn, deal_id)
