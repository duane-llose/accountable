"""Test-only routes. Registered only when ACCOUNTABLE_TEST=1."""

from fastapi import APIRouter, Request

from .. import seed

router = APIRouter(tags=["testing"], include_in_schema=False)


@router.post("/testing/reset", status_code=204)
def reset(request: Request) -> None:
    seed.seed(request.app.state.engine)
