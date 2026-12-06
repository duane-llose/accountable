"""The one source of "today" and "now".

`ACCOUNTABLE_TODAY` (YYYY-MM-DD) fixes the date for end-to-end runs. Pytest
patches `today` and `now` directly. Callers must use `clock.today()` and
`clock.now()` through the module so the patches take effect.
"""

import os
from datetime import UTC, date, datetime


def _fixed_today() -> date | None:
    value = os.environ.get("ACCOUNTABLE_TODAY")
    return date.fromisoformat(value) if value else None


def today() -> date:
    """Today's date on the computer running the app, in local time."""
    return _fixed_today() or date.today()


def now() -> datetime:
    """The current moment as a naive UTC datetime, as stored in the database."""
    fixed = _fixed_today()
    current = datetime.now()
    if fixed:
        current = datetime.combine(fixed, current.time())
    return current.astimezone(UTC).replace(tzinfo=None)
