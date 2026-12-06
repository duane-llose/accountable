"""The pipeline board: six columns of cards with their totals, and the open
totals above them. Won and Lost show only deals closed in the last 90 days."""

from datetime import timedelta

from sqlalchemy import Connection, or_

from .. import clock, rules
from ..db import deals
from ..schemas import ColumnTotals, Pipeline, PipelineColumn
from .deals import base_select, to_model


def totals(cards) -> ColumnTotals:
    return ColumnTotals(
        count=len(cards),
        value_cents=sum(c.value_cents for c in cards),
        expected_cents=sum(c.expected_cents for c in cards),
    )


def board(conn: Connection) -> Pipeline:
    since = clock.today() - timedelta(days=rules.CLOSED_WINDOW_DAYS)
    rows = conn.execute(
        base_select()
        .where(
            or_(
                deals.c.stage.in_(rules.OPEN_STAGES),
                deals.c.close_date >= since,
            )
        )
        .order_by(deals.c.position, deals.c.id)
    ).mappings()
    by_stage: dict[str, list] = {key: [] for key in rules.STAGE_KEYS}
    for row in rows:
        by_stage[row["stage"]].append(to_model(row))

    columns = [
        PipelineColumn(
            stage=stage["key"],
            label=stage["label"],
            open=stage["open"],
            totals=totals(by_stage[stage["key"]]),
            cards=by_stage[stage["key"]],
        )
        for stage in rules.STAGES
    ]
    open_cards = [card for key in rules.OPEN_STAGES for card in by_stage[key]]
    return Pipeline(
        columns=columns,
        open_totals=totals(open_cards),
        closed_window_days=rules.CLOSED_WINDOW_DAYS,
    )
