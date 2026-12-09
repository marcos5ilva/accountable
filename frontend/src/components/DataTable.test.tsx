import { createColumnHelper } from "@tanstack/react-table";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "../test/render";
import { DataTable } from "./DataTable";

interface Row {
  id: number;
  name: string;
  city: string;
  value: number;
}
const col = createColumnHelper<Row>();
const columns = [
  col.accessor("name", { header: "Name" }),
  col.accessor("city", { header: "City" }),
  col.accessor("value", { header: "Value", meta: { numeric: true } }),
];
const data: Row[] = [
  { id: 1, name: "Northwind", city: "Boston", value: 30 },
  { id: 2, name: "acme", city: "Denver", value: 10 },
  { id: 3, name: "Bramble", city: "Austin", value: 20 },
];

function setup(extra: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) {
  const props = {
    data,
    columns,
    getRowId: (r: Row) => String(r.id),
    rowLabel: (r: Row) => r.name,
    noun: ["company", "companies"] as [string, string],
    ...extra,
  };
  renderApp(<DataTable<Row> {...props} />);
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);

test("search matches any text column, case-insensitive (R-TBL-1)", async () => {
  setup();
  await userEvent.type(screen.getByRole("searchbox"), "DEN");
  expect(names()).toEqual(["acme"]);
  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.type(screen.getByRole("searchbox"), "north");
  expect(names()).toEqual(["Northwind"]);
  expect(screen.getByText("1 company")).toBeInTheDocument();
});

test("number columns are not matched as text", async () => {
  setup();
  await userEvent.type(screen.getByRole("searchbox"), "30");
  expect(screen.getByText(/No matches/)).toBeInTheDocument();
});

test("sort asc, desc, then clear, with an arrow (R-TBL-2)", async () => {
  setup();
  const header = screen.getByRole("button", { name: "Name" });
  await userEvent.click(header);
  expect(names()).toEqual(["acme", "Bramble", "Northwind"]);
  expect(screen.getByLabelText("sorted ascending")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Name/ }));
  expect(names()).toEqual(["Northwind", "Bramble", "acme"]);
  expect(screen.getByLabelText("sorted descending")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Name/ }));
  expect(names()).toEqual(["Northwind", "acme", "Bramble"]);
  expect(screen.queryByLabelText(/sorted/)).not.toBeInTheDocument();
});

test("numbers sort ascending first", async () => {
  setup();
  await userEvent.click(screen.getByRole("button", { name: "Value" }));
  expect(names()).toEqual(["acme", "Bramble", "Northwind"]);
});

test("no matches shows a clear button (R-TBL-6)", async () => {
  setup();
  await userEvent.type(screen.getByRole("searchbox"), "zzz");
  expect(screen.getByText("No matches for “zzz”")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(names()).toHaveLength(3);
});

test("row click opens the record; row menu edits and deletes (R-TBL-4)", async () => {
  const onRowClick = vi.fn();
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  setup({ onRowClick, onEdit, onDelete });
  await userEvent.click(screen.getByText("Bramble"));
  expect(onRowClick).toHaveBeenCalledWith(data[2]);

  await userEvent.click(screen.getByRole("button", { name: "Actions for acme" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(onEdit).toHaveBeenCalledWith(data[1]);
  await userEvent.click(screen.getByRole("button", { name: "Actions for acme" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalledWith(data[1]);
  expect(onRowClick).toHaveBeenCalledTimes(1);
});

test("many rows are virtualised", () => {
  const many = Array.from({ length: 3000 }, (_, i) => ({ id: i, name: `Row ${i}`, city: "X", value: i }));
  setup({ data: many });
  expect(screen.getAllByRole("row").length).toBeLessThan(200);
  expect(screen.getByText("3,000 companies")).toBeInTheDocument();
});
