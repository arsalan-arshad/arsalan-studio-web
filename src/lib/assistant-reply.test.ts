import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cleanReply,
  parseInline,
  parseReply,
  safeHref,
  type Block,
  type Inline,
} from "@/lib/assistant-reply";

function inlineText(nodes: Inline[]): string {
  return nodes
    .map((node) =>
      node.type === "text" || node.type === "code"
        ? node.value
        : inlineText(node.children),
    )
    .join("");
}

function visible(raw: string): string[] {
  return parseReply(raw).flatMap((block: Block) =>
    block.type === "list" ? block.items.map(inlineText) : [inlineText(block.children)],
  );
}

describe("cleanReply", () => {
  it("removes internal offer ids, including typographic hyphens", () => {
    assert.equal(
      cleanReply("**agent\u2011safety** \u2013 Approvals & audit trails"),
      "Approvals & audit trails",
    );
    assert.equal(cleanReply("Mobile and web products (id: mobile-web)."), "Mobile and web products.");
    assert.equal(cleanReply("Shopify apps (`shopify-app`) ship."), "Shopify apps ship.");
    assert.equal(cleanReply("Salesforce, id: salesforce-package"), "Salesforce,");
  });

  it("keeps ordinary words that look like ids", () => {
    const text = "I take mobile-web work and retainer projects ([Shopify-app](/offers)).";
    assert.equal(cleanReply(text), text);
  });
});

describe("safeHref", () => {
  it("allows web, mail and same-site links", () => {
    assert.equal(safeHref("https://proof.arsalandev.studio"), "https://proof.arsalandev.studio/");
    assert.equal(safeHref("mailto:contact@arsalandev.studio"), "mailto:contact@arsalandev.studio");
    assert.equal(safeHref("/contact"), "/contact");
    assert.equal(safeHref("https://arsalandev.studio/contact"), "/contact");
    assert.equal(safeHref("arsalandev.studio/work"), "/work");
  });

  it("rejects everything else", () => {
    for (const href of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "java\nscript:alert(1)",
      "data:text/html,<script>1</script>",
      "vbscript:x",
      "file:///etc/passwd",
      "//evil.example",
      "/\\evil.example",
      "contact",
      "",
    ]) {
      assert.equal(safeHref(href), null, href);
    }
    assert.equal(safeHref("https://arsalandev.studio//evil.example"), "/evil.example");
  });
});

describe("parseReply", () => {
  it("turns a table into a list without pipes", () => {
    const blocks = parseReply(
      "**What I offer**\n\n| Offer | For | Benefit |\n|---|:---:|---|\n| **Shopify** | Merchants | Reviewed<br>apps |\n| Mobile | Founders | CI |\n\nDone.",
    );
    assert.deepEqual(
      blocks.map((block) => block.type),
      ["paragraph", "list", "paragraph"],
    );
    assert.deepEqual(
      visible("| A | B | C |\n|---|---|---|\n| **x** | y | z |"),
      ["x — B: y; C: z"],
    );
  });

  it("leaves no Markdown markers in visible text", () => {
    const text = visible(
      [
        "## What I build",
        "I build **Shopify apps** and *Salesforce* packages with `HMAC`.",
        "",
        "* **Proof** – [live](https://proof.arsalandev.studio)",
        "* _Pathwise_",
        "",
        "1. Send a brief",
        "2. We talk",
        "",
        "---",
        "> Quoted",
        "```ts",
        "const a = 1;",
        "```",
        "Unclosed **bold",
      ].join("\n"),
    ).join("\n");
    assert.doesNotMatch(text, /[*#`|>]|\]\(|---/);
    assert.match(text, /Unclosed bold/);
  });

  it("keeps ordered lists and nested notes", () => {
    const [list] = parseReply("3. First:\n   - a\n   - b\n\n4. Second");
    assert.ok(list?.type === "list" && list.ordered);
    assert.equal(list.start, 3);
    assert.deepEqual(list.items.map(inlineText), ["First: a; b", "Second"]);
  });

  it("does not mistake plain text for formatting", () => {
    assert.deepEqual(visible("2 * 3 * 4 and snake_case_name, a < b"), [
      "2 * 3 * 4 and snake_case_name, a < b",
    ]);
  });

  it("drops unsafe link targets and HTML but keeps the words", () => {
    assert.deepEqual(parseInline("[click](javascript:alert(1)) now"), [
      { type: "text", value: "click now" },
    ]);
    assert.deepEqual(visible('<img src=x onerror="alert(1)">Hi <b>there</b>'), ["Hi there"]);
    assert.ok(!JSON.stringify(parseInline("![x](https://a.example/p.png)")).includes("href"));
  });

  it("links bare URLs without trailing punctuation", () => {
    assert.deepEqual(parseInline("See https://proof.arsalandev.studio."), [
      { type: "text", value: "See " },
      {
        type: "link",
        href: "https://proof.arsalandev.studio/",
        children: [{ type: "text", value: "proof.arsalandev.studio" }],
      },
      { type: "text", value: "." },
    ]);
  });

  it("handles hostile input quickly", () => {
    const started = Date.now();
    for (const piece of ["**a ", "[a](", "*a", "|-", "(((", "`"]) {
      parseReply(piece.repeat(1500));
    }
    assert.ok(Date.now() - started < 1500);
  });
});
