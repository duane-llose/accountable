from fastapi import APIRouter

from ..deps import Conn
from ..schemas import ContactOption, DealOption, Ref
from ..services import search_options as service

router = APIRouter(prefix="/search-options", tags=["search options"])


@router.get("/organizations", response_model=list[Ref])
def organization_options(conn: Conn, q: str | None = None):
    return service.organization_options(conn, q)


@router.get("/contacts", response_model=list[ContactOption])
def contact_options(conn: Conn, q: str | None = None, organization_id: int | None = None):
    return service.contact_options(conn, q, organization_id)


@router.get("/deals", response_model=list[DealOption])
def deal_options(conn: Conn, q: str | None = None, contact_id: int | None = None):
    return service.deal_options(conn, q, contact_id)
