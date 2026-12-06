from fastapi import APIRouter

from ..deps import Conn
from ..schemas import Activity, ActivityCreate, ActivityUpdate, FollowUps
from ..services import activities as service

router = APIRouter(tags=["activities"])


@router.post("/activities", response_model=Activity, status_code=201)
def create_activity(conn: Conn, data: ActivityCreate):
    return service.create(conn, data)


@router.get("/activities/{activity_id}", response_model=Activity)
def get_activity(conn: Conn, activity_id: int):
    return service.get(conn, activity_id)


@router.patch("/activities/{activity_id}", response_model=Activity)
def update_activity(conn: Conn, activity_id: int, data: ActivityUpdate):
    return service.update_activity(conn, activity_id, data)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(conn: Conn, activity_id: int) -> None:
    service.delete(conn, activity_id)


@router.get("/follow-ups", response_model=FollowUps)
def follow_ups(conn: Conn):
    return service.follow_ups(conn)
