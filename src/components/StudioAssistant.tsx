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
    if (!open) {
      delete document.body.dataset.assistantOpen;
      document.documentElement.style.removeProperty("--assistant-safe-top");
      return;
    }

    document.body.dataset.assistantOpen = "true";

    function placeBelowHeadline() {
      const header = document.querySelector("header");
      const headline = document.querySelector("h1");
      const headerBottom = header?.getBoundingClientRect().bottom ?? 64;
      const headlineBottom = headline?.getBoundingClientRect().bottom ?? headerBottom;
      const safeTop = Math.ceil(Math.max(headerBottom, headlineBottom) + 12);
      document.documentElement.style.setProperty(
        "--assistant-safe-top",
        `${safeTop}px`,
      );
    }

    placeBelowHeadline();
    window.addEventListener("resize", placeBelowHeadline);
    window.addEventListener("scroll", placeBelowHeadline, { passive: true });

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", placeBelowHeadline);
      window.removeEventListener("scroll", placeBelowHeadline);
      document.removeEventListener("keydown", onKey);
      delete document.body.dataset.assistantOpen;
      document.documentElement.style.removeProperty("--assistant-safe-top");
    };
  }, [open]);

  if (hideOnPath(pathname)) return null;

  return (
    <div className="studio-assistant" data-open={open ? "true" : "false"}>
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
      {open ? null : (
        <button
          type="button"
          className="studio-assistant-launcher btn-primary"
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          Ask the studio
        </button>
      )}
    </div>
  );
}
