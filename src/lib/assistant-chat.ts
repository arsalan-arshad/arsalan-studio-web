import { AGENT_LIMITS } from "@/lib/agent-config";

export type ChatTurn = {
  role: "user" | "assistant";
  content: string;
  /** The reply is an error notice, not an answer. */
  failed?: boolean;
};

export const CHAT_UNAVAILABLE =
  "The assistant is having trouble right now. Please try again in a moment.";
export const CHAT_UNREACHABLE =
  "Could not reach the assistant. Please check your connection and try again.";

type ChatBody = {
  ok?: boolean;
  reply?: unknown;
  error?: unknown;
  slots?: unknown;
};

/**
 * Reads a chat response whether or not it is our JSON: a proxy or a crashed
 * server can answer with plain text or HTML.
 */
export function readChatResponse<Slot>(
  status: number,
  body: string,
): { ok: true; reply: string; slots: Slot[] } | { ok: false; message: string } {
  let data: ChatBody | null = null;
  try {
    data = JSON.parse(body) as ChatBody | null;
  } catch {
    data = null;
  }
  if (
    status >= 200 &&
    status < 300 &&
    typeof data?.reply === "string" &&
    data.reply.trim()
  ) {
    return {
      ok: true,
      reply: data.reply,
      slots: Array.isArray(data.slots) ? (data.slots as Slot[]) : [],
    };
  }
  if (typeof data?.error === "string" && data.error.trim()) {
    return { ok: false, message: data.error };
  }
  return {
    ok: false,
    message:
      status === 429
        ? "Too many messages just now. Please wait a minute and try again."
        : CHAT_UNAVAILABLE,
  };
}

/** Past turns to send, without failed exchanges and within the API's limits. */
export function chatHistory(
  turns: ChatTurn[],
): { role: ChatTurn["role"]; content: string }[] {
  return turns
    .filter((turn, index) => !turn.failed && !turns[index + 1]?.failed)
    .slice(-AGENT_LIMITS.maxHistoryMessages)
    .map(({ role, content }) => ({
      role,
      content: content.slice(0, AGENT_LIMITS.maxMessageChars),
    }));
}
