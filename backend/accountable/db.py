"""Engine, tables, constraints and indexes.

Every connection turns on foreign keys and WAL, since SQLite ignores
`ON DELETE` rules without `foreign_keys=ON`.
"""

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    text,
)

from . import clock, rules

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB_PATH)


metadata = MetaData()


def _now():
    return clock.now()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, default=_now),
        Column("updated_at", DateTime, nullable=False, default=_now, onupdate=_now),
    ]


def _in_list(column: str, values: list[str]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(collation="NOCASE"), nullable=False),
    Column("website", String(collation="NOCASE")),
    Column("industry", String(collation="NOCASE")),
    Column("notes", Text),
    *_timestamps(),
    CheckConstraint("length(trim(name)) > 0", name="organizations_name_not_blank"),
    Index("ix_organizations_name", "name"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("first_name", String(collation="NOCASE"), nullable=False),
    Column("last_name", String(collation="NOCASE"), nullable=False),
    Column("email", String(collation="NOCASE")),
    Column("phone", String),
    Column("job_title", String(collation="NOCASE")),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        nullable=True,
    ),
    Column("status", String, nullable=False, default="lead"),
    *_timestamps(),
    CheckConstraint(_in_list("status", rules.STATUS_KEYS), name="contacts_status_valid"),
    Index("ix_contacts_organization_id", "organization_id"),
    Index("ix_contacts_status", "status"),
    Index("ix_contacts_name", "last_name", "first_name"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(collation="NOCASE"), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True),
    Column("stage", String, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Float, nullable=False),
    *_timestamps(),
    CheckConstraint(_in_list("stage", rules.STAGE_KEYS), name="deals_stage_valid"),
    CheckConstraint("value_cents >= 0", name="deals_value_not_negative"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deals_probability_range"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_close_date", "close_date"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="SET NULL"), nullable=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date, nullable=True),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    *_timestamps(),
    CheckConstraint(_in_list("type", rules.ACTIVITY_TYPE_KEYS), name="activities_type_valid"),
    CheckConstraint(
        "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activities_linked"
    ),
    Index("ix_activities_contact_occurred", "contact_id", "occurred_at"),
    Index("ix_activities_deal_occurred", "deal_id", "occurred_at"),
    Index("ix_activities_occurred", "occurred_at"),
    Index(
        "ix_activities_follow_up_open",
        "follow_up_date",
        sqlite_where=text("follow_up_done = 0"),
    ),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
    Column("from_stage", String, nullable=True),
    Column("to_stage", String, nullable=False),
    Column("changed_at", DateTime, nullable=False),
    *_timestamps(),
    CheckConstraint(_in_list("to_stage", rules.STAGE_KEYS), name="stage_changes_to_valid"),
    CheckConstraint(
        f"from_stage IS NULL OR {_in_list('from_stage', rules.STAGE_KEYS)}",
        name="stage_changes_from_valid",
    ),
    Index("ix_stage_changes_deal_changed", "deal_id", "changed_at"),
    Index("ix_stage_changes_changed", "changed_at"),
)


def _on_connect(dbapi_connection, _record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA synchronous=NORMAL")
    cursor.close()


def make_engine(path: Path | str | None = None) -> Engine:
    path = Path(path) if path else db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{path}",
        connect_args={"check_same_thread": False},
    )
    event.listen(engine, "connect", _on_connect)
    return engine


def create_tables(engine: Engine) -> None:
    metadata.create_all(engine)
