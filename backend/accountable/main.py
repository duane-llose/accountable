"""The FastAPI app: routers, error handling and startup."""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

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

# The only names the app answers to. Listening on 127.0.0.1 isn't enough on
# its own: a web page can point its own domain at 127.0.0.1 (DNS rebinding)
# and the browser would then let it read the API. Its requests carry that
# domain in the Host header, so they're refused here.
ALLOWED_HOSTS = frozenset({"127.0.0.1", "localhost", "[::1]"})


def host_name(header: str) -> str:
    """The host from a Host header, without its port."""
    header = header.strip().lower()
    if header.startswith("["):
        return header[: header.find("]") + 1]
    return header.split(":", 1)[0]


def install_host_check(app: FastAPI) -> None:
    @app.middleware("http")
    async def local_hosts_only(request: Request, call_next):
        if host_name(request.headers.get("host", "")) not in ALLOWED_HOSTS:
            return JSONResponse(
                status_code=400, content={"detail": "Accountable only answers on 127.0.0.1."}
            )
        return await call_next(request)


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
    install_host_check(app)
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
