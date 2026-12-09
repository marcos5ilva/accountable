import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActivityForm } from "../components/ActivityForm";
import { apiError, mockApi, renderApp } from "../test/render";
import { contact, org } from "../test/fixtures";
import { ContactForm } from "./contacts/ContactForm";
import { DealForm } from "./deals/DealForm";
import { OrganizationForm } from "./organizations/OrganizationForm";

const save = () => userEvent.click(screen.getByRole("button", { name: /^(Save|Log activity)$/ }));

test("organization: name required, then saves", async () => {
  const { calls } = mockApi({ "POST /organizations": (b: any) => org(9, b.name) });
  const onClose = vi.fn();
  renderApp(<OrganizationForm onClose={onClose} />);
  await save();
  expect(await screen.findByText("Name is required")).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
  await userEvent.type(screen.getByLabelText("Name"), "Acme");
  await userEvent.type(screen.getByLabelText("Industry"), "Retail");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "POST")!.body).toEqual({ name: "Acme", website: null, industry: "Retail", notes: null });
});

test("organization: server 422 shows under the field", async () => {
  mockApi({ "POST /organizations": () => apiError(422, "Name is taken", { name: "Name is taken" }) });
  renderApp(<OrganizationForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Name"), "Acme");
  await save();
  expect(await screen.findByText("Name is taken")).toBeInTheDocument();
});

test("contact: name required, email must be valid if given", async () => {
  mockApi({ "GET /organizations": [], "GET /deals": [] });
  renderApp(<ContactForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
  await save();
  expect(await screen.findByText("Name is required")).toBeInTheDocument();
  expect(screen.getByText("Enter a valid email address, like name@company.com")).toBeInTheDocument();
});

test("contact: server email error shows under Email", async () => {
  mockApi({
    "GET /organizations": [],
    "GET /deals": [],
    "POST /contacts": () => apiError(422, "bad", { email: "Enter a valid email address, like name@company.com" }),
  });
  renderApp(<ContactForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Name"), "Dana");
  await userEvent.type(screen.getByLabelText("Email"), "dana@x.y");
  await save();
  expect(await screen.findByText("Enter a valid email address, like name@company.com")).toBeInTheDocument();
});

test("deal: name and value required, value zero or more, probability 0–100", async () => {
  mockApi({ "GET /organizations": [], "GET /contacts": [contact(1, "Loner", null)] });
  renderApp(<DealForm onClose={() => {}} />);
  await userEvent.clear(screen.getByLabelText("Probability of close (%)"));
  await userEvent.type(screen.getByLabelText("Probability of close (%)"), "120");
  await save();
  expect(await screen.findByText("Name is required")).toBeInTheDocument();
  expect(screen.getByText("Value is required")).toBeInTheDocument();
  expect(screen.getByText("Probability must be between 0 and 100")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Value (USD)"), "-5");
  await save();
  expect(await screen.findByText("Value must be zero or more")).toBeInTheDocument();
});

test("activity: description required", async () => {
  mockApi({});
  renderApp(<ActivityForm link={{ contact_id: 1 }} onClose={() => {}} />);
  await save();
  expect(await screen.findByText("Description is required")).toBeInTheDocument();
});

test("activity: logs on the contact with the chosen type and follow-up", async () => {
  const { calls } = mockApi({ "POST /activities": (b: any) => ({ ...b, id: 1 }) });
  const onClose = vi.fn();
  renderApp(<ActivityForm link={{ contact_id: 4 }} onClose={onClose} />);
  await userEvent.click(screen.getByRole("radio", { name: /Call/ }));
  await userEvent.type(screen.getByLabelText("Description"), "Called about pricing");
  await userEvent.type(screen.getByLabelText("Follow-up date"), "2026-12-10");
  await save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  const body = calls.find((c) => c.method === "POST")!.body as Record<string, unknown>;
  expect(body).toMatchObject({ type: "call", description: "Called about pricing", follow_up_date: "2026-12-10", contact_id: 4, done: false });
  expect(body.occurred_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:00$/);
});
