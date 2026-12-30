import { AGENT_LIMITS, isCalendarConfigured, isGroqConfigured } from "@/lib/agent-config";
import type { ChatRequest } from "@/lib/agent-validate";
import { resolveVisitorTimeZone } from "@/lib/agent-validate";
import { cleanReply } from "@/lib/assistant-reply";
import { brand } from "@/lib/brand";
import type { MeetupSlot } from "@/lib/calendar-availability";
import {
  GroqApiError,
  groqChatCompletion,
  type GroqCompletion,
  type GroqMessage,
  type GroqTool,
} from "@/lib/groq";
import { listMeetupAvailability } from "@/lib/meetup-booking";
import { buildStudioDetails, buildStudioKnowledge } from "@/lib/studio-knowledge";

const TOOLS: GroqTool[] = [
  {
    type: "function",
    function: {
      name: "list_available_slots",
      description:
        "List real open meetup times from Arsalan's calendar. Call this when the visitor wants to book a call or asks about availability.",
      parameters: {
        type: "object",
        properties: {
          timezone: {
            type: "string",
            description:
              "IANA timezone, e.g. America/New_York. Leave out unless the visitor named a different one.",
          },
        },
      },
    },
  },
];

const RULES = [
  `You are the visitor assistant for ${brand.name}'s studio at ${brand.domain}. Speak as the studio, in the first person.`,
  "Answer only from STUDIO OVERVIEW, DETAILS and tool results. If a fact is not there, say you do not have it and point to the [contact form](/contact).",
  "Never invent offers, prices, rates, timelines, client names, metrics or availability.",
  "No prices are published. If asked about cost, say pricing is scoped after a brief.",
  "Keep replies under 150 words: short paragraphs or a short bullet list, with **bold** only for names. No tables or headings.",
  "When there is a lot to list, give the best few matches and link to [offers](/offers) or [work](/work).",
  "Copy links only from the material you were given.",
].join("\n");

/**
 * The part that never changes comes first, so Groq can reuse its cached prefix.
 */
function systemPrompt(opts: {
  visitorTimeZone: string;
  bookingConfigured: boolean;
  details: string;
}): string {
  return [
    RULES,
    "",
    "STUDIO OVERVIEW:",
    buildStudioKnowledge(),
    "",
    "BOOKING:",
    opts.bookingConfigured
      ? `Visitors can book a Google Meet meetup. Use list_available_slots for real times and show them in ${opts.visitorTimeZone}. Never say a booking is confirmed: the visitor picks a time and submits the booking form.`
      : "Online booking is not connected and there are no tools. If asked to book or about availability, say so and point to the [contact form](/contact) to arrange a time. Do not suggest times.",
    ...(opts.details ? ["", "DETAILS for this question:", opts.details] : []),
  ].join("\n");
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Newest turns first until the budget runs out, then back in order. */
export function promptHistory(history: ChatRequest["history"]): GroqMessage[] {
  const kept: GroqMessage[] = [];
  let chars = 0;
  for (const turn of history
    .slice(-AGENT_LIMITS.promptHistoryMessages)
    .reverse()) {
    const content = clip(turn.content, AGENT_LIMITS.promptHistoryMessageChars);
    chars += content.length;
    if (chars > AGENT_LIMITS.promptHistoryChars) break;
    kept.unshift({ role: turn.role, content });
  }
  return kept;
}

export type AgentChatResult = {
  reply: string;
  slots: MeetupSlot[];
  bookingConfigured: boolean;
  groqConfigured: boolean;
};

const SLOTS_REPLY =
  "Here are the open times. Pick one below and add your name, email and topic to book it.";
const NO_SLOTS_REPLY =
  "I could not find an open time to offer right now. Please use the [contact form](/contact) and I will reply from there.";

type ToolOutcome = { slots: MeetupSlot[]; payload: unknown };

async function runTool(
  call: GroqCompletion["toolCalls"][number],
  visitorTimeZone: string,
): Promise<ToolOutcome> {
  if (call.function.name !== "list_available_slots") {
    return { slots: [], payload: { error: "Unknown tool" } };
  }
  let timeZone = visitorTimeZone;
  try {
    const args = JSON.parse(call.function.arguments || "{}") as {
      timezone?: unknown;
    } | null;
    if (typeof args?.timezone === "string" && args.timezone.trim()) {
      timeZone = resolveVisitorTimeZone(args.timezone);
    }
  } catch {
    timeZone = visitorTimeZone;
  }
  try {
    const availability = await listMeetupAvailability(timeZone);
    if (!availability.configured) {
      return { slots: [], payload: { error: availability.message } };
    }
    const slots = availability.slots.slice(0, 24);
    return {
      slots,
      payload: {
        timeZone: availability.timeZone,
        openTimes: slots.map((slot) => slot.label),
        note: "The visitor picks a time in the booking form shown below your reply. Do not offer other times.",
      },
    };
  } catch (err) {
    console.error("[agent] availability tool failed", err);
    return {
      slots: [],
      payload: {
        error: "Could not load open times just now. Suggest the contact form.",
      },
    };
  }
}

export async function runStudioAgent(
  input: ChatRequest,
): Promise<AgentChatResult> {
  const visitorTimeZone = resolveVisitorTimeZone(input.timezone);
  const bookingConfigured = isCalendarConfigured();

  if (!isGroqConfigured()) {
    return {
      reply:
        "The studio assistant is not configured in this environment. You can still use the contact form, or try booking a meetup if calendar access is connected.",
      slots: [],
      bookingConfigured,
      groqConfigured: false,
    };
  }

  const history = promptHistory(input.history ?? []);
  const messages: GroqMessage[] = [
    {
      role: "system",
      content: systemPrompt({
        visitorTimeZone,
        bookingConfigured,
        details: buildStudioDetails(
          input.message,
          history
            .slice(-2)
            .map((turn) => turn.content)
            .join(" "),
        ),
      }),
    },
    ...history,
    { role: "user", content: input.message },
  ];
  const deadline = Date.now() + AGENT_LIMITS.groqTotalMs;
  const result = (reply: string, slots: MeetupSlot[]): AgentChatResult => ({
    reply,
    slots,
    bookingConfigured,
    groqConfigured: true,
  });
  const finish = (completion: GroqCompletion) => {
    const reply = cleanReply(completion.content ?? "");
    return completion.truncated && reply ? `${reply} …` : reply;
  };

  const first = await groqChatCompletion({
    messages,
    tools: bookingConfigured ? TOOLS : undefined,
    deadline,
  });
  if (!first.toolCalls.length) return result(finish(first), []);

  messages.push({
    role: "assistant",
    content: first.content,
    tool_calls: first.toolCalls,
  });
  let slots: MeetupSlot[] = [];
  for (const call of first.toolCalls) {
    const outcome = await runTool(call, visitorTimeZone);
    if (outcome.slots.length) slots = outcome.slots;
    messages.push({
      role: "tool",
      tool_call_id: call.id,
      content: JSON.stringify(outcome.payload),
    });
  }

  const fallback = slots.length ? SLOTS_REPLY : NO_SLOTS_REPLY;
  try {
    const second = await groqChatCompletion({
      messages,
      tools: TOOLS,
      toolChoice: "none",
      deadline,
    });
    return result(finish(second) || fallback, slots);
  } catch (err) {
    // The times are already loaded, so a failed summary should not hide them.
    if (err instanceof GroqApiError) return result(fallback, slots);
    throw err;
  }
}
