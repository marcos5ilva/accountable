import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { contact, deal, org } from "../../test/fixtures";
import { mockApi, renderApp } from "../../test/render";
import { PipelinePage } from "./PipelinePage";

const deals = [
  deal({ id: 1, name: "Late one", stage: "proposal", value: 100_00, probability: 50, close_date: "2026-01-01", is_late: true, organization_name: "Acme" }),
  deal({ id: 2, name: "On time", stage: "proposal", value: 300_00, probability: 50, close_date: "2099-01-01", organization_name: "Bramble" }),
  deal({ id: 3, name: "Fresh", stage: "new", value: 50_00, probability: 10, organization_name: "Acme" }),
  deal({ id: 4, name: "Done deal", stage: "won", value: 999_00, probability: 100, close_date: "2026-11-01" }),
];

function setup() {
  mockApi({ "GET /deals": deals, "GET /organizations": [org(1, "Acme")], "GET /contacts": [contact(1, "Ann", 1)] });
  renderApp(<PipelinePage />);
}

test("late cards show the badge and the dot (R-PIPE-6)", async () => {
  setup();
  const late = await screen.findByRole("button", { name: "Late one" });
  expect(within(late).getByText("Late")).toBeInTheDocument();
  expect(late.querySelector(".late-dot")).not.toBeNull();
  const fine = screen.getByRole("button", { name: "On time" });
  expect(within(fine).queryByText("Late")).not.toBeInTheDocument();
  expect(fine.querySelector(".late-dot")).toBeNull();
  expect(screen.getByText("· 1 late")).toBeInTheDocument();
});

test("board and column totals leave out Won (R-PIPE-1, R-PIPE-2)", async () => {
  setup();
  const summary = await screen.findByRole("region", { name: "Pipeline summary" });
  expect(within(summary).getByText("$450")).toBeInTheDocument(); // open value
  expect(within(summary).getByText("$205")).toBeInTheDocument(); // 50 + 150 + 5
  const proposal = screen.getByRole("region", { name: "Proposal column" });
  expect(within(proposal).getByTestId("count-proposal")).toHaveTextContent("2");
  expect(within(proposal).getByText("$400")).toBeInTheDocument();
  const won = screen.getByRole("region", { name: "Won column" });
  expect(within(won).getByText("Done deal")).toBeInTheDocument();
  expect(within(won).getByText("Drop here to mark won")).toBeInTheDocument();
});

test("search filters cards and the totals say so (R-PIPE-7)", async () => {
  setup();
  await screen.findByRole("button", { name: "Late one" });
  await userEvent.type(screen.getByRole("searchbox"), "acme");
  expect(screen.queryByRole("button", { name: "On time" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Fresh" })).toBeInTheDocument();
  expect(screen.getByText("Totals are for the 2 filtered cards.")).toBeInTheDocument();
  const summary = screen.getByRole("region", { name: "Pipeline summary" });
  expect(within(summary).getByText("$150")).toBeInTheDocument();
});

test("+ opens the deal form at that stage (R-PIPE-5)", async () => {
  setup();
  await userEvent.click(await screen.findByRole("button", { name: "Add deal at Negotiation" }));
  const form = screen.getByRole("dialog", { name: "Add deal" });
  expect(within(form).getByLabelText("Stage")).toHaveValue("negotiation");
  expect(within(form).getByLabelText("Probability of close (%)")).toHaveValue("75");
});
