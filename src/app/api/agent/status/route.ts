import { isCalendarConfigured, isGroqConfigured } from "@/lib/agent-config";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  return NextResponse.json(
    {
      ok: true,
      groqConfigured: isGroqConfigured(),
      bookingConfigured: isCalendarConfigured(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
