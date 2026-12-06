"""Errors the services raise, and how the API turns them into responses.

Every error body has the shape `{ "detail": "..." }`. A 422 also carries
`errors`, a map from field name to message, which the forms show under each
field.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("accountable")

VALIDATION_DETAIL = "Check the fields marked below."


class NotFound(Exception):
    def __init__(self, what: str):
        super().__init__(f"{what} not found.")
        self.detail = f"{what} not found."


class FieldError(Exception):
    """A request that is well-formed but breaks a rule on one or more fields."""

    def __init__(self, errors: dict[str, str], detail: str = VALIDATION_DETAIL):
        super().__init__(detail)
        self.errors = errors
        self.detail = detail


class Conflict(Exception):
    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail


def _message(error: dict) -> str:
    kind = error.get("type", "")
    ctx = error.get("ctx") or {}
    if kind == "missing":
        return "This field is required."
    if kind == "string_too_short":
        return "This field is required."
    if kind in ("int_parsing", "int_type", "int_from_float"):
        return "Enter a whole number."
    if kind == "greater_than_equal":
        return f"Enter {ctx.get('ge')} or more."
    if kind == "less_than_equal":
        return f"Enter {ctx.get('le')} or less."
    if kind in ("date_from_datetime_parsing", "date_parsing", "date_type"):
        return "Enter a valid date."
    if kind in ("datetime_from_date_parsing", "datetime_parsing", "datetime_type"):
        return "Enter a valid date and time."
    if kind in ("literal_error", "enum"):
        return "Choose one of the options."
    if kind == "value_error":
        message = str(ctx.get("error") or error.get("msg", ""))
        if "email" in message.lower():
            return "Enter a valid email address."
        return message.removeprefix("Value error, ")
    if kind == "string_type":
        return "Enter some text."
    return error.get("msg", "This value isn't valid.")


def _field_errors(exc: RequestValidationError) -> dict[str, str]:
    errors: dict[str, str] = {}
    for error in exc.errors():
        loc = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
        field = ".".join(loc) or "request"
        errors.setdefault(field, _message(error))
    return errors


def install(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={"detail": VALIDATION_DETAIL, "errors": _field_errors(exc)},
        )

    @app.exception_handler(FieldError)
    async def field_error(_request: Request, exc: FieldError):
        return JSONResponse(status_code=422, content={"detail": exc.detail, "errors": exc.errors})

    @app.exception_handler(NotFound)
    async def not_found(_request: Request, exc: NotFound):
        return JSONResponse(status_code=404, content={"detail": exc.detail})

    @app.exception_handler(Conflict)
    async def conflict(_request: Request, exc: Conflict):
        return JSONResponse(status_code=409, content={"detail": exc.detail})

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_request: Request, exc: StarletteHTTPException):
        detail = exc.detail
        if exc.status_code == 404 and detail == "Not Found":
            detail = "Not found."
        return JSONResponse(status_code=exc.status_code, content={"detail": detail})

    @app.exception_handler(Exception)
    async def unexpected(request: Request, exc: Exception):
        log.exception("Unexpected error on %s %s", request.method, request.url.path)
        return JSONResponse(status_code=500, content={"detail": "Something went wrong."})
