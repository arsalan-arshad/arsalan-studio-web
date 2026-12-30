import {
  AGENT_LIMITS,
  groqApiKey,
  groqModel,
  isGroqConfigured,
} from "@/lib/agent-config";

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

export type GroqCompletion = {
  content: string | null;
  toolCalls: GroqToolCall[];
  truncated: boolean;
};

export type GroqFailureKind =
  | "rate_limited"
  | "too_large"
  | "tool_call"
  | "config"
  | "upstream"
  | "network"
  | "timeout"
  | "empty"
  | "bad_request";

export class GroqNotConfiguredError extends Error {
  constructor() {
    super("Groq is not configured");
    this.name = "GroqNotConfiguredError";
  }
}

export class GroqApiError extends Error {
  kind: GroqFailureKind;
  /** Groq's HTTP status, or 0 when no response arrived. */
  status: number;
  code: string | null;
  retryAfterMs: number | null;

  constructor(opts: {
    kind: GroqFailureKind;
    message: string;
    status: number;
    code?: string | null;
    retryAfterMs?: number | null;
  }) {
    super(opts.message);
    this.name = "GroqApiError";
    this.kind = opts.kind;
    this.status = opts.status;
    this.code = opts.code ?? null;
    this.retryAfterMs = opts.retryAfterMs ?? null;
  }
}

const RETRYABLE: ReadonlySet<GroqFailureKind> = new Set([
  "rate_limited",
  "tool_call",
  "upstream",
  "network",
  "timeout",
  "empty",
]);

const LOGGED_HEADERS = [
  "retry-after",
  "x-ratelimit-limit-requests",
  "x-ratelimit-limit-tokens",
  "x-ratelimit-remaining-requests",
  "x-ratelimit-remaining-tokens",
  "x-ratelimit-reset-requests",
  "x-ratelimit-reset-tokens",
  "x-request-id",
] as const;

type GroqBody = {
  choices?: {
    message?: { content?: string | null; tool_calls?: GroqToolCall[] };
    finish_reason?: string;
  }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
  };
  error?: {
    message?: unknown;
    type?: unknown;
    code?: unknown;
    failed_generation?: unknown;
  };
};

/** Parses `retry-after` as seconds or an HTTP date. */
export function parseRetryAfterMs(
  raw: string | null,
  now = Date.now(),
): number | null {
  const value = raw?.trim();
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds * 1000));
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

/**
 * Groq's 400/422 messages can quote model output, which may repeat what the
 * visitor typed, so quoted text is dropped from those before logging.
 */
export function safeGroqMessage(raw: unknown, status: number): string {
  if (typeof raw !== "string" || !raw) return "Groq request failed";
  let message = raw;
  const key = groqApiKey();
  if (key) message = message.replaceAll(key, "[key]");
  message = message
    .replace(/\bgsk_\w+/g, "[key]")
    .replace(/\borg_\w+/g, "[org]");
  if (status === 400 || status === 422) {
    message = message
      .replace(/failed_generation'?\s*[:=][\s\S]*$/i, "failed_generation […]")
      .replace(/"[^"]*"|`[^`]*`|(?<!\w)'[^']*'|\{[\s\S]*\}/g, "[…]");
  }
  return message.slice(0, 300);
}

function classify(status: number, error: GroqBody["error"]): GroqFailureKind {
  const code = typeof error?.code === "string" ? error.code : "";
  if (status === 429) return "rate_limited";
  if (status === 413) return "too_large";
  if (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    /^model_/.test(code)
  ) {
    return "config";
  }
  if (
    status === 400 &&
    (code === "tool_use_failed" || error?.failed_generation != null)
  ) {
    return "tool_call";
  }
  if (status === 408 || status === 498 || status >= 500) return "upstream";
  return "bad_request";
}

function rateLimitHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of LOGGED_HEADERS) {
    const value = headers.get(name);
    if (value) out[name] = value;
  }
  return out;
}

/** GPT-OSS counts hidden reasoning against the output cap, so keep it small. */
function modelOptions(model: string): Record<string, unknown> {
  return /^openai\/gpt-oss-\d+b$/.test(model)
    ? { reasoning_effort: "low", include_reasoning: false }
    : {};
}

type CompletionOptions = {
  messages: GroqMessage[];
  tools?: GroqTool[];
  toolChoice?: "auto" | "none";
};

async function requestOnce(
  opts: CompletionOptions & { temperature: number; timeoutMs: number },
): Promise<{ completion: GroqCompletion; log: Record<string, unknown> }> {
  const model = groqModel();
  let res: Response;
  let body: GroqBody | null;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqApiKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: opts.temperature,
        max_completion_tokens: AGENT_LIMITS.maxReplyTokens,
        ...modelOptions(model),
        messages: opts.messages,
        ...(opts.tools?.length
          ? { tools: opts.tools, tool_choice: opts.toolChoice ?? "auto" }
          : {}),
      }),
      signal: AbortSignal.timeout(opts.timeoutMs),
    });
    const text = await res.text();
    try {
      body = JSON.parse(text) as GroqBody | null;
    } catch {
      body = null;
    }
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    throw new GroqApiError({
      kind: timedOut ? "timeout" : "network",
      message: timedOut ? "Groq timed out" : "Could not reach Groq",
      status: 0,
    });
  }

  const log = { headers: rateLimitHeaders(res.headers) };

  if (!res.ok) {
    const code = body?.error?.code;
    const failure = new GroqApiError({
      kind: classify(res.status, body?.error),
      message: safeGroqMessage(body?.error?.message, res.status),
      status: res.status,
      code: typeof code === "string" ? code : null,
      retryAfterMs: parseRetryAfterMs(res.headers.get("retry-after")),
    });
    throw Object.assign(failure, { log });
  }

  const choice = body?.choices?.[0];
  const content = choice?.message?.content ?? null;
  const toolCalls = choice?.message?.tool_calls ?? [];
  const usage = {
    ...log,
    finishReason: choice?.finish_reason,
    promptTokens: body?.usage?.prompt_tokens,
    cachedTokens: body?.usage?.prompt_tokens_details?.cached_tokens,
    completionTokens: body?.usage?.completion_tokens,
  };
  if (!content?.trim() && !toolCalls.length) {
    const failure = new GroqApiError({
      kind: "empty",
      message: "Groq returned no text",
      status: res.status,
    });
    throw Object.assign(failure, { log: usage });
  }
  return {
    completion: {
      content,
      toolCalls,
      truncated: choice?.finish_reason === "length",
    },
    log: usage,
  };
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * Calls Groq, retrying short-lived failures. `deadline` bounds the whole visitor
 * request, so a caller making several calls should pass the same one to each.
 */
export async function groqChatCompletion(
  opts: CompletionOptions & {
    deadline?: number;
    sleep?: (ms: number) => Promise<void>;
  },
): Promise<GroqCompletion> {
  if (!isGroqConfigured()) throw new GroqNotConfiguredError();

  const sleep = opts.sleep ?? wait;
  const deadline = opts.deadline ?? Date.now() + AGENT_LIMITS.groqTotalMs;
  let temperature = 0.2;

  for (let attempt = 1; ; attempt += 1) {
    const startedAt = Date.now();
    try {
      const { completion, log } = await requestOnce({
        ...opts,
        temperature,
        timeoutMs: Math.max(
          1,
          Math.min(AGENT_LIMITS.groqAttemptMs, deadline - startedAt),
        ),
      });
      console.info(
        "[agent/chat] groq ok",
        JSON.stringify({
          model: groqModel(),
          attempt,
          ms: Date.now() - startedAt,
          ...log,
        }),
      );
      return completion;
    } catch (err) {
      if (!(err instanceof GroqApiError)) throw err;

      const waitMs =
        err.retryAfterMs ?? (err.kind === "tool_call" ? 0 : 400 * 2 ** attempt);
      const willRetry =
        RETRYABLE.has(err.kind) &&
        attempt < AGENT_LIMITS.groqMaxAttempts &&
        waitMs <= AGENT_LIMITS.groqMaxWaitMs &&
        Date.now() + waitMs + AGENT_LIMITS.groqMinAttemptMs <= deadline;

      console.error(
        "[agent/chat] groq failed",
        JSON.stringify({
          model: groqModel(),
          kind: err.kind,
          status: err.status,
          code: err.code,
          message: err.message,
          attempt,
          ms: Date.now() - startedAt,
          willRetry,
          waitMs: willRetry ? waitMs : undefined,
          ...(err as GroqApiError & { log?: Record<string, unknown> }).log,
        }),
      );
      if (!willRetry) throw err;
      if (err.kind === "tool_call") temperature = 0;
      await sleep(waitMs);
    }
  }
}
