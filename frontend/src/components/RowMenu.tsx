import * as Menu from "@radix-ui/react-dropdown-menu";
import { Ellipsis, Pencil, Trash2 } from "lucide-react";

export function RowMenu({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <button className="icon-btn" aria-label={`Actions for ${label}`} onClick={(e) => e.stopPropagation()}>
          <Ellipsis size={18} />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="end" sideOffset={4} onClick={(e) => e.stopPropagation()}>
          <Menu.Item className="menu-item" onSelect={onEdit}>
            <Pencil size={15} /> Edit
          </Menu.Item>
          <Menu.Item className="menu-item danger" onSelect={onDelete}>
            <Trash2 size={15} /> Delete
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
