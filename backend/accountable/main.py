"""The FastAPI app: routers, error handling and startup."""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from . import __version__, db, errors
from .routers import (
    activities,
    contacts,
    dashboard,
    deals,
    meta,
    organizations,
    pipeline,
    search_options,
    timelines,
)

log = logging.getLogger("accountable")


def create_app(db_path: Path | str | None = None, *, seed_new: bool = True) -> FastAPI:
    """Build the app. `db_path` defaults to `ACCOUNTABLE_DB` or `data/accountable.db`."""

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        path = Path(db_path) if db_path else db.db_path()
        is_new = not path.exists()
        app.state.engine = db.make_engine(path)
        db.create_tables(app.state.engine)
        if is_new and seed_new:
            from . import seed

            log.info("New database at %s: adding the sample data", path)
            seed.seed(app.state.engine)
        yield
        app.state.engine.dispose()

    app = FastAPI(title="Accountable", version=__version__, lifespan=lifespan)
    errors.install(app)
    for module in (
        meta,
        organizations,
        contacts,
        deals,
        activities,
        timelines,
        pipeline,
        dashboard,
        search_options,
    ):
        app.include_router(module.router, prefix="/api")
    if os.environ.get("ACCOUNTABLE_TEST") == "1":
        from .routers import testing

        app.include_router(testing.router, prefix="/api")
    return app


app = create_app()
