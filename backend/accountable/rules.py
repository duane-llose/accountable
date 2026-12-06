"""The business rules that the rest of the backend shares.

Stages, their order and probabilities, statuses, activity types, and the
formulas for "late", "open" and expected revenue live here and nowhere else.
"""

from datetime import date

STAGES: list[dict] = [
    {"key": "new", "label": "New", "probability": 10, "open": True},
    {"key": "qualified", "label": "Qualified", "probability": 25, "open": True},
    {"key": "proposal", "label": "Proposal", "probability": 50, "open": True},
    {"key": "negotiation", "label": "Negotiation", "probability": 75, "open": True},
    {"key": "won", "label": "Won", "probability": 100, "open": False},
    {"key": "lost", "label": "Lost", "probability": 0, "open": False},
]
STAGE_KEYS = [s["key"] for s in STAGES]
STAGE_LABELS = {s["key"]: s["label"] for s in STAGES}
STAGE_PROBABILITY = {s["key"]: s["probability"] for s in STAGES}
OPEN_STAGES = [s["key"] for s in STAGES if s["open"]]
CLOSED_STAGES = [s["key"] for s in STAGES if not s["open"]]
STAGE_ORDER = {key: i for i, key in enumerate(STAGE_KEYS)}

STATUSES: list[dict] = [
    {"key": "lead", "label": "Lead"},
    {"key": "qualified", "label": "Qualified"},
    {"key": "customer", "label": "Customer"},
]
STATUS_KEYS = [s["key"] for s in STATUSES]
STATUS_ORDER = {key: i for i, key in enumerate(STATUS_KEYS)}

ACTIVITY_TYPES: list[dict] = [
    {"key": "note", "label": "Note"},
    {"key": "call", "label": "Call"},
    {"key": "email", "label": "Email"},
]
ACTIVITY_TYPE_KEYS = [t["key"] for t in ACTIVITY_TYPES]

INDUSTRIES = [
    "Construction",
    "Education",
    "Financial services",
    "Healthcare",
    "Hospitality",
    "Logistics",
    "Manufacturing",
    "Professional services",
    "Retail",
    "Technology",
]

# Won and Lost columns on the board show deals closed within this many days.
CLOSED_WINDOW_DAYS = 90

# Gap between positions when a card goes to the top or bottom of a column,
# and the step used when a column is renumbered.
POSITION_STEP = 1024.0
# Neighbours closer than this trigger renumbering of the whole column.
POSITION_MIN_GAP = 1e-6


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date, today: date) -> bool:
    return is_open(stage) and close_date < today


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability, in whole cents, rounding halves up."""
    return (value_cents * probability + 50) // 100
