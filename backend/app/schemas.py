"""Request models and field validation. Responses are plain dicts built in the routers.

Messages are written to be shown under the form field as they are. A message that
belongs to a field but is raised by a whole-model check starts with "field: ".
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal, Optional

from email_validator import EmailNotValidError, validate_email
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


def _blank_to_none(v):
    if isinstance(v, str) and not v.strip():
        return None
    return v


def _required(label: str):
    def check(v):
        if v is None or (isinstance(v, str) and not v.strip()):
            raise ValueError(f"{label} is required")
        return v

    return check


def _email(v):
    v = _blank_to_none(v)
    if v is None:
        return None
    if not isinstance(v, str):
        raise ValueError("Enter a valid email address, like name@company.com")
    try:
        validate_email(v.strip(), check_deliverability=False)
    except EmailNotValidError:
        raise ValueError("Enter a valid email address, like name@company.com") from None
    return v.strip()


def _value(v):
    if v is None:
        raise ValueError("Value is required")
    if v < 0:
        raise ValueError("Value must be zero or more")
    return v


def _probability(v):
    if v is not None and not 0 <= v <= 100:
        raise ValueError("Probability must be between 0 and 100")
    return v


def _local(v: datetime | None):
    if v is None:
        raise ValueError("Date is required")
    return v.replace(tzinfo=None, microsecond=0)


def _not_null(label: str):
    def check(v):
        if v is None:
            raise ValueError(f"{label} is required")
        return v

    return check


Text = Annotated[Optional[str], BeforeValidator(_blank_to_none)]
Name = Annotated[Optional[str], AfterValidator(_required("Name"))]
Email = Annotated[Optional[str], BeforeValidator(_email)]
DateOrBlank = Annotated[Optional[date], BeforeValidator(_blank_to_none)]
Cents = Annotated[Optional[int], AfterValidator(_value)]
Percent = Annotated[Optional[int], AfterValidator(_probability)]


class _In(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    def _need(self, *fields: tuple[str, str]):
        for field, label in fields:
            if field not in self.model_fields_set:
                raise ValueError(f"{field}: {label} is required")


# Organizations ---------------------------------------------------------------


class OrganizationUpdate(_In):
    name: Name = None
    website: Text = None
    industry: Text = None
    notes: Text = None


class OrganizationCreate(OrganizationUpdate):
    @model_validator(mode="after")
    def _check(self):
        self._need(("name", "Name"))
        return self


# Contacts --------------------------------------------------------------------


class ContactUpdate(_In):
    name: Name = None
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: Optional[int] = None
    status: Annotated[Optional[Status], AfterValidator(_not_null("Status"))] = None


class ContactCreate(ContactUpdate):
    status: Annotated[Optional[Status], AfterValidator(_not_null("Status"))] = "lead"

    @model_validator(mode="after")
    def _check(self):
        self._need(("name", "Name"))
        return self


# Deals -----------------------------------------------------------------------


class DealUpdate(_In):
    name: Name = None
    organization_id: Optional[int] = None
    main_contact_id: Optional[int] = None
    stage: Annotated[Optional[Stage], AfterValidator(_not_null("Stage"))] = None
    value: Cents = None  # whole US cents
    probability: Percent = None
    close_date: DateOrBlank = None


class DealCreate(DealUpdate):
    stage: Annotated[Optional[Stage], AfterValidator(_not_null("Stage"))] = "new"

    @model_validator(mode="after")
    def _check(self):
        self._need(("name", "Name"), ("value", "Value"))
        return self


class DealMove(_In):
    stage: Stage
    before_id: Optional[int] = None
    after_id: Optional[int] = None


# Activities ------------------------------------------------------------------


class ActivityUpdate(_In):
    type: Annotated[Optional[ActivityType], AfterValidator(_not_null("Type"))] = None
    description: Annotated[Optional[str], AfterValidator(_required("Description"))] = None
    occurred_at: Annotated[Optional[datetime], AfterValidator(_local)] = None
    follow_up_date: DateOrBlank = None
    done: Annotated[Optional[bool], AfterValidator(_not_null("Done"))] = None


class ActivityCreate(ActivityUpdate):
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    done: Annotated[Optional[bool], AfterValidator(_not_null("Done"))] = False

    @model_validator(mode="after")
    def _check(self):
        self._need(("type", "Type"), ("description", "Description"))
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("contact_id: Link the activity to one contact or one deal")
        return self
