import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildStudioKnowledge } from "@/lib/studio-knowledge";

describe("studio knowledge", () => {
  it("includes published offers and forbids invented prices", () => {
    const knowledge = buildStudioKnowledge();
    assert.match(knowledge, /Shopify apps that make it to the App Store/);
    assert.match(knowledge, /do not invent a price/);
    assert.match(knowledge, /Who builds the work/);
    assert.doesNotMatch(knowledge, /\$\d+\/hr/);
  });
});
