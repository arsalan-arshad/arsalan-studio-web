import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { caseStudies } from "@/data/caseStudies";
import { offers } from "@/data/offers";
import { buildStudioDetails, buildStudioKnowledge } from "@/lib/studio-knowledge";

describe("studio knowledge", () => {
  it("always names every offer and project, and no prices", () => {
    const knowledge = buildStudioKnowledge();
    for (const offer of offers) assert.ok(knowledge.includes(offer.name));
    for (const study of caseStudies) assert.ok(knowledge.includes(study.title));
    assert.match(knowledge, /no prices are published/);
    assert.match(knowledge, /sole-builder independent studio/);
    assert.doesNotMatch(knowledge, /\$\d+/);
  });

  it("never exposes offer ids", () => {
    const text = `${buildStudioKnowledge()}\n${buildStudioDetails("offers shopify salesforce mobile support approvals audit")}`;
    assert.doesNotMatch(text, /\bid:/);
    for (const id of ["agent-safety", "mobile-web", "shopify-app", "salesforce-package"]) {
      assert.ok(!text.includes(id), id);
    }
  });

  it("stays small and identical between requests", () => {
    assert.equal(buildStudioKnowledge(), buildStudioKnowledge());
    assert.ok(buildStudioKnowledge().length < 4500);
  });

  it("adds the details that match the question", () => {
    assert.match(buildStudioDetails("Do you build Shopify apps?"), /AI Forecast Agent/);
    assert.match(buildStudioDetails("Tell me about Pathwise"), /cheapest plan per request/);
    assert.match(buildStudioDetails("Who have your clients been? Any reviews?"), /Personality Pool/);
    assert.match(buildStudioDetails("What is your background?"), /BookSport/);
    assert.match(buildStudioDetails("Do you know Flutter?"), /Skills: .*Flutter/);
    assert.equal(buildStudioDetails("hi"), "");
  });

  it("uses earlier turns for follow-up questions", () => {
    assert.equal(buildStudioDetails("tell me more about that one"), "");
    assert.match(
      buildStudioDetails("tell me more about that one", "What is Pathwise?"),
      /Pathwise/,
    );
  });

  it("caps the details", () => {
    const all = caseStudies.map((study) => study.title).join(" ");
    assert.ok(buildStudioDetails(all).length < 3300);
  });
});
