import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "../test/render";
import { ConfirmDialog } from "./ConfirmDialog";

test("names the record, says the impact, and only deletes on Delete (R-TBL-5)", async () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  renderApp(
    <ConfirmDialog
      open
      title="Delete Northwind Traders?"
      message="3 contacts and 2 deals will be kept without an organization."
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  );
  expect(screen.getByRole("alertdialog", { name: "Delete Northwind Traders?" })).toBeInTheDocument();
  expect(screen.getByText("3 contacts and 2 deals will be kept without an organization.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test("Delete waits for the counts", () => {
  renderApp(<ConfirmDialog open title="Delete X?" message={null} onConfirm={() => {}} onClose={() => {}} />);
  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
});
