"""Removes the activities a delete would leave with no links.

The check constraint on activities says each one is linked to a contact or a
deal. Deleting a record sets its activities' link to none, so the activities
linked only to the records being deleted are removed first, in the same
transaction.
"""

from sqlalchemy import Connection, and_, delete, func, or_, select

from ..db import activities


def _orphan_condition(contact_ids=None, deal_ids=None):
    """Activities whose every link points at a record being deleted."""
    contact_gone = activities.c.contact_id.is_(None)
    deal_gone = activities.c.deal_id.is_(None)
    if contact_ids is not None:
        contact_gone = or_(contact_gone, activities.c.contact_id.in_(contact_ids))
    if deal_ids is not None:
        deal_gone = or_(deal_gone, activities.c.deal_id.in_(deal_ids))
    return and_(contact_gone, deal_gone)


def count_orphans(conn: Connection, *, contact_ids=None, deal_ids=None) -> int:
    return conn.execute(
        select(func.count()).select_from(activities).where(_orphan_condition(contact_ids, deal_ids))
    ).scalar_one()


def delete_orphans(conn: Connection, *, contact_ids=None, deal_ids=None) -> int:
    result = conn.execute(delete(activities).where(_orphan_condition(contact_ids, deal_ids)))
    return result.rowcount
