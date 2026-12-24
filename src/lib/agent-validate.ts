import { AGENT_LIMITS } from "@/lib/agent-config";
import { isValidTimeZone } from "@/lib/timezone";
import { z } from "zod";

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(AGENT_LIMITS.maxMessageChars),
});

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(AGENT_LIMITS.maxMessageChars),
  history: z
    .array(chatMessageSchema)
    .max(AGENT_LIMITS.maxHistoryMessages)
    .optional()
    .default([]),
  timezone: z.string().trim().min(1).max(80).optional(),
});

export const availabilityQuerySchema = z.object({
  timezone: z.string().trim().min(1).max(80).optional(),
});

export const bookRequestSchema = z.object({
  name: z.string().trim().min(1).max(AGENT_LIMITS.maxNameChars),
  email: z.string().trim().email().max(AGENT_LIMITS.maxEmailChars),
  topic: z.string().trim().min(1).max(AGENT_LIMITS.maxTopicChars),
  start: z.string().trim().min(10).max(40),
  timezone: z.string().trim().min(1).max(80),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type BookRequest = z.infer<typeof bookRequestSchema>;

export function resolveVisitorTimeZone(raw: string | undefined): string {
  const tz = raw?.trim() || "UTC";
  return isValidTimeZone(tz) ? tz : "UTC";
}

export function zodErrorMessage(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return "Invalid request";
  const path = first.path.length ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}
