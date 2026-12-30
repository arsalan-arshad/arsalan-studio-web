"use client";

import { AssistantReply } from "@/components/AssistantReply";
import {
  CHAT_UNREACHABLE,
  chatHistory,
  readChatResponse,
  type ChatTurn,
} from "@/lib/assistant-chat";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Slot = {
  start: string;
  end: string;
  label: string;
  hostLabel?: string;
};

type StatusPayload = {
  groqConfigured?: boolean;
  bookingConfigured?: boolean;
};

function visitorTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function StudioAssistantPanel({
  variant = "widget",
}: {
  variant?: "widget" | "page";
}) {
  const timezone = useMemo(() => visitorTimeZone(), []);
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content:
        "Ask about studio services, work, or process — answers stay grounded in this site. You can also book a Google Meet meetup.",
    },
  ]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedStart, setSelectedStart] = useState("");
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingNote, setBookingNote] = useState("");
  const [sending, setSending] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/agent/status")
      .then((res) => res.json())
      .then((data: StatusPayload) => setStatus(data))
      .catch(() => setStatus({ groqConfigured: false, bookingConfigured: false }));
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [turns, slots, bookingOpen]);

  async function loadSlots() {
    setError("");
    setBookingNote("");
    try {
      const res = await fetch(
        `/api/agent/availability?timezone=${encodeURIComponent(timezone)}`,
      );
      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            configured?: boolean;
            slots?: Slot[];
            message?: string;
            error?: string;
          }
        | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Could not load times");
      }
      if (!data.configured) {
        setSlots([]);
        setBookingOpen(false);
        setBookingNote(
          data.message ||
            "Meetup booking is not connected here. Please use the contact form.",
        );
        return;
      }
      setSlots(data.slots ?? []);
      setBookingOpen(true);
      if (!(data.slots ?? []).length) {
        setBookingNote("No open slots in the next booking window.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load times");
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    const message = input.trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    setInput("");
    setTurns((prev) => [...prev, { role: "user", content: message }]);
    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: chatHistory(turns),
          timezone,
        }),
      });
      const result = readChatResponse<Slot>(res.status, await res.text());
      setTurns((prev) => [
        ...prev,
        result.ok
          ? { role: "assistant", content: result.reply }
          : { role: "assistant", content: result.message, failed: true },
      ]);
      if (result.ok && result.slots.length) {
        setSlots(result.slots);
        setBookingOpen(true);
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        { role: "assistant", content: CHAT_UNREACHABLE, failed: true },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function onBook(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedStart || booking) return;
    setBooking(true);
    setError("");
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/agent/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          topic: form.get("topic"),
          start: selectedStart,
          timezone,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            label?: string;
            meetLink?: string | null;
          }
        | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Booking failed");
      }
      const meet = data.meetLink
        ? ` Meet link: ${data.meetLink}`
        : " A Google Calendar invite is on its way.";
      const confirmation = `Booked for ${data.label}.${meet}`;
      setTurns((prev) => [...prev, { role: "assistant", content: confirmation }]);
      setBookingOpen(false);
      setSlots([]);
      setSelectedStart("");
      setBookingNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setBooking(false);
    }
  }

  const panelClass =
    variant === "page"
      ? "panel-lume flex min-h-[32rem] flex-col rounded-sm"
      : "flex h-full flex-col";

  return (
    <div className={panelClass}>
      <div
        ref={scroller}
        className={`flex-1 space-y-3 overflow-y-auto px-4 py-4 ${
          variant === "page" ? "max-h-[28rem]" : ""
        }`}
      >
        {turns.map((turn, index) => (
          <div
            key={`${turn.role}-${index}`}
            className={`max-w-[92%] rounded-sm px-3 py-2 text-sm leading-relaxed ${
              turn.role === "user"
                ? "ml-auto bg-accent text-on-accent"
                : "bg-bg-elevated text-ink"
            }`}
          >
            {turn.role === "user" ? (
              turn.content
            ) : (
              <AssistantReply text={turn.content} />
            )}
            {turn.failed ? (
              <p className="mt-2">
                <Link
                  href="/contact"
                  className="!text-accent !underline underline-offset-4"
                >
                  Use the contact form instead
                </Link>
              </p>
            ) : null}
          </div>
        ))}
        {bookingNote ? (
          <p className="text-sm text-muted">
            {bookingNote}{" "}
            <Link
              href="/contact"
              className="!text-accent !underline underline-offset-4"
            >
              contact form
            </Link>
          </p>
        ) : null}
        {bookingOpen ? (
          <div className="rounded-sm border border-line bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">
              Open times · {timezone}
            </p>
            <div className="mt-2 flex max-h-36 flex-wrap gap-2 overflow-y-auto">
              {slots.map((slot) => (
                <button
                  key={slot.start}
                  type="button"
                  className="need-chip"
                  data-on={selectedStart === slot.start}
                  onClick={() => setSelectedStart(slot.start)}
                >
                  {slot.label}
                </button>
              ))}
            </div>
            {selectedStart ? (
              <form onSubmit={onBook} className="mt-3 space-y-2">
                <input
                  name="name"
                  required
                  maxLength={120}
                  className="input-field !py-2 text-sm"
                  placeholder="Your name"
                  autoComplete="name"
                />
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={200}
                  className="input-field !py-2 text-sm"
                  placeholder="Email for the invite"
                  autoComplete="email"
                />
                <textarea
                  name="topic"
                  required
                  maxLength={800}
                  className="input-field !min-h-[4.5rem] text-sm"
                  placeholder="Brief project or topic"
                />
                <button
                  type="submit"
                  className="btn-primary !px-3 !py-2 text-sm"
                  disabled={booking}
                >
                  {booking ? "Booking…" : "Confirm meetup"}
                </button>
              </form>
            ) : (
              <p className="mt-2 text-xs text-muted">Pick a time to continue.</p>
            )}
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="px-4 pb-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="border-t border-line p-3">
        <div className="mb-2 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-ghost !px-3 !py-1.5 text-xs"
            onClick={() => void loadSlots()}
          >
            Book a meetup
          </button>
          {status && !status.groqConfigured ? (
            <p className="self-center text-xs text-muted">
              Assistant replies need Groq here. You can still send a note or use{" "}
              <Link href="/contact" className="!text-accent !underline underline-offset-4">
                Contact
              </Link>
              .
            </p>
          ) : null}
        </div>
        <form onSubmit={onSend} className="flex gap-2">
          <label className="sr-only" htmlFor={`assistant-input-${variant}`}>
            Message
          </label>
          <input
            id={`assistant-input-${variant}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={2000}
            disabled={sending}
            className="input-field !py-2 text-sm"
            placeholder="Ask about the studio…"
          />
          <button
            type="submit"
            className="btn-primary !px-3 !py-2 text-sm"
            disabled={sending || !input.trim()}
          >
            {sending ? "…" : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
