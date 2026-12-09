import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderApp } from "../../test/render";
import { contact, deal, org } from "../../test/fixtures";
import { DealForm } from "./DealForm";

const routes = () => ({
  "GET /organizations": [org(1, "Acme"), org(2, "Bramble")],
  "GET /contacts": [contact(10, "Ann (Acme)", 1), contact(11, "Abe (Acme)", 1), contact(20, "Ben (Bramble)", 2)],
});

const options = (label: string) =>
  within(screen.getByLabelText(label)).getAllByRole("option").map((o) => o.textContent);

test("contact picker lists only the chosen organization's contacts, disabled until one is chosen (R-DEAL-2)", async () => {
  mockApi(routes());
  renderApp(<DealForm onClose={() => {}} />);
  await screen.findByRole("option", { name: "Acme" });
  expect(screen.getByLabelText("Main contact")).toBeDisabled();
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.getByLabelText("Main contact")).toBeEnabled();
  expect(options("Main contact")).toEqual(["No main contact", "Ann (Acme)", "Abe (Acme)"]);
});

test("changing organization clears a mismatched contact with a warning (C6)", async () => {
  mockApi(routes());
  renderApp(<DealForm onClose={() => {}} deal={deal({ id: 5, organization_id: 1, main_contact_id: 10 })} />);
  await screen.findByRole("option", { name: "Ann (Acme)" });
  expect(screen.getByLabelText("Main contact")).toHaveValue("10");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Bramble");
  expect(screen.getByLabelText("Main contact")).toHaveValue("");
  expect(screen.getByRole("status")).toHaveTextContent("Ann (Acme) isn't at Bramble, so they will no longer be the main contact.");
});

test("probability is sent only when edited by hand (C4)", async () => {
  const { calls } = mockApi({ ...routes(), "PATCH /deals/5": (b: any) => deal({ id: 5, ...b }) });
  const onClose = vi.fn();
  renderApp(<DealForm onClose={onClose} deal={deal({ id: 5, stage: "proposal", probability: 63 })} />);
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "negotiation");
  expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("75"); // shown straight away
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  const first = calls.filter((c) => c.method === "PATCH")[0].body as Record<string, unknown>;
  expect(first.stage).toBe("negotiation");
  expect(first).not.toHaveProperty("probability");
});

test("a hand-set probability in the same save is sent (C4)", async () => {
  const { calls } = mockApi({ ...routes(), "PATCH /deals/5": (b: any) => deal({ id: 5, ...b }) });
  const onClose = vi.fn();
  renderApp(<DealForm onClose={onClose} deal={deal({ id: 5, stage: "proposal", probability: 50 })} />);
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "negotiation");
  await userEvent.clear(screen.getByLabelText("Probability of close (%)"));
  await userEvent.type(screen.getByLabelText("Probability of close (%)"), "90");
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "qualified");
  expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("90"); // the hand value wins
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.filter((c) => c.method === "PATCH")[0].body).toMatchObject({ stage: "qualified", probability: 90 });
});

test("value is sent in cents and a preset stage is used", async () => {
  const { calls } = mockApi({ ...routes(), "POST /deals": (b: any) => deal({ id: 9, ...b }) });
  const onClose = vi.fn();
  renderApp(<DealForm onClose={onClose} preset={{ stage: "proposal" }} />);
  expect(screen.getByLabelText("Stage")).toHaveValue("proposal");
  expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("50");
  await userEvent.type(screen.getByLabelText("Name"), "Kiosks");
  await userEvent.type(screen.getByLabelText("Value (USD)"), "48,200.50");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ name: "Kiosks", stage: "proposal", value: 4_820_050 });
});
