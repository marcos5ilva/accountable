import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "../test/render";
import { SidePanel } from "./SidePanel";

const footer = <button>Save</button>;

test("Escape closes a clean panel", async () => {
  const onClose = vi.fn();
  renderApp(
    <SidePanel open title="Add contact" onClose={onClose} footer={footer}>
      <input aria-label="Name" />
    </SidePanel>,
  );
  expect(screen.getByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalled();
});

test("unsaved changes ask first", async () => {
  const onClose = vi.fn();
  renderApp(
    <SidePanel open dirty title="Edit contact" onClose={onClose} footer={footer}>
      <input aria-label="Name" />
    </SidePanel>,
  );
  await userEvent.keyboard("{Escape}");
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("You have unsaved changes. Discard them?")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.queryByText(/unsaved changes/)).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  await userEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(onClose).toHaveBeenCalled();
});
