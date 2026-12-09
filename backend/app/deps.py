"""Shared request plumbing: one transaction per request, and error helpers."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import date

from fastapi import HTTPException, Request
from sqlalchemy import Connection


def get_conn(request: Request) -> Iterator[Connection]:
    """A connection inside a transaction, committed when the request succeeds."""
    with request.app.state.engine.begin() as conn:
        yield conn


class ApiError(HTTPException):
    def __init__(self, status: int, message: str, errors: dict[str, str] | None = None):
        super().__init__(status_code=status, detail={"message": message, "errors": errors or {}})


def field_error(field: str, message: str) -> ApiError:
    return ApiError(422, message, {field: message})


def not_found(kind: str) -> ApiError:
    return ApiError(404, f"{kind} not found")


def iso(d: date | None) -> str | None:
    return d.isoformat() if d else None


def parse_date(s: str | None) -> date | None:
    return date.fromisoformat(s) if s else None
