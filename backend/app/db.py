"""Database engine and tables (spec 3.3). SQLAlchemy Core, no raw SQL."""

from __future__ import annotations

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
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
)

DEFAULT_DB = Path("data") / "accountable.db"

metadata = MetaData()

organization = Table(
    "organization",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", String, nullable=False),
    Column("updated_at", String, nullable=False),
)

contact = Table(
    "contact",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", Integer, ForeignKey("organization.id", ondelete="SET NULL"), index=True),
    Column("status", String, nullable=False, server_default="lead"),
    Column("created_at", String, nullable=False),
    Column("updated_at", String, nullable=False),
    CheckConstraint("status IN ('lead','qualified','customer')", name="contact_status"),
)

deal = Table(
    "deal",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", Integer, ForeignKey("organization.id", ondelete="SET NULL"), index=True),
    Column("main_contact_id", Integer, ForeignKey("contact.id", ondelete="SET NULL"), index=True),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", String(10)),
    Column("position", Float, nullable=False),
    Column("created_at", String, nullable=False),
    Column("updated_at", String, nullable=False),
    CheckConstraint("stage IN ('new','qualified','proposal','negotiation','won','lost')", name="deal_stage"),
    CheckConstraint("value >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    Index("ix_deal_stage_position", "stage", "position"),
)

activity = Table(
    "activity",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("contact_id", Integer, ForeignKey("contact.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deal.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", String, nullable=False),
    Column("follow_up_date", String(10)),
    Column("done", Boolean, nullable=False, server_default="0"),
    Column("created_at", String, nullable=False),
    Column("updated_at", String, nullable=False),
    CheckConstraint("type IN ('note','call','email')", name="activity_type"),
    CheckConstraint(
        "(contact_id IS NULL) <> (deal_id IS NULL)",
        name="activity_one_link",
    ),
    Index("ix_activity_follow_up", "follow_up_date", "done"),
    Index("ix_activity_occurred", "occurred_at"),
)

deal_stage_change = Table(
    "deal_stage_change",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deal.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("from_stage", String),
    Column("to_stage", String, nullable=False),
    Column("changed_at", String, nullable=False),
    Index("ix_stage_change_changed", "changed_at"),
)


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)


def make_engine(path: Path | str | None = None) -> Engine:
    path = Path(path) if path else db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_conn, _record):  # pragma: no cover - trivial
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.execute("PRAGMA journal_mode=WAL")
        cur.close()

    return engine


def create_tables(engine: Engine) -> None:
    metadata.create_all(engine)
