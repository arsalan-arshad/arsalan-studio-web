import {
  caseStudies,
  categoryLabel,
  statusLabel,
  type CaseStudy,
} from "@/data/caseStudies";
import { experience, experienceIntro } from "@/data/experience";
import { studioFaqs } from "@/data/faqs";
import { offers } from "@/data/offers";
import { proofLines } from "@/data/proofLines";
import { reviewStats, reviews } from "@/data/reviews";
import {
  buildTools,
  pastServices,
  studioPrinciples,
  studioSkills,
} from "@/data/studio";
import { brand, capacityStatusCopy } from "@/lib/brand";

const MAX_DETAIL_ITEMS = 8;
const MAX_DETAIL_CHARS = 3200;

/** FAQs that shape most answers, so they are sent with every question. */
const CORE_FAQ_IDS = new Set(["who", "how", "remote"]);

type Detail = {
  text: string;
  /** Strong matches: names and categories. */
  keywords: string;
  /** Broad questions that should pull this in without a word match. */
  intent?: RegExp;
};

function summary(study: CaseStudy): string {
  return study.blurb.split(/ — |\. /)[0]!.replace(/\.$/, "");
}

/**
 * Overview sent with every question. It must stay identical between requests:
 * Groq caches a repeated prompt prefix, and cached tokens skip the rate limit.
 */
export function buildStudioKnowledge(): string {
  const work = Object.entries(categoryLabel).map(([category, label]) => {
    const items = caseStudies
      .filter((study) => study.category === category)
      .map(
        (study) =>
          `- ${study.title} (${statusLabel[study.status]}): ${summary(study)}`,
      );
    return `${label}:\n${items.join("\n")}`;
  });

  return [
    `# ${brand.name} studio (${brand.domain})`,
    brand.tagline,
    ...studioFaqs
      .filter((faq) => CORE_FAQ_IDS.has(faq.id))
      .map((faq) => faq.answer.replace(/^Yes\. /, "")),
    capacityStatusCopy(),
    proofLines.aboveContactForm,
    proofLines.afterCaseStudies,
    proofLines.afterHowItWorks,
    `Email: ${brand.email}`,
    "Pages: [contact form](/contact), [offers](/offers), [work](/work), [job history](/job-history).",
    "",
    "## Offers (no prices are published)",
    ...offers.map((offer) => `- ${offer.name}. For ${offer.forWho}`),
    "",
    "## Work",
    ...work,
  ].join("\n");
}

function studyLinks(study: CaseStudy): string {
  return [
    `[case study](/work/${study.id})`,
    study.liveHref ? `[${study.liveLabel ?? "live"}](${study.liveHref})` : null,
    study.githubHref ? `[GitHub](${study.githubHref})` : null,
    study.npmHref ? `[npm](${study.npmHref})` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

const DETAILS: Detail[] = [
  ...offers.map((offer) => ({
    keywords: offer.name,
    text: `Offer: ${offer.name}. Includes: ${offer.includes.join("; ")}.`,
  })),
  ...caseStudies.map((study) => ({
    keywords: `${study.title} ${study.category === "other" ? "" : categoryLabel[study.category]}`,
    text: `Work: ${study.title} (${statusLabel[study.status]}). ${study.blurb} Links: ${studyLinks(study)}`,
  })),
  ...studioFaqs
    .filter((faq) => !CORE_FAQ_IDS.has(faq.id))
    .map((faq) => ({
      keywords: faq.question,
      text: `FAQ: ${faq.question} ${faq.answer}`,
    })),
  {
    keywords: "experience career resume",
    intent:
      /\b(experience|background|career|resume|cv|job|jobs|roles?|worked|employ\w*|years|history|about (you|arsalan)|who (are|is))\b/i,
    text: [
      `Experience: ${experienceIntro}`,
      ...experience.map((item) => `- ${item.period}: ${item.title}, ${item.org}`),
    ].join("\n"),
  },
  ...experience.map((item) => ({
    keywords: item.org,
    text: `Role: ${item.title}, ${item.org} (${item.period}). ${item.detail}`,
  })),
  {
    keywords: "reviews",
    intent:
      /\b(reviews?|testimonials?|ratings?|clients?|customers?|references?|trust|feedback|clutch|fiverr)\b/i,
    text: [
      `Reviews: Clutch average ${reviewStats.clutchAverage} from ${reviewStats.clutchCount} published quotes ([Clutch](${brand.clutch})). Fiverr profile shows ${reviewStats.fiverrAverage} from ${reviewStats.fiverrReviewCount} reviews ([Fiverr](${reviewStats.fiverrHref})).`,
      ...reviews
        .filter((review) => review.company)
        .map((review) => `- ${review.author}, ${review.company}: “${review.quote}”`),
    ].join("\n"),
  },
  {
    keywords: "skills tools stack services",
    intent:
      /\b(skills?|stack|tech\w*|tools?|languages?|frameworks?|services?|how do you (build|work)|process|approach|cloud|aws|gcp|azure|firebase|flutter|ios|android)\b/i,
    text: [
      `Skills: ${studioSkills.map((skill) => skill.name).join(", ")}.`,
      `Principles: ${studioPrinciples.map((principle) => principle.name).join(", ")}.`,
      ...pastServices.map((service) => `- ${service.title}: ${service.body}`),
      `Build tools: ${buildTools.map((tool) => `${tool.name} (${tool.blurb})`).join(" ")}`,
      "Delivery stays human-owned: acceptance tests, exclusions, and daily conversation.",
    ].join("\n"),
  },
];

const STOP_WORDS = new Set(
  "about also and any anything are arsalan book build built call can could did does exact for from get give had has have her him his how into its just know like made make many me more most much need new not one our out please project projects should show some studio tell than that the their them then there these they this those use used was week were what when where which who why will with work works would you your".split(
    " ",
  ),
);

function words(text: string): Set<string> {
  const found = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(
    found
      .filter((word) => (word.length > 2 || word === "ai") && !STOP_WORDS.has(word))
      .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word)),
  );
}

const INDEX = DETAILS.map((detail) => ({
  ...detail,
  strong: words(detail.keywords),
  weak: words(detail.text.replace(/\]\([^)]*\)/g, "]")),
}));

/**
 * Picks the site content that matches the question. `context` is earlier
 * conversation, so "tell me more about that one" still finds its subject.
 */
export function buildStudioDetails(question: string, context = ""): string {
  const asked = words(question);
  const earlier = words(context);

  const ranked = INDEX.map((item) => {
    let score = item.intent?.test(question) ? 6 : 0;
    for (const word of item.strong) {
      if (asked.has(word)) score += 4;
      else if (earlier.has(word)) score += 1;
    }
    for (const word of item.weak) {
      if (asked.has(word) && !item.strong.has(word)) score += 1;
    }
    return { text: item.text, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_DETAIL_ITEMS);

  const picked: string[] = [];
  let chars = 0;
  for (const { text } of ranked) {
    if (chars + text.length > MAX_DETAIL_CHARS) continue;
    picked.push(text);
    chars += text.length;
  }
  return picked.join("\n");
}
