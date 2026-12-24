import { groqApiKey, groqModel, isGroqConfigured } from "@/lib/agent-config";

export type GroqToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type GroqMessage =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string | null;
      tool_calls?: GroqToolCall[];
    }
  | { role: "tool"; tool_call_id: string; content: string };

export type GroqTool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export class GroqNotConfiguredError extends Error {
  constructor() {
    super("Groq is not configured");
    this.name = "GroqNotConfiguredError";
  }
}

export class GroqApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GroqApiError";
    this.status = status;
  }
}

export async function groqChatCompletion(opts: {
  messages: GroqMessage[];
  tools?: GroqTool[];
  temperature?: number;
}): Promise<{
  content: string | null;
  toolCalls: GroqToolCall[];
}> {
  if (!isGroqConfigured()) throw new GroqNotConfiguredError();

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${groqApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: groqModel(),
      temperature: opts.temperature ?? 0.2,
      max_tokens: 900,
      messages: opts.messages,
      tools: opts.tools,
      tool_choice: opts.tools?.length ? "auto" : undefined,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  const data = (await res.json().catch(() => null)) as
    | {
        choices?: {
          message?: {
            content?: string | null;
            tool_calls?: GroqToolCall[];
          };
        }[];
        error?: { message?: string };
      }
    | null;

  if (!res.ok) {
    throw new GroqApiError(
      data?.error?.message || "Groq request failed",
      res.status,
    );
  }

  const message = data?.choices?.[0]?.message;
  return {
    content: message?.content ?? null,
    toolCalls: message?.tool_calls ?? [],
  };
}
