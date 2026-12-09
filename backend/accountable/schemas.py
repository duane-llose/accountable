"""Pydantic request and response models.

Money is in cents (`value_cents`), and the UI shows whole dollars. Dates
without a time are `YYYY-MM-DD`. Times are UTC, written with a trailing `Z`.
"""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    PlainSerializer,
)

from . import rules

StageKey = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
StatusKey = Literal["lead", "qualified", "customer"]
ActivityTypeKey = Literal["note", "call", "email"]
SortOrder = Literal["asc", "desc"]

assert list(StageKey.__args__) == rules.STAGE_KEYS
assert list(StatusKey.__args__) == rules.STATUS_KEYS
assert list(ActivityTypeKey.__args__) == rules.ACTIVITY_TYPE_KEYS


def _strip(value):
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value):
    value = _strip(value)
    return None if value == "" else value


def _to_utc_naive(value: datetime) -> datetime:
    if value.tzinfo is not None:
        value = value.astimezone(UTC).replace(tzinfo=None)
    return value


def _whole_dollars(value: int) -> int:
    if value % 100 != 0:
        raise ValueError("Enter a whole number of dollars.")
    return value


def _utc_text(value: datetime) -> str:
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


RequiredText = Annotated[str, BeforeValidator(_strip), Field(min_length=1, max_length=500)]
OptionalText = Annotated[
    Annotated[str, Field(max_length=500)] | None, BeforeValidator(_blank_to_none)
]
OptionalLongText = Annotated[
    Annotated[str, Field(max_length=10_000)] | None, BeforeValidator(_blank_to_none)
]
LongText = Annotated[str, BeforeValidator(_strip), Field(min_length=1, max_length=10_000)]
OptionalEmail = Annotated[EmailStr | None, BeforeValidator(_blank_to_none)]
ValueCents = Annotated[int, Field(ge=0, le=100_000_000_000), AfterValidator(_whole_dollars)]
Probability = Annotated[int, Field(ge=0, le=100)]
InputDateTime = Annotated[datetime, AfterValidator(_to_utc_naive)]
UtcDateTime = Annotated[datetime, PlainSerializer(_utc_text, return_type=str)]


class Model(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Page[T](Model):
    items: list[T]
    total: int
    page: int
    page_size: int


# Meta


class Stage(Model):
    key: StageKey
    label: str
    probability: int
    open: bool


class Option(Model):
    key: str
    label: str


class Meta(Model):
    version: str
    stages: list[Stage]
    statuses: list[Option]
    activity_types: list[Option]
    industries: list[str]


# Shared


class Ref(Model):
    id: int
    name: str


class DeleteImpact(Model):
    contacts: int = 0
    deals: int = 0
    activities: int = 0


# Deals


class Deal(Model):
    id: int
    name: str
    organization: Ref
    contact: Ref | None
    stage: StageKey
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date
    position: float
    late: bool
    created_at: UtcDateTime
    updated_at: UtcDateTime


class DealCreate(Input):
    name: RequiredText
    organization_id: int
    contact_id: int | None = None
    stage: StageKey = "new"
    value_cents: ValueCents
    probability: Probability | None = None
    close_date: date


class DealUpdate(Input):
    name: RequiredText | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: StageKey | None = None
    value_cents: ValueCents | None = None
    probability: Probability | None = None
    close_date: date | None = None


class DealMove(Input):
    stage: StageKey
    before_id: int | None = Field(
        default=None, description="The card the moved card goes above (the one below it)."
    )
    after_id: int | None = Field(
        default=None, description="The card the moved card goes below (the one above it)."
    )


# Organizations


class OrganizationRow(Model):
    id: int
    name: str
    website: str | None
    industry: str | None
    contact_count: int
    open_deal_count: int
    open_pipeline_cents: int


class ContactSummary(Model):
    id: int
    name: str
    first_name: str
    last_name: str
    job_title: str | None
    email: str | None
    phone: str | None
    status: StatusKey


class Organization(Model):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_pipeline_cents: int
    created_at: UtcDateTime
    updated_at: UtcDateTime
    contacts: list[ContactSummary]
    deals: list[Deal]


class OrganizationCreate(Input):
    name: RequiredText
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalLongText = None


class OrganizationUpdate(Input):
    name: RequiredText | None = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalLongText = None


# Contacts


class ContactRow(Model):
    id: int
    name: str
    first_name: str
    last_name: str
    organization: Ref | None
    job_title: str | None
    status: StatusKey
    email: str | None
    phone: str | None


class Contact(ContactRow):
    created_at: UtcDateTime
    updated_at: UtcDateTime
    deals: list[Deal]


class ContactCreate(Input):
    first_name: RequiredText
    last_name: RequiredText
    email: OptionalEmail = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: StatusKey = "lead"


class ContactUpdate(Input):
    first_name: RequiredText | None = None
    last_name: RequiredText | None = None
    email: OptionalEmail = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: StatusKey | None = None


# Activities and timelines


# Read-only, so that `Activity` can narrow `kind`.
class TimelineEntry(Model, frozen=True):
    """An activity, or a stage change made by the system."""

    kind: Literal["activity", "stage_change"]
    id: int
    type: ActivityTypeKey | None = Field(description="Activity type; none for a stage change.")
    description: str | None
    occurred_at: UtcDateTime
    follow_up_date: date | None
    follow_up_done: bool
    from_stage: StageKey | None
    to_stage: StageKey | None
    contact: Ref | None
    deal: Ref | None
    organization: Ref | None


class Activity(TimelineEntry):
    kind: Literal["activity"] = "activity"


class ActivityCreate(Input):
    type: ActivityTypeKey = "note"
    contact_id: int | None = None
    deal_id: int | None = None
    description: LongText
    occurred_at: InputDateTime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False


class ActivityUpdate(Input):
    type: ActivityTypeKey | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    description: LongText | None = None
    occurred_at: InputDateTime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None


class TimelinePage(Model):
    items: list[TimelineEntry]
    next_cursor: str | None


class FollowUpGroup(Model):
    count: int
    items: list[TimelineEntry]


class FollowUps(Model):
    overdue: FollowUpGroup
    today: FollowUpGroup
    upcoming: FollowUpGroup


# Search options for pickers


class ContactOption(Model):
    id: int
    name: str
    organization: Ref | None


class DealOption(Model):
    id: int
    name: str
    organization: Ref
    contact: Ref | None


# Pipeline


class ColumnTotals(Model):
    count: int
    value_cents: int
    expected_cents: int


class PipelineColumn(Model):
    stage: StageKey
    label: str
    open: bool
    totals: ColumnTotals
    cards: list[Deal]


class Pipeline(Model):
    columns: list[PipelineColumn]
    open_totals: ColumnTotals
    closed_window_days: int


# Dashboard


class Figure(Model):
    count: int
    value_cents: int


class WonThisMonth(Figure):
    last_month: str = Field(description="YYYY-MM")
    last_month_value_cents: int


class FollowUpCounts(Model):
    overdue: int
    today: int
    upcoming: int


class Tiles(Model):
    open_pipeline: Figure
    expected_cents: int
    won_this_month: WonThisMonth
    follow_ups: FollowUpCounts


class MonthPoint(Model):
    month: str = Field(description="YYYY-MM")
    won_value_cents: int
    won_count: int
    partial: bool = Field(description="True for the current month, which isn't over.")


class StageFigure(Model):
    stage: StageKey
    label: str
    count: int
    value_cents: int
    expected_cents: int


class FunnelStep(Model):
    stage: StageKey
    label: str
    count: int
    value_cents: int
    pct_of_previous: float | None


class Dashboard(Model):
    today: date
    tiles: Tiles
    months: list[MonthPoint]
    pipeline_by_stage: list[StageFigure]
    late: Figure
    closing_this_month: Figure
    funnel: list[FunnelStep]
    funnel_since: date
    recent: list[TimelineEntry]
