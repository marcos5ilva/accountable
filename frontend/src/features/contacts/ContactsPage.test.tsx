import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderApp } from "../../test/render";
import { contact } from "../../test/fixtures";
import { ContactsPage } from "./ContactsPage";

test("status filter with a count on each option (R-CON-2)", async () => {
  mockApi({
    "GET /contacts": [
      contact(1, "Ann", null, "lead"),
      contact(2, "Ben", null, "lead"),
      contact(3, "Cy", null, "qualified"),
      contact(4, "Di", null, "customer"),
    ],
  });
  renderApp(<ContactsPage />);
  const group = await screen.findByRole("group", { name: "Filter by status" });
  expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual(["All 4", "Lead 2", "Qualified 1", "Customer 1"]);
  await userEvent.click(within(group).getByRole("button", { name: /Lead/ }));
  expect(screen.getByText("2 contacts")).toBeInTheDocument();
  expect(screen.queryByText("Cy")).not.toBeInTheDocument();
  await userEvent.click(within(group).getByRole("button", { name: /Customer/ }));
  expect(screen.getByText("Di")).toBeInTheDocument();
  expect(screen.getByText("1 contact")).toBeInTheDocument();
  // search works together with the filter, and matches the status label
  await userEvent.click(within(group).getByRole("button", { name: /All/ }));
  await userEvent.type(screen.getByRole("searchbox"), "qualif");
  expect(screen.getByText("Cy")).toBeInTheDocument();
  expect(screen.getByText("1 contact")).toBeInTheDocument();
});
