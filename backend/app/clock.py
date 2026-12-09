"""The one clock every date rule reads (C10). Tests can freeze it."""

from __future__ import annotations

from datetime import date, datetime

_frozen: datetime | None = None


def now() -> datetime:
    """Local date and time, to the second."""
    return (_frozen or datetime.now()).replace(microsecond=0)


def today() -> date:
    return now().date()


def freeze(at: datetime | None) -> None:
    """Freeze the clock at a local date-time, or unfreeze with None."""
    global _frozen
    _frozen = at


def stamp() -> str:
    """Current local time as an ISO string, e.g. 2026-12-06T14:03:00."""
    return now().isoformat()
