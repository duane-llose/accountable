from fastapi import APIRouter

from ..deps import Conn
from ..schemas import Pipeline
from ..services import pipeline as service

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline", response_model=Pipeline)
def get_pipeline(conn: Conn):
    return service.board(conn)
