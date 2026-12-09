"""The dashboard's figures, every one computed with SQL aggregates."""

from datetime import date, datetime

from sqlalchemy import Connection, and_, case, func, select

from .. import clock, rules
from ..db import deals, stage_changes
from ..schemas import (
    Dashboard,
    Figure,
    FollowUpCounts,
    FunnelStep,
    MonthPoint,
    StageFigure,
    StageKey,
    Tiles,
    WonThisMonth,
)
from . import activities as activity_service
from . import timeline

expected_sql = (deals.c.value_cents * deals.c.probability + 50) // 100
is_open = deals.c.stage.in_(rules.OPEN_STAGES)


def month_start(day: date, months_back: int = 0) -> date:
    index = day.year * 12 + (day.month - 1) - months_back
    return date(index // 12, index % 12 + 1, 1)


def _figure(conn: Connection, *where) -> Figure:
    row = conn.execute(
        select(func.count(), func.coalesce(func.sum(deals.c.value_cents), 0)).where(*where)
    ).one()
    return Figure(count=row[0], value_cents=row[1])


def _months(conn: Connection, today: date) -> list[MonthPoint]:
    first = month_start(today, 11)
    end = month_start(today, -1)
    month = func.strftime("%Y-%m", deals.c.close_date)
    rows = conn.execute(
        select(month, func.count(), func.sum(deals.c.value_cents))
        .where(deals.c.stage == "won", deals.c.close_date >= first, deals.c.close_date < end)
        .group_by(month)
    ).all()
    found = {r[0]: (r[1], r[2]) for r in rows}
    points = []
    for back in range(11, -1, -1):
        key = month_start(today, back).strftime("%Y-%m")
        count, value = found.get(key, (0, 0))
        points.append(
            MonthPoint(month=key, won_count=count, won_value_cents=value, partial=back == 0)
        )
    return points


def _pipeline_by_stage(conn: Connection) -> list[StageFigure]:
    rows = conn.execute(
        select(
            deals.c.stage,
            func.count(),
            func.sum(deals.c.value_cents),
            func.sum(expected_sql),
        )
        .where(is_open)
        .group_by(deals.c.stage)
    ).all()
    found = {r[0]: r[1:] for r in rows}
    return [
        StageFigure(
            stage=key,
            label=rules.STAGE_LABELS[key],
            count=found.get(key, (0, 0, 0))[0],
            value_cents=found.get(key, (0, 0, 0))[1],
            expected_cents=found.get(key, (0, 0, 0))[2],
        )
        for key in rules.OPEN_STAGES
    ]


FUNNEL_STAGES: list[StageKey] = [*rules.OPEN_STAGES, "won"]
# How far along each stage is. Lost doesn't count as later than anything.
REACH = {"new": 1, "qualified": 2, "proposal": 3, "negotiation": 4, "won": 5, "lost": 0}


def _funnel(conn: Connection, since: date) -> list[FunnelStep]:
    """For deals created since `since`: the value and number of deals that
    reached each stage. A deal counts toward a stage if it ever reached that
    stage or a later one; it counts toward Won only if it is won."""
    reach = case(REACH, value=stage_changes.c.to_stage)
    per_deal = (
        select(
            deals.c.id,
            deals.c.value_cents,
            deals.c.stage,
            func.max(reach).label("reached"),
        )
        .join(stage_changes, stage_changes.c.deal_id == deals.c.id)
        .where(deals.c.created_at >= datetime.combine(since, datetime.min.time()))
        .group_by(deals.c.id)
        .subquery()
    )
    columns = []
    for key in FUNNEL_STAGES:
        if key == "won":
            hit = per_deal.c.stage == "won"
        else:
            hit = per_deal.c.reached >= REACH[key]
        columns.append(func.count(case((hit, 1))))
        columns.append(func.coalesce(func.sum(case((hit, per_deal.c.value_cents))), 0))
    row = conn.execute(select(*columns).select_from(per_deal)).one()

    steps = []
    previous = None
    for i, key in enumerate(FUNNEL_STAGES):
        count, value = row[2 * i], row[2 * i + 1]
        pct = None
        if previous is not None and previous > 0:
            pct = round(value * 100 / previous, 1)
        steps.append(
            FunnelStep(
                stage=key,
                label=rules.STAGE_LABELS[key],
                count=count,
                value_cents=value,
                pct_of_previous=pct,
            )
        )
        previous = value
    return steps


def dashboard(conn: Connection) -> Dashboard:
    today = clock.today()
    this_month = month_start(today)
    next_month = month_start(today, -1)
    last_month = month_start(today, 1)

    open_pipeline = _figure(conn, is_open)
    expected = conn.execute(
        select(func.coalesce(func.sum(expected_sql), 0)).where(is_open)
    ).scalar_one()
    won = _figure(
        conn,
        deals.c.stage == "won",
        deals.c.close_date >= this_month,
        deals.c.close_date < next_month,
    )
    won_last = _figure(
        conn,
        deals.c.stage == "won",
        deals.c.close_date >= last_month,
        deals.c.close_date < this_month,
    )
    follow_ups = activity_service.follow_ups(conn)

    funnel_since = month_start(today, 11)
    return Dashboard(
        today=today,
        tiles=Tiles(
            open_pipeline=open_pipeline,
            expected_cents=expected,
            won_this_month=WonThisMonth(
                count=won.count,
                value_cents=won.value_cents,
                last_month=last_month.strftime("%Y-%m"),
                last_month_value_cents=won_last.value_cents,
            ),
            follow_ups=FollowUpCounts(
                overdue=follow_ups.overdue.count,
                today=follow_ups.today.count,
                upcoming=follow_ups.upcoming.count,
            ),
        ),
        months=_months(conn, today),
        pipeline_by_stage=_pipeline_by_stage(conn),
        late=_figure(conn, is_open, deals.c.close_date < today),
        closing_this_month=_figure(
            conn, is_open, and_(deals.c.close_date >= this_month, deals.c.close_date < next_month)
        ),
        funnel=_funnel(conn, funnel_since),
        funnel_since=funnel_since,
        recent=timeline.recent(conn, 7),
    )
