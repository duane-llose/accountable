from fastapi import APIRouter

from ..deps import Conn
from ..schemas import Dashboard
from ..services import dashboard as service

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard(conn: Conn):
    return service.dashboard(conn)
