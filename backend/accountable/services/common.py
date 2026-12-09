"""Helpers shared by the services: paging, sorting and searching."""

from collections.abc import Mapping, Sequence

from sqlalchemy import ColumnElement, Connection, Select, and_, func, or_, select

from ..errors import FieldError

PAGE_SIZE = 50
MAX_PAGE_SIZE = 200


def search_filter(term: str | None, *columns: ColumnElement) -> ColumnElement | None:
    """Matches any part of any of the columns, ignoring case. Each word of the
    search must match somewhere."""
    if not term or not term.strip():
        return None
    words = term.split()
    return and_(
        *(or_(*(column.contains(word, autoescape=True) for column in columns)) for word in words)
    )


def order_by(
    sort: str, order: str, sorts: Mapping[str, Sequence[ColumnElement]], tiebreak: ColumnElement
) -> list:
    if sort not in sorts:
        raise FieldError({"sort": f"Sort by one of: {', '.join(sorts)}."})
    columns = sorts[sort]
    if order == "desc":
        ordered = [c.desc().nulls_last() for c in columns]
    else:
        ordered = [c.asc().nulls_last() for c in columns]
    return [*ordered, tiebreak.asc()]


def paged(
    conn: Connection,
    query: Select,
    count_query: Select,
    page: int,
    page_size: int,
) -> tuple[list, int]:
    total = conn.execute(count_query).scalar_one()
    rows = conn.execute(query.limit(page_size).offset((page - 1) * page_size)).mappings().all()
    return list(rows), total


def count_of(query: Select) -> Select:
    return select(func.count()).select_from(query.order_by(None).subquery())


def required(fields: dict, *names: str) -> None:
    """An update may leave a required field out, but may not clear it."""
    errors = {
        name: "This field is required." for name in names if name in fields and fields[name] is None
    }
    if errors:
        raise FieldError(errors)
