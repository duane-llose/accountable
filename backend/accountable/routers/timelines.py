from typing import Annotated

from fastapi import APIRouter, Query

from ..deps import Conn
from ..schemas import TimelinePage
from ..services import timeline as service

router = APIRouter(tags=["timelines"])

Before = Annotated[
    str | None, Query(description="The cursor from the previous page's next_cursor.")
]
Limit = Annotated[int, Query(ge=1, le=100)]


@router.get("/organizations/{organization_id}/timeline", response_model=TimelinePage)
def organization_timeline(
    conn: Conn, organization_id: int, before: Before = None, limit: Limit = 30
):
    return service.for_organization(conn, organization_id, before, limit)


@router.get("/contacts/{contact_id}/timeline", response_model=TimelinePage)
def contact_timeline(conn: Conn, contact_id: int, before: Before = None, limit: Limit = 30):
    return service.for_contact(conn, contact_id, before, limit)


@router.get("/deals/{deal_id}/timeline", response_model=TimelinePage)
def deal_timeline(conn: Conn, deal_id: int, before: Before = None, limit: Limit = 30):
    return service.for_deal(conn, deal_id, before, limit)
