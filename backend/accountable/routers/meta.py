from fastapi import APIRouter
from sqlalchemy import select

from .. import __version__, rules
from ..db import organizations
from ..deps import Conn
from ..schemas import Meta

router = APIRouter(tags=["meta"])


@router.get("/meta", response_model=Meta)
def get_meta(conn: Conn) -> Meta:
    used = conn.execute(
        select(organizations.c.industry)
        .where(organizations.c.industry.is_not(None), organizations.c.industry != "")
        .distinct()
    ).scalars()
    industries = sorted(set(rules.INDUSTRIES) | set(used), key=str.lower)
    return Meta(
        version=__version__,
        stages=rules.STAGES,
        statuses=rules.STATUSES,
        activity_types=rules.ACTIVITY_TYPES,
        industries=industries,
    )
