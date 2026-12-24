import { caseStudies, categoryLabel, statusLabel } from "@/data/caseStudies";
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

/** Compact, public-site corpus used to ground visitor answers. */
export function buildStudioKnowledge(): string {
  const offerBlock = offers
    .map((offer) => {
      const includes = offer.includes.map((item) => `  - ${item}`).join("\n");
      return [
        `- ${offer.name} (id: ${offer.id})`,
        `  For: ${offer.forWho}`,
        includes,
        "  Pricing: not published on the site — do not invent a price or range.",
      ].join("\n");
    })
    .join("\n");

  const workBlock = caseStudies
    .map((study) => {
      const links = [
        study.liveHref ? `live: ${study.liveHref}` : null,
        study.githubHref ? `github: ${study.githubHref}` : null,
        study.npmHref ? `npm: ${study.npmHref}` : null,
      ]
        .filter(Boolean)
        .join("; ");
      return `- ${study.title} [${categoryLabel[study.category]} · ${statusLabel[study.status]}]: ${study.blurb}${links ? ` (${links})` : ""}`;
    })
    .join("\n");

  const faqBlock = studioFaqs
    .map((faq) => `Q: ${faq.question}\nA: ${faq.answer}`)
    .join("\n\n");

  const experienceBlock = experience
    .map(
      (item) =>
        `- ${item.period}: ${item.title}, ${item.org}. ${item.detail}`,
    )
    .join("\n");

  const reviewBlock = reviews
    .map(
      (review) =>
        `- ${review.author}${review.company ? ` / ${review.company}` : ""} (${review.source}): “${review.quote}”`,
    )
    .join("\n");

  return [
    `# ${brand.name} studio (${brand.domain})`,
    brand.tagline,
    `Public email: ${brand.email}`,
    `Capacity: ${capacityStatusCopy()} (${brand.openProjectSlots} open project slots — this is the published number; do not invent another).`,
    `Clutch: ${brand.clutch}`,
    `Earlier personal brand name only: ${brand.pastBrand.name}.`,
    "",
    "## How engagement works",
    "1. Browse offers and work.",
    "2. Send a project brief via the public contact form (no account required).",
    "3. Talk daily in one thread while the work is built.",
    proofLines.aboveContactForm,
    proofLines.afterCaseStudies,
    proofLines.afterHowItWorks,
    "",
    "## Offers",
    offerBlock,
    "",
    "## Services (studio story)",
    pastServices.map((s) => `- ${s.title}: ${s.body}`).join("\n"),
    `Principles: ${studioPrinciples.map((p) => p.name).join(", ")}.`,
    `Skills: ${studioSkills.map((s) => s.name).join(", ")}.`,
    "",
    "## How I build",
    buildTools.map((t) => `- ${t.name}: ${t.blurb}`).join("\n"),
    "Delivery stays human-owned: acceptance tests, exclusions, and daily conversation.",
    "",
    "## Work / case studies",
    workBlock,
    "",
    "## FAQ",
    faqBlock,
    "",
    "## Experience",
    experienceIntro,
    experienceBlock,
    "",
    "## Public reviews shown on the site",
    `Clutch average ${reviewStats.clutchAverage} from ${reviewStats.clutchCount} published quotes; Fiverr profile shows ${reviewStats.fiverrAverage} average and ${reviewStats.fiverrReviewCount} reviews (cite the live profiles rather than inventing more).`,
    reviewBlock,
    "",
    "## Contact paths",
    `- Contact form: https://${brand.domain}/contact`,
    `- Messages (signed-in clients): https://${brand.domain}/chat`,
    `- This assistant: https://${brand.domain}/ask`,
  ].join("\n");
}
