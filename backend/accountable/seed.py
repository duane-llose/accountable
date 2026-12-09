"""Sample data for a small B2B company that sells software and services.

Generated from a fixed random seed, with every date placed around today, so
the dashboard, pipeline and follow-ups look alive whenever it's run. The
large data set (`--large`) is the same code with bigger numbers.

Run as `python -m accountable.seed [--large]`, or through `npm run seed`.
"""

import argparse
import random
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, delete, insert

from . import clock, rules
from . import seed_names as names
from .db import activities, contacts, deals, organizations, stage_changes

RANDOM_SEED = 20261205


@dataclass(frozen=True)
class Scale:
    organizations: int
    contacts: int
    contacts_without_organization: int
    won_per_month: int
    lost_per_month: int
    open_deals: int
    late_deals: int
    activities: int
    follow_ups_overdue: int
    follow_ups_today: int
    follow_ups_upcoming: int
    follow_ups_later: int


SAMPLE = Scale(
    organizations=30,
    contacts=120,
    contacts_without_organization=6,
    won_per_month=2,
    lost_per_month=1,
    open_deals=44,
    late_deals=5,
    activities=400,
    follow_ups_overdue=4,
    follow_ups_today=2,
    follow_ups_upcoming=6,
    follow_ups_later=3,
)

LARGE = Scale(
    organizations=1000,
    contacts=5000,
    contacts_without_organization=150,
    won_per_month=50,
    lost_per_month=25,
    open_deals=1100,
    late_deals=40,
    activities=20000,
    follow_ups_overdue=40,
    follow_ups_today=10,
    follow_ups_upcoming=60,
    follow_ups_later=40,
)

OPEN_STAGE_SHARE = {"new": 0.30, "qualified": 0.25, "proposal": 0.25, "negotiation": 0.20}
STATUS_SHARE = {"lead": 0.40, "qualified": 0.25, "customer": 0.35}
RANK = {key: i for i, key in enumerate(rules.OPEN_STAGES)}


def _split(total: int, shares: dict[str, float]) -> dict[str, int]:
    """Whole numbers in the given shares, adding up to `total`."""
    counts = {key: int(total * share) for key, share in shares.items()}
    leftover = total - sum(counts.values())
    for key in sorted(shares, key=lambda k: total * shares[k] - counts[k], reverse=True)[:leftover]:
        counts[key] += 1
    return counts


def _month_start(day: date, months_back: int) -> date:
    index = day.year * 12 + (day.month - 1) - months_back
    return date(index // 12, index % 12 + 1, 1)


class Generator:
    def __init__(self, scale: Scale, today: date, now_utc: datetime):
        self.scale = scale
        self.rng = random.Random(RANDOM_SEED)
        self.today = today
        self.now = now_utc
        # The latest moment anything can have happened: a few minutes ago.
        self.latest = now_utc - timedelta(minutes=5)
        self.local_now = now_utc.replace(tzinfo=UTC).astimezone().replace(tzinfo=None)

    # Time helpers

    def at(self, day: date, hour: int | None = None, minute: int | None = None) -> datetime:
        """A moment on a local business day, as naive UTC, never in the future."""
        hour = self.rng.randint(8, 17) if hour is None else hour
        minute = self.rng.choice([0, 5, 10, 15, 20, 30, 40, 45, 50]) if minute is None else minute
        local = datetime.combine(day, time(hour, minute))
        moment = local.astimezone(UTC).replace(tzinfo=None)
        return min(moment, self.latest)

    def between(self, start: datetime, end: datetime) -> datetime:
        if end <= start:
            return start
        seconds = int((end - start).total_seconds())
        moment = start + timedelta(seconds=self.rng.randint(0, seconds))
        return moment.replace(second=0, microsecond=0)

    # Records

    def organizations(self) -> list[dict]:
        rng = self.rng
        used: set[str] = set()
        rows = []
        prefixes = names.COMPANY_PREFIXES[:]
        rng.shuffle(prefixes)
        for i in range(self.scale.organizations):
            industry = names.INDUSTRIES[i % len(names.INDUSTRIES)]
            suffixes = names.COMPANY_SUFFIXES[industry]
            for attempt in range(200):
                prefix = prefixes[(i + attempt) % len(prefixes)]
                suffix = rng.choice(suffixes)
                name = f"{prefix} {suffix}"
                if name not in used:
                    break
            else:
                name = f"{prefix} {suffix} {i}"
            used.add(name)
            slug = f"{prefix}-{suffix.split()[0]}".lower().replace("&", "and")
            created = self.at(self.today - timedelta(days=rng.randint(400, 1200)))
            rows.append(
                {
                    "id": i + 1,
                    "name": name,
                    "website": f"{slug}.example",
                    "industry": industry,
                    "notes": rng.choice(names.ORG_NOTES),
                    "created_at": created,
                    "updated_at": created,
                }
            )
        return rows

    def contacts(self, orgs: list[dict]) -> list[dict]:
        rng = self.rng
        scale = self.scale
        statuses = [s for s, n in _split(scale.contacts, STATUS_SHARE).items() for _ in range(n)]
        rng.shuffle(statuses)
        with_org = scale.contacts - scale.contacts_without_organization
        org_ids = [orgs[i % len(orgs)]["id"] for i in range(min(len(orgs), with_org))]
        org_ids += [rng.choice(orgs)["id"] for _ in range(with_org - len(org_ids))]
        org_ids += [None] * scale.contacts_without_organization
        rng.shuffle(org_ids)
        domains = {o["id"]: o["website"] for o in orgs}
        unique_possible = len(names.FIRST_NAMES) * len(names.LAST_NAMES) >= scale.contacts * 2
        used: set[tuple[str, str]] = set()
        rows = []
        for i in range(scale.contacts):
            while True:
                first, last = rng.choice(names.FIRST_NAMES), rng.choice(names.LAST_NAMES)
                if not unique_possible or (first, last) not in used:
                    break
            used.add((first, last))
            org_id = org_ids[i]
            domain = domains[org_id] if org_id else "mail.example"
            created = self.at(self.today - timedelta(days=rng.randint(20, 700)))
            rows.append(
                {
                    "id": i + 1,
                    "first_name": first,
                    "last_name": last,
                    "email": f"{first}.{last}@{domain}".lower(),
                    "phone": f"(555) {rng.randint(200, 999)}-{rng.randint(1000, 9999)}"
                    if rng.random() < 0.9
                    else None,
                    "job_title": rng.choice(names.JOB_TITLES)
                    if org_id
                    else rng.choice(names.JOB_TITLES[:12]),
                    "organization_id": org_id,
                    "status": statuses[i],
                    "created_at": created,
                    "updated_at": created,
                }
            )
        return rows

    def _value_cents(self) -> int:
        dollars = self.rng.triangular(5_000, 150_000, 15_000)
        return int(round(dollars / 500) * 500) * 100

    def _path_to(self, rank: int) -> list[str]:
        """Open stages from New up to the one at `rank`, sometimes skipping one."""
        path = rules.OPEN_STAGES[: rank + 1]
        if len(path) >= 3 and self.rng.random() < 0.2:
            skipped = self.rng.randrange(1, len(path) - 1)
            path = path[:skipped] + path[skipped + 1 :]
        return path

    def _history(
        self, path: list[str], start: datetime, end: datetime
    ) -> list[tuple[str, datetime]]:
        """The stage changes along `path`, the first at `start` and the last at `end`."""
        if len(path) == 1:
            return [(path[0], start)]
        middle = sorted(self.between(start, end) for _ in path[1:-1])
        moments = [start, *middle, end]
        return list(zip(path, moments))

    def deals(self, orgs: list[dict], people: list[dict]) -> tuple[list[dict], list[dict]]:
        rng = self.rng
        scale = self.scale
        today = self.today
        by_org: dict[int, list[dict]] = {}
        for person in people:
            if person["organization_id"]:
                by_org.setdefault(person["organization_id"], []).append(person)

        specs: list[tuple[str, date, list[str], datetime, datetime]] = []

        # Won and lost deals in each of the last 12 months, this one included.
        for back in range(12):
            first = _month_start(today, back)
            last = min(_month_start(today, back - 1) - timedelta(days=1), today)
            span = (last - first).days
            for stage, per_month in (("won", scale.won_per_month), ("lost", scale.lost_per_month)):
                for _ in range(per_month):
                    close = first + timedelta(days=rng.randint(0, span))
                    reached = rng.randint(1, 3) if stage == "won" else rng.randint(0, 3)
                    path = [*self._path_to(reached), stage]
                    created = self.at(close - timedelta(days=rng.randint(30, 120)))
                    specs.append((stage, close, path, created, self.at(close)))

        # Open deals: a few running late, the rest closing in the next 4 months.
        counts = _split(scale.open_deals, OPEN_STAGE_SHARE)
        open_stages = [s for s, n in counts.items() for _ in range(n)]
        rng.shuffle(open_stages)
        for i, stage in enumerate(open_stages):
            if i < scale.late_deals:
                close = today - timedelta(days=rng.randint(1, 30))
            else:
                close = today + timedelta(days=rng.randint(1, 120))
            rank = RANK[stage]
            path = self._path_to(rank)
            if stage in ("qualified", "proposal") and rng.random() < 0.1:
                # Moved forward, then back again.
                path = [*path, rules.OPEN_STAGES[rank + 1], stage]
            age = rng.randint(5 + 12 * rank, 40 + 25 * rank)
            created = self.at(today - timedelta(days=age))
            last_change = self.between(created, self.latest) if len(path) > 1 else created
            specs.append((stage, close, path, created, last_change))

        rng.shuffle(specs)
        deal_rows, change_rows = [], []
        for deal_id, (stage, close, path, created, ended) in enumerate(specs, start=1):
            org = rng.choice(orgs)
            candidates = by_org.get(org["id"], [])
            contact = rng.choice(candidates) if candidates and rng.random() < 0.88 else None
            probability = rules.STAGE_PROBABILITY[stage]
            if stage in rules.OPEN_STAGES and rng.random() < 0.1:
                probability = max(5, min(95, probability + rng.choice([-15, -10, -5, 5, 10, 15])))
            history = self._history(path, created, max(ended, created))
            deal_rows.append(
                {
                    "id": deal_id,
                    "name": rng.choice(names.DEAL_NAMES),
                    "organization_id": org["id"],
                    "contact_id": contact["id"] if contact else None,
                    "stage": stage,
                    "value_cents": self._value_cents(),
                    "probability": probability,
                    "close_date": close,
                    "position": 0.0,
                    "created_at": history[0][1],
                    "updated_at": history[-1][1],
                }
            )
            previous = None
            for to_stage, moment in history:
                change_rows.append(
                    {
                        "deal_id": deal_id,
                        "from_stage": previous,
                        "to_stage": to_stage,
                        "changed_at": moment,
                        "created_at": moment,
                        "updated_at": moment,
                    }
                )
                previous = to_stage

        # Cards are ordered by close date within each column.
        for stage in rules.STAGE_KEYS:
            column = sorted(
                (d for d in deal_rows if d["stage"] == stage),
                key=lambda d: (d["close_date"], d["id"]),
            )
            for index, deal in enumerate(column, start=1):
                deal["position"] = index * rules.POSITION_STEP
        return deal_rows, change_rows

    def _description(self, kind: str) -> str:
        pool = {"call": names.CALL_NOTES, "email": names.EMAIL_NOTES, "note": names.NOTE_NOTES}[
            kind
        ]
        return self.rng.choice(pool)

    def _kind(self) -> str:
        return self.rng.choices(["call", "email", "note"], weights=[40, 35, 25])[0]

    def activities(self, people: list[dict], deal_rows: list[dict]) -> list[dict]:
        rng = self.rng
        scale = self.scale
        today = self.today
        rows: list[dict] = []

        def add(kind, contact_id, deal_id, description, moment, follow_up=None, done=False):
            rows.append(
                {
                    "type": kind,
                    "contact_id": contact_id,
                    "deal_id": deal_id,
                    "description": description,
                    "occurred_at": min(moment, self.latest),
                    "follow_up_date": follow_up,
                    "follow_up_done": done,
                    "created_at": min(moment, self.latest),
                    "updated_at": min(moment, self.latest),
                }
            )

        # Follow-ups that are still to do, on open deals.
        open_deals = [d for d in deal_rows if d["stage"] in rules.OPEN_STAGES]
        groups = [
            (scale.follow_ups_overdue, lambda: today - timedelta(days=rng.randint(1, 10))),
            (scale.follow_ups_today, lambda: today),
            (scale.follow_ups_upcoming, lambda: today + timedelta(days=rng.randint(1, 7))),
            (scale.follow_ups_later, lambda: today + timedelta(days=rng.randint(8, 21))),
        ]
        for count, due in groups:
            for _ in range(count):
                deal = rng.choice(open_deals)
                follow_up = due()
                logged = min(follow_up, today) - timedelta(days=rng.randint(1, 6))
                add(
                    rng.choice(["call", "email", "note"]),
                    deal["contact_id"],
                    deal["id"],
                    rng.choice(names.FOLLOW_UP_TASKS),
                    max(self.at(logged), deal["created_at"]),
                    follow_up,
                )

        remaining = scale.activities - len(rows)
        contact_only = remaining // 5
        on_deals = remaining - contact_only

        # Activities on deals, linked to the deal's main contact too.
        for i in range(on_deals):
            deal = deal_rows[i % len(deal_rows)] if i < len(deal_rows) else rng.choice(deal_rows)
            end = self.latest
            if deal["stage"] not in rules.OPEN_STAGES:
                end = min(end, self.at(deal["close_date"], 18, 0))
            moment = self.between(deal["created_at"], end)
            kind = self._kind()
            follow_up, done = None, False
            if moment < self.latest - timedelta(days=14) and rng.random() < 0.12:
                follow_up = moment.date() + timedelta(days=rng.randint(2, 10))
                done = True
            add(
                kind,
                deal["contact_id"],
                deal["id"],
                self._description(kind),
                moment,
                follow_up,
                done,
            )

        # Activities on contacts alone, mostly leads and qualified contacts.
        prospects = [p for p in people if p["status"] != "customer"] or people
        for _ in range(contact_only):
            person = rng.choice(prospects if rng.random() < 0.7 else people)
            moment = self.between(self.latest - timedelta(days=365), self.latest)
            kind = self._kind()
            add(kind, person["id"], None, self._description(kind), moment)

        # A couple of things already happened today, so recent activity
        # starts with "Today".
        minutes_today = self.local_now.hour * 60 + self.local_now.minute
        if minutes_today > 30:
            for entry in rng.sample([r for r in rows if r["follow_up_date"] is None], 2):
                moment = self.now - timedelta(minutes=rng.randint(10, min(240, minutes_today - 10)))
                entry["occurred_at"] = entry["created_at"] = entry["updated_at"] = moment.replace(
                    second=0, microsecond=0
                )
        return rows


def _chunks(rows: list[dict], size: int = 2000):
    for start in range(0, len(rows), size):
        yield rows[start : start + size]


def load(conn: Connection, scale: Scale) -> None:
    """Replaces every record with freshly generated data, in this transaction."""
    for table in (activities, stage_changes, deals, contacts, organizations):
        conn.execute(delete(table))
    generator = Generator(scale, clock.today(), clock.now())
    orgs = generator.organizations()
    people = generator.contacts(orgs)
    deal_rows, change_rows = generator.deals(orgs, people)
    activity_rows = generator.activities(people, deal_rows)
    for table, rows in (
        (organizations, orgs),
        (contacts, people),
        (deals, deal_rows),
        (stage_changes, change_rows),
        (activities, activity_rows),
    ):
        for chunk in _chunks(rows):
            conn.execute(insert(table), chunk)


def seed(engine: Engine, *, large: bool = False) -> None:
    """Replace all data with the sample data set (or the large one)."""
    with engine.begin() as conn:
        load(conn, LARGE if large else SAMPLE)


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset the database to the sample data.")
    parser.add_argument(
        "--large", action="store_true", help="load the large data set for performance checks"
    )
    args = parser.parse_args()
    from . import db

    engine = db.make_engine()
    db.create_tables(engine)
    seed(engine, large=args.large)
    with engine.begin() as conn:
        conn.exec_driver_sql("PRAGMA wal_checkpoint(TRUNCATE)")
    kind = "Large data set" if args.large else "Sample data"
    print(f"{kind} loaded into {db.db_path()}")


if __name__ == "__main__":
    main()
