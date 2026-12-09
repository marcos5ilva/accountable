"""FastAPI app. `uvicorn backend.app.main:app` serves it; tests call create_app()."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .db import create_tables, db_path, make_engine
from .routers import activities, contacts, dashboard, deals, organizations, pipeline


def _field_errors(exc: RequestValidationError) -> dict[str, str]:
    errors: dict[str, str] = {}
    for e in exc.errors():
        loc = [str(p) for p in e.get("loc", ()) if p != "body"]
        msg: str = e.get("msg", "Invalid value")
        if msg.startswith("Value error, "):
            msg = msg[len("Value error, ") :]
        field = loc[0] if loc else ""
        if not field and ": " in msg:
            field, msg = msg.split(": ", 1)
        if e.get("type") == "missing":
            msg = "This field is required"
        elif e.get("type") == "literal_error":
            msg = "Choose one of the options"
        elif e.get("type") == "extra_forbidden":
            msg = "Unknown field"
        elif e.get("type", "").startswith(("int_", "date_", "datetime_", "float_", "bool_")):
            msg = "Enter a valid value"
        errors.setdefault(field or "_", msg)
    return errors


def create_app(path: Path | str | None = None, *, seed: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        from .seed import seed_if_new

        target = Path(path) if path else db_path()
        is_new = not target.exists()
        app.state.engine = make_engine(target)
        create_tables(app.state.engine)
        if is_new and seed:
            seed_if_new(app.state.engine)
        yield
        app.state.engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)

    @app.exception_handler(RequestValidationError)
    async def _validation(_req: Request, exc: RequestValidationError):
        errors = _field_errors(exc)
        return JSONResponse(status_code=422, content={"message": next(iter(errors.values())), "errors": errors})

    @app.exception_handler(StarletteHTTPException)
    async def _http(_req: Request, exc: StarletteHTTPException):
        detail = exc.detail if isinstance(exc.detail, dict) else {"message": str(exc.detail), "errors": {}}
        return JSONResponse(status_code=exc.status_code, content=detail)

    @app.get("/api/health")
    def health() -> dict:
        return {"ok": True}

    for r in (organizations, contacts, deals, pipeline, activities, dashboard):
        app.include_router(r.router, prefix="/api")
    return app


app = create_app()
