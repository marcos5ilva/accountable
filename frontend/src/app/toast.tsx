import * as Toast from "@radix-ui/react-toast";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Variant = "info" | "error";
type ShowToast = (text: string, variant?: Variant) => void;

const ToastContext = createContext<ShowToast>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; text: string; variant: Variant }[]>([]);
  const show = useCallback<ShowToast>((text, variant = "info") => {
    setItems((list) => [...list.slice(-2), { id: Date.now() + Math.random(), text, variant }]);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      <Toast.Provider duration={4000} swipeDirection="right">
        {children}
        {items.map((t) => (
          <Toast.Root
            key={t.id}
            className={`toast ${t.variant === "error" ? "error" : ""}`}
            onOpenChange={(open) => !open && setItems((list) => list.filter((x) => x.id !== t.id))}
          >
            <Toast.Description>{t.text}</Toast.Description>
          </Toast.Root>
        ))}
        <Toast.Viewport className="toast-viewport" label="Notifications" />
      </Toast.Provider>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
