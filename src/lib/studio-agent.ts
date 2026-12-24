import { isCalendarConfigured, isGroqConfigured } from "@/lib/agent-config";
import type { ChatRequest } from "@/lib/agent-validate";
import { resolveVisitorTimeZone } from "@/lib/agent-validate";
import type { MeetupSlot } from "@/lib/calendar-availability";
import {
  groqChatCompletion,
  type GroqMessage,
  type GroqTool,
} from "@/lib/groq";
import { listMeetupAvailability } from "@/lib/meetup-booking";
import { buildStudioKnowledge } from "@/lib/studio-knowledge";
import { brand } from "@/lib/brand";

const TOOLS: GroqTool[] = [
  {
    type: "function",
    function: {
      name: "list_available_slots",
      description:
        "List real meetup slots from Arsalan's Google Calendar within published working hours. Call this when the visitor wants to book a call or asks about availability.",
      parameters: {
        type: "object",
        properties: {
          timezone: {
            type: "string",
            description:
              "IANA timezone of the visitor, e.g. America/New_York. Use the visitor timezone from the conversation when known.",
          },
        },
      },
    },
  },
];

function systemPrompt(visitorTimeZone: string): string {
  const knowledge = buildStudioKnowledge();
  return [
    `You are the visitor assistant for ${brand.name}'s studio at ${brand.domain}.`,
    "Answer only from the STUDIO KNOWLEDGE below and from tool results.",
    "If a fact is not in that material, say you do not have it and point the visitor to the contact form at /contact.",
    "Never invent offers, prices, rates, timelines, client names, metrics, or availability.",
    "The site does not publish project prices. If asked about cost, say pricing is scoped after a brief.",
    "Keep replies concise, warm, and specific. Prefer short paragraphs or tight bullets.",
    "You may help visitors book a Google Meet meetup. Use list_available_slots for real times.",
    "Do not claim a booking is confirmed — the visitor must pick a slot and submit name, email, and topic in the booking form.",
    `Visitor timezone for this session: ${visitorTimeZone}. Present times in that zone when discussing slots.`,
    isCalendarConfigured()
      ? "Calendar booking is connected."
      : "Calendar booking is not connected in this environment. If asked to book, say so and point to /contact.",
    "",
    "STUDIO KNOWLEDGE:",
    knowledge,
  ].join("\n");
}

export type AgentChatResult = {
  reply: string;
  slots: MeetupSlot[];
  bookingConfigured: boolean;
  groqConfigured: boolean;
};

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

  const history = (input.history ?? []).slice(-16);
  const messages: GroqMessage[] = [
    { role: "system", content: systemPrompt(visitorTimeZone) },
    ...history.map((item) =>
      item.role === "assistant"
        ? { role: "assistant" as const, content: item.content }
        : { role: "user" as const, content: item.content },
    ),
    { role: "user", content: input.message },
  ];

  let slots: MeetupSlot[] = [];

  for (let round = 0; round < 4; round += 1) {
    const completion = await groqChatCompletion({
      messages,
      tools: TOOLS,
    });

    if (!completion.toolCalls.length) {
      const reply =
        completion.content?.trim() ||
        "I could not produce an answer just now. Please try again or use the contact form.";
      return {
        reply,
        slots,
        bookingConfigured,
        groqConfigured: true,
      };
    }

    messages.push({
      role: "assistant",
      content: completion.content,
      tool_calls: completion.toolCalls,
    });

    for (const call of completion.toolCalls) {
      let payload: unknown;
      if (call.function.name === "list_available_slots") {
        let requestedTz = visitorTimeZone;
        try {
          const args = JSON.parse(call.function.arguments || "{}") as {
            timezone?: string;
          };
          if (args.timezone) requestedTz = resolveVisitorTimeZone(args.timezone);
        } catch {
          requestedTz = visitorTimeZone;
        }
        try {
          const availability = await listMeetupAvailability(requestedTz);
          slots = availability.slots.slice(0, 24);
          payload = availability.configured
            ? {
                configured: true,
                visitorTimeZone: availability.timeZone,
                hostTimeZone: availability.hostTimeZone,
                slots: slots.map((slot) => ({
                  start: slot.start,
                  label: slot.label,
                })),
                note: "Ask the visitor to pick one of these slots in the booking form. Do not invent other times.",
              }
            : {
                configured: false,
                message: availability.message,
              };
        } catch (err) {
          console.error("[agent] availability tool failed", err);
          payload = {
            configured: false,
            message:
              "Could not load calendar availability just now. Suggest the contact form.",
          };
        }
      } else {
        payload = { error: `Unknown tool ${call.function.name}` };
      }

      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(payload),
      });
    }
  }

  return {
    reply:
      "I gathered what I could. If you want to book, pick a listed slot below or send a brief on the contact page.",
    slots,
    bookingConfigured,
    groqConfigured: true,
  };
}
