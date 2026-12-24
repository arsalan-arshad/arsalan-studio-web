"use client";

import { StudioAssistantPanel } from "@/components/StudioAssistantPanel";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

function hideOnPath(pathname: string) {
  if (pathname === "/ask") return true;
  if (pathname === "/chat" || pathname.startsWith("/chat/")) return true;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  return false;
}

export function StudioAssistant() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (hideOnPath(pathname)) return null;

  return (
    <div className="studio-assistant">
      {open ? (
        <div
          className="studio-assistant-panel panel-lume"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <p
                id={titleId}
                className="font-[family-name:var(--font-display)] text-base font-semibold tracking-tight"
              >
                Studio assistant
              </p>
              <p className="text-xs text-muted">Grounded in this site · book a meetup</p>
            </div>
            <button
              type="button"
              className="btn-ghost !px-2.5 !py-1.5 text-xs"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <StudioAssistantPanel variant="widget" />
          </div>
        </div>
      ) : null}
      <button
        type="button"
        className="studio-assistant-launcher btn-primary"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "Hide assistant" : "Ask the studio"}
      </button>
    </div>
  );
}
