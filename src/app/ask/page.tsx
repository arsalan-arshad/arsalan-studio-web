import { StudioAssistantPanel } from "@/components/StudioAssistantPanel";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Ask the studio",
  description:
    "Ask about Arsalan Arshad studio services, work, and process, or book a Google Meet meetup.",
  alternates: {
    canonical: "/ask",
  },
  openGraph: {
    url: "/ask",
    title: "Ask the studio · Arsalan Arshad",
    description:
      "Grounded answers from the public studio site, plus meetup booking.",
  },
};

export default function AskPage() {
  return (
    <div className="section-pad pt-20">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">Assistant</p>
        <h1 className="section-title mt-3">Ask the studio</h1>
        <p className="mt-4 max-w-xl text-muted">
          Questions about offers, case studies, and how work starts — answered
          from this site, without invented prices. Prefer a written brief?{" "}
          <Link
            href="/contact"
            className="text-accent underline-offset-4 hover:underline"
          >
            Use the contact form
          </Link>
          .
        </p>
        <div className="mt-8 pb-8">
          <StudioAssistantPanel variant="page" />
        </div>
      </div>
    </div>
  );
}
