import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderApp } from "../../test/render";
import { contact, deal, org } from "../../test/fixtures";
import { ContactForm } from "./ContactForm";

test("moving to another organization says how many deals are affected (C6)", async () => {
  mockApi({
    "GET /organizations": [org(1, "Acme"), org(2, "Bramble")],
    "GET /deals": [
      deal({ id: 1, organization_id: 1, main_contact_id: 10 }),
      deal({ id: 2, organization_id: 1, main_contact_id: 10 }),
      deal({ id: 3, organization_id: 1, main_contact_id: 11 }),
    ],
  });
  renderApp(<ContactForm contact={{ ...contact(10, "Ann", 1) }} onClose={() => {}} />);
  await screen.findByRole("option", { name: "Bramble" });
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Bramble");
  expect(screen.getByRole("status")).toHaveTextContent("2 deals affected: Ann will no longer be the main contact on them.");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
