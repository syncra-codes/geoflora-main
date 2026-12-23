"use client";

import { ArrowDown, Plus } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

export function DisclosurePanel({ children, id, open }: {
  children: ReactNode;
  id: string;
  open: boolean;
}) {
  return <div className="disclosure-panel" id={id} data-open={open} inert={!open} aria-hidden={!open}>
    <div className="disclosure-clip">{children}</div>
  </div>;
}

export function Disclosure({ children, title, variant = "standard" }: {
  children: ReactNode;
  title: string;
  variant?: "standard" | "profile";
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const Icon = variant === "profile" ? ArrowDown : Plus;

  return <div className="disclosure" data-variant={variant} onKeyDown={(event) => {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      trigger.current?.focus({ preventScroll: true });
      setOpen(false);
    }
  }}>
    <button className="disclosure-trigger" type="button" ref={trigger}
      aria-controls={id} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span>{title}</span><Icon size={variant === "profile" ? 16 : 20} strokeWidth={1.5} aria-hidden="true" />
    </button>
    <DisclosurePanel id={id} open={open}>{children}</DisclosurePanel>
  </div>;
}
