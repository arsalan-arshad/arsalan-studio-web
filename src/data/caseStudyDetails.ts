import { caseStudies, type CaseStudy, type CaseStudyStatus } from "./caseStudies";

export type CaseStudyResultBlock = {
  title: string;
  intro?: string;
  columns: string[];
  rows: string[][];
  bullets?: string[];
  link?: { label: string; href: string };
  footnote?: string;
};

export type CaseStudyDetail = CaseStudy & {
  summary: string;
  problem: string;
  solution: string;
  audience: string;
  usage: string[];
  stack: string[];
  architecture: string[];
  features: string[];
  /** Optional benchmark / results blocks (synthetic first, then real when both exist). */
  results?: CaseStudyResultBlock[];
  openSource: {
    license: string;
    note: string;
  };
  buildingNote?: string;
};

const details: Record<string, Omit<CaseStudyDetail, keyof CaseStudy>> = {
  proof: {
    summary:
      "Proof is a public traction page for early-stage founders who do not have an audience. Connect Stripe (restricted read key) and a small product-events feed; investors get one link. Numbers on the page are computed from those sources — MRR, revenue, paying customers, logo churn, signups, DAU/WAU/MAU, D30 retention — with source and last sync on each figure. Page chat can only answer from the same live data; questions the data cannot answer go to the founder, who edits and approves the reply.",
    problem:
      "Founders raising without a large audience still get asked for traction in cold emails. Spreadsheets and screenshots go stale; typed-in metrics invite skepticism. Investors want a single link they can trust, and founders need inbound questions answered without inventing numbers.",
    solution:
      "Founder creates a page, connects Stripe (encrypted restricted key) and posts signup/active events. Sync computes public metrics; optional email gate on the page. Investor chat uses an LLM tool path or a deterministic keyword router — both guarded so invented numbers are rejected and non-data questions forward to the founder inbox. Viewer analytics mark hot visitors; founder views are excluded.",
    audience:
      "Early-stage founders raising without an audience who want a shareable, source-verified traction page for cold outreach and investor diligence.",
    usage: [
      "Open https://proof.arsalandev.studio — create a page and sign in.",
      "Connect Stripe with a restricted read key (Customers, Subscriptions, Prices, Invoices); sync computes MRR, revenue, customers, and logo churn.",
      "Send product events (signup / active) via the Bearer events API; metrics include signups, DAU/WAU/MAU, and D30 retention.",
      "Share the public page link with investors; optional email gate before viewing.",
      "Answer forwarded questions from the founder inbox — chat never invents numbers.",
      "Demo sample: https://proof.arsalandev.studio/p/harbor — self-host / explore: https://github.com/arsalan-arshad/proof (MIT).",
    ],
    stack: [
      "Next.js App Router + TypeScript + Tailwind",
      "Prisma + PostgreSQL",
      "Stripe restricted keys (encrypted at rest)",
      "OpenAI-compatible chat API (optional) + deterministic tool router",
      "Resend for founder reply email (optional)",
      "Railway / Vercel-ready with hourly Stripe sync cron",
    ],
    architecture: [
      "Public traction page with source + last-sync on each metric",
      "Stripe sync + product-events feed → recomputed snapshots (not on every event)",
      "Investor chat tools: get_public_metrics, get_metric_series, forward_to_founder",
      "Number guard rejects invented figures; private metrics omitted from tools",
      "Viewer sessions, time-on-page, hot visitor scoring; founder views excluded",
    ],
    features: [
      "Source-verified MRR, revenue, paying customers, logo churn from Stripe",
      "Signups, DAU/WAU/MAU, D30 retention from product events",
      "Investor chat that answers only from live metrics or forwards to the founder",
      "Optional email gate and Resend-backed founder replies",
      "Demo Harbor company with labeled demo data",
      "MIT open source with Railway deploy path",
    ],
    openSource: {
      license: "MIT",
      note: "Public GitHub — https://github.com/arsalan-arshad/proof. Live at https://proof.arsalandev.studio. Demo page: /p/harbor (labeled demo data).",
    },
    buildingNote:
      "Live product. Stripe Connect OAuth, multi-company UI, non-USD prices, custom domains, and hosted model are not in this version — restricted keys and optional LLM key cover the MVP.",
  },
  deals: {
    summary:
      "Direct Deals gives every creator (or their agency) a public page at /@handle. Brands open that page, pick a package, and send a brief — no brand login. Gatekeeper screens every brief (deterministic checks + LLM). Creators and agencies Accept or Decline; Accept shares contacts by email. Part of a larger creator-tools roadmap; domain logic lives in framework-free modules for a later merge.",
    problem:
      "Brand-to-creator outreach is noisy: cold DMs, unmanaged inboxes, and agencies stuck mediating. Creators need a public deal surface; brands need a simple brief form; both need AI screening without removing human Accept/Decline.",
    solution:
      "Magic-link creators and agencies claim /@handle pages (pending platform admin approval). Brands submit briefs publicly. Gatekeeper advises; humans decide. Accept emails contacts; Decline sends a polite auto-email. Agencies can run a roster and shared inbox with optional final approval.",
    audience:
      "Creators and creator agencies who want inbound brand deals on a owned page, and brands who will fill a brief without making an account.",
    usage: [
      "Open https://deals.arsalandev.studio — creators/agencies sign in with a magic link and complete onboarding.",
      "Get a public page at /@handle (starts pending review until a platform admin approves).",
      "Brands open the page, pick a package, and send a brief — no brand login.",
      "Gatekeeper screens; Accept shares contacts by email; Decline auto-emails politely.",
      "Try the fictional example: https://deals.arsalandev.studio/@alexsample",
      "Self-host / explore: https://github.com/arsalan-arshad/direct-deals — MIT.",
    ],
    stack: [
      "Next.js App Router + TypeScript strict",
      "Tailwind CSS + shadcn/ui",
      "PostgreSQL on Railway · Drizzle ORM",
      "Auth.js v5 magic links (creators/agencies)",
      "Resend (console mailer when key empty)",
      "Gemini Flash → Groq failover for Gatekeeper",
      "Vitest + Playwright; pnpm; Node 22",
    ],
    architecture: [
      "Public /@handle pages; brands submit without accounts",
      "Gatekeeper screening (deterministic + LLM); humans Accept/Decline",
      "Agency roster, shared inbox, optional final approval",
      "Platform admin moderation on /admin (404 for non-admins)",
      "Domain logic in src/modules/* (framework-free) for CreatorOps merge",
      "Demo pages private: noindex, token cookie, briefs disabled",
    ],
    features: [
      "Public creator deal pages with packages and brief form",
      "Gatekeeper brief screening before human decision",
      "Creator and agency Accept/Decline with contact sharing only after Accept",
      "Agency roster and shared inbox",
      "Admin moderation for pages, users, briefs, demos",
      "MIT open source; live at deals.arsalandev.studio",
    ],
    openSource: {
      license: "MIT",
      note: "Public GitHub — https://github.com/arsalan-arshad/direct-deals. Live at https://deals.arsalandev.studio. Example (fictional): /@alexsample. Gatekeeper advises; humans decide.",
    },
    buildingNote:
      "Live on Railway. Demo pages stay private; seed only public/fictional info. Brand contacts only after Accept.",
  },
  nextpart: {
    summary:
      "NextPart is an open-source companion page for creators who post multi-part short video. After Instagram removed “Link a Reel” (28 Oct 2026) and while native Instagram Series remains a limited test (reported US / Mexico / India only), creators elsewhere still need a way to keep Part 2 findable. NextPart gives each series a public page like https://nextpart.arsalandev.studio/@handle/series-slug, a short link on np.arsalandev.studio, and a QR / Story sticker kit. Viewers watch in order on Instagram, TikTok or YouTube (outbound deep links only — no scrape, no video host), resume progress in localStorage, and can follow by email for new parts. Creators see page views, clicks per part and drop-off without storing IPs.",
    problem:
      "Multi-part Reels / TikToks / Shorts bury the next episode in a profile grid. Link-in-bio tools dump unordered links. Instagram’s Series is not available in Pakistan / MENA / Europe (and most places), and Link a Reel is gone.",
    solution:
      "Creator pastes their own allowlisted URLs into an ordered series, publishes, and shares one canonical or short URL. Best-effort oEmbed/OG for title + cover; manual title + cover upload when providers refuse (common on IG/TikTok). Progress stays on the viewer’s device. Double-opt-in email follow with unsubscribe. Owner-only analytics funnel. Moderation report queue, creator verification badge, OG cards, sitemap / llms.txt / JSON-LD for discovery.",
    audience:
      "Solo creators of multi-part short-form video (first dogfood: @pallet.the.robot, @nanadotsays). Viewers never create an account.",
    usage: [
      "Open https://nextpart.arsalandev.studio — sign in with a magic link.",
      "Claim a handle, create a series, paste Instagram / TikTok / YouTube Shorts links in order.",
      "Publish and share the canonical URL, short link (np.arsalandev.studio), or QR / Story sticker.",
      "Viewers open parts outbound to the official player; progress resumes from localStorage on that device.",
      "Optional email follow (double opt-in) when a new part is added; check drop-off analytics as the creator.",
      "Self-host / explore: https://github.com/arsalan-arshad/nextpart — AGPL-3.0-or-later.",
    ],
    stack: [
      "Next.js 16 App Router + React 19 + TypeScript strict",
      "Tailwind CSS 4 + shadcn/ui",
      "PostgreSQL + Drizzle ORM",
      "Auth.js v5 magic links + Resend",
      "Railway (web + Postgres + email outbox cron)",
      "Optional R2 (S3_*) for covers / thumbnail cache",
    ],
    architecture: [
      "Domain logic in src/modules/* (framework-free) for a later CreatorOps merge",
      "Public series at /@handle/series-slug; short host np.arsalandev.studio",
      "Outbound deep links only — no scrape, no video host",
      "Viewer progress in localStorage; no viewer accounts",
      "Owner analytics without storing raw IPs; moderation report queue + Verified badge",
    ],
    features: [
      "Ordered series across Instagram, TikTok and YouTube Shorts",
      "Short URL (np.arsalandev.studio), QR download, caption + “Next part →” Story sticker",
      "Viewer progress in localStorage only (no viewer accounts)",
      "Email follow with double opt-in and unsubscribe",
      "Creator analytics: views, unique visitors, clicks per part, drop-off funnel (no raw IP)",
      "Magic-link auth; public report form + admin moderation; Verified creator badge",
      "Share cards, sitemap, llms.txt, structured data",
    ],
    openSource: {
      license: "AGPL-3.0-or-later",
      note: "Public GitHub — https://github.com/arsalan-arshad/nextpart. Outside PRs not merged yet pending contributor terms (LICENSING.md). Live at https://nextpart.arsalandev.studio. Not affiliated with Instagram, Meta, TikTok or YouTube.",
    },
    buildingNote:
      "Live on Railway. MVP milestones M0–M5 are largely shipped; quiet dogfood with real series, Product Hunt, and Search Console remain on the launch checklist. Free and open source.",
  },
  wildwindow: {
    summary:
      "Wildlife photo forecast app: pick a species and an area, get a weekly Window score (0–100), the best days and 2-hour blocks, and a starting field card — without pinning sensitive wildlife. Web and mobile apps are under development; the waitlist is live now. Beta regions: Scotland and Sindh (Pakistan).",
    problem:
      "Planning a wildlife shoot still means stitching five apps together. ID apps tell you what you saw; photo planners help with landscapes; weather and tides live somewhere else. Nothing answers: when and how do I photograph this species near me this week, without harming it? Exact pins and shared spots draw crowds and disturbance.",
    solution:
      "WildWindow snaps location to an area cell (dropping the exact point), then scores the week from historic sightings (season and time of day), golden hour, weather and tides where licensed, plus camera settings and fieldcraft tips. The Window score is a relative index for comparing days — not a probability of seeing the animal. The No-Pin Promise: never an exact location for a wild animal; sensitive species use coarser areas, delayed records, or forecasts switched off in breeding season. Location-protection code is intended to be open source.",
    audience:
      "Wildlife photographers and nature observers who want a weekly shoot plan for a species near them — starting with beta regions Scotland (UK) and Sindh (Pakistan) — without risking exact pins.",
    usage: [
      "Join the waitlist: https://wildwindow.arsalandev.studio — under development; web + mobile apps launching after beta.",
      "When apps ship: choose a species + area (search or on-device location snapped to a cell).",
      "Read this week’s Window score, best day, best 2-hour block, and plain-language “why” (season, light, weather, tides).",
      "Take the field card — starting settings, fieldcraft, and ethics for that species and region.",
      "Self-host / explore: https://github.com/arsalan-arshad/wildwindow — pnpm monorepo (Expo mobile, Next.js web, NestJS API).",
    ],
    stack: [
      "Expo (mobile) + Next.js (web)",
      "NestJS API + worker CLI",
      "PostgreSQL 18 + PostGIS",
      "pnpm + Turborepo monorepo",
      "Shared packages: scoring, geoprivacy, db",
    ],
    architecture: [
      "Area-cell location on device — exact point never required for forecasts",
      "Window score from historic occurrence (GBIF CC0 / CC BY first), light, weather, tides",
      "No-Pin Promise + geoprivacy package for sensitive species coarsening / breeding-season off",
      "Field cards: settings, fieldcraft, ethics per species/region",
      "Planned: monthly cross-region challenges; later creator field-guides marketplace (location-safe)",
    ],
    features: [
      "Weekly Window score (0–100) with best day and 2-hour block",
      "Species + area planning without exact pins",
      "Field card: starting camera settings and ethics",
      "No-Pin Promise for sensitive wildlife",
      "Beta: Scotland and Sindh",
      "Waitlist live while web + mobile apps are built",
    ],
    openSource: {
      license: "Public repo (see GitHub for license)",
      note: "Public GitHub — https://github.com/arsalan-arshad/wildwindow. Waitlist / marketing site at https://wildwindow.arsalandev.studio. Working name — trademark/domain still under review.",
    },
    buildingNote:
      "Under development: waitlist is live now; web and mobile apps will launch after the beta. Not a live forecast product yet — the site shows the product story and signup.",
  },
  pathwise: {
    summary:
      "Open-source TypeScript query planner for RAG and agent pipelines: declare the quality (and latency) you need; Pathwise picks the cheapest execution plan per request and keeps learning from scored production runs.",
    problem:
      "Databases have had query optimizers for 50 years. AI pipelines don’t — teams hard-code one model, one topK, one reranker for every request and pay frontier prices for trivial questions. Plain model routers are crowded; whole-pipeline planning has research papers but almost no drop-in developer SDK.",
    solution:
      "Mark your knobs (model, retrieval depth, reranker, agent step budget). Calibrate on real sample queries — cheapest plans first, with dominance pruning. Adaptive calibration used about 9% of exhaustive calibration cost on the synthetic workload; on the real run it used about 37% of the runs (447 of 1,200). At request time, find similar past queries, predict quality/cost/latency, and run the cheapest plan that meets the SLA. Optional confidence-calibrated SLA guarantee (Wilson lower bound) and noisy-judge correction. Feedback rate closes the loop as models and prices change.",
    audience:
      "Senior software and AI engineers wiring RAG or agent stacks in TypeScript who need cost control without sacrificing a declared quality bar.",
    usage: [
      "Install from npm: npm i @arsalandev/pathwise",
      "Or clone the repo: git clone https://github.com/arsalan-arshad/pathwise && cd pathwise && npm install",
      "createPlanner({ space, pipeline, scorer, sla }) — set minQuality / maxLatencyMs / optional confidence.",
      "await planner.calibrate(sampleQueries) — inspect CalibrationReport / slaCertified.",
      "await planner.run(userQuery) — cheapest plan that meets the SLA; score a fraction of production for online learning.",
    ],
    stack: [
      "TypeScript (zero runtime dependencies)",
      "Node ≥ 22",
      "Hashed bag-of-words featurizer + cosine similarity",
      "MIT open source",
    ],
    architecture: [
      "enumeratePlans — cartesian product of KnobSpace",
      "Adaptive calibration — cheapest-first search, early stop, dominance pruning, monotonicity audits",
      "estimate / decide — k-NN similarity² weighting with per-plan priors; non-dominated cheapest plan ≥ threshold",
      "SLA guarantee — leave-one-out replay + Wilson lower bound; safe fallback when uncertified",
      "Noisy judge path — bias-corrected scores, majority / confirm votes",
    ],
    features: [
      "Per-request cheapest plan under a quality SLA",
      "Confidence-calibrated SLA mode (synthetic: 0/320 misses vs 45 for average-based)",
      "Adaptive calibration far cheaper than exhaustive",
      "Online learning from scored production fraction",
      "Demo workload: same 100% accuracy at ~$4.93 vs $33 always-max (synthetic; real savings vary)",
    ],
    results: [
      {
        title: "Demo results (synthetic)",
        intro:
          "Simulated support-bot workload, 1,000 queries, 90% accuracy SLA:",
        columns: ["Strategy", "Accuracy", "Cost"],
        rows: [
          ["Always max (large, topK 10, rerank)", "100.0%", "$33.00"],
          ["Typical default (large, topK 5)", "100.0%", "$26.00"],
          ["Always cheap (small, topK 2)", "52.8%", "$0.34"],
          ["Pathwise planner", "100.0%", "$4.93"],
        ],
        footnote:
          "The workload is synthetic; real savings depend on how varied your traffic is.",
      },
      {
        title: "First result on real data",
        intro:
          "HotpotQA, real Gemini calls, 12 plans, 100 calibration and 200 test questions. Costs are paid list prices; the run used the free tier. Target: F1 of at least 0.725 (95% of the best plan's F1 on the calibration questions).",
        columns: ["Strategy", "Mean F1", "$ per query", "Meets 0.725"],
        rows: [
          ["Always cheapest plan", "0.542", "$0.00025", "no"],
          ["Typical default", "0.685", "$0.00044", "no"],
          ["Pathwise, average-based", "0.707", "$0.00066", "no, 1.8 points short"],
          ["Pathwise, guaranteed", "0.789", "$0.00164", "yes"],
          ["Always best plan", "0.789", "$0.00164", "yes"],
        ],
        bullets: [
          "Average-based mode was 60% cheaper than the best plan and kept 90% of its F1, but it can miss the target.",
          "The guarantee mode refused to certify the target and fell back to the best plan, so it saved nothing. With 100 questions even the best plan cannot prove 95% of its own score.",
          "The first run exposed a bug (calibration pruned the best plans); it is fixed and both runs are published in the repo.",
          "Not shown: that routing beats the best single fixed plan. One dataset, one provider, one run.",
        ],
        link: {
          label: "Full results and limits",
          href: "https://github.com/arsalan-arshad/pathwise#first-result-on-real-data",
        },
      },
    ],
    openSource: {
      license: "MIT",
      note: "Public GitHub — github.com/arsalan-arshad/pathwise. Issues and PRs welcome; synthetic benchmarks are labeled honestly.",
    },
  },
  gatekeeper: {
    summary:
      "Open-source AI principal: a person's front door for inbound requests. Humans and agents pitch you; Gatekeeper judges against your plain-English rules, blocks spam, and only delivers double-opt-in intros — with a public ledger as its reputation.",
    problem:
      "Inbound is noisy. Founders and hiring managers get cold pitches from humans and AI agents with no shared reputation layer. Saying yes/no by hand doesn't scale; a silent auto-accept path invites spam and bad fits.",
    solution:
      "Anyone who wants to reach you sends a request to your Gatekeeper. An embedding + LLM judge scores relevance against your published gate rules, rejects spam/deal-breakers (with a public reason and suggested rewrite), and only advances accept-path requests into a double-opt-in intro. A public ledger (requests, accept rate, spam blocked, helpful ratings) is the principal's reputation — inspired by the “Principals” framing that agents are untrusted until they earn trust.",
    audience:
      "Indie SaaS founders and remote tech hiring worldwide who want an AI front door that can say no — without hiding how it behaves.",
    usage: [
      "Public handler (pitch Arsalan): https://gatekeeper.arsalandev.studio/@arsalandev — humans and agents open this profile to request an intro.",
      "Hosted: https://gatekeeper.arsalandev.studio/ — open /start, magic-link onboarding, write plain-English gate rules, publish /@handle.",
      "Or self-host: clone https://github.com/arsalan-arshad/gatekeeper — Node ≥ 20, pnpm 9; set DATABASE_URL and LLM keys.",
      "pnpm install && pnpm --filter @gatekeeper/db db:migrate && pnpm dev (API :4000, web :3000).",
      "Agents/humans POST /v1/requests (Bearer key); Accept/Decline emails complete the double opt-in; /ledger shows reputation.",
    ],
    stack: [
      "Node.js + TypeScript + Fastify (API)",
      "Next.js + Tailwind (web)",
      "Postgres + pgvector + Drizzle ORM",
      "Gemini Flash (+ embeddings) with Groq / xAI fallbacks",
      "Resend email · Auth.js magic links",
      "AGPL-3.0",
    ],
    architecture: [
      "Monorepo: apps/api, apps/web, packages/db",
      "judgeRequest — embed inbound message, cosine vs profile, LLM strict JSON, min_relevance + deal-breakers; sanitize reason_public",
      "Double opt-in — accept → delivered → receiver Accept/Decline (signed, 72h) → intro email or decline",
      "Public ledger — global + per-handle stats; trust = helpful ratings / delivered intros",
      "Agent API — OpenAPI + llms.txt, per-key hourly limits, abuse / rate-limit events",
    ],
    features: [
      "Plain-English gate rules with publishable public profile",
      "Spam / bad-fit rejection with suggested rewrite",
      "Double-opt-in intros only — no silent auto-connect",
      "Public ledger as reputation",
      "Agent-friendly API (keys, OpenAPI, llms.txt)",
      "Optional payments / stakes (feature-flagged; off by default)",
    ],
    openSource: {
      license: "AGPL-3.0",
      note: "Public GitHub — https://github.com/arsalan-arshad/gatekeeper. Hosted at https://gatekeeper.arsalandev.studio/. Contributions welcome.",
    },
  },
  "ai-forecast-agent": {
    summary:
      "Embedded Shopify app that forecasts inventory with auditable math, then lets a BYOK AI co-pilot explain those numbers — never invent them.",
    problem:
      "Many App Store “AI” inventory tools are chatbots wrapping a single LLM call. Numbers can’t be audited, and merchants pay monthly for guesses.",
    solution:
      "Dual-engine design: a pure deterministic forecasting engine (WMA, reorder point, days-of-cover, stock status) plus a grounded conversational agent whose prompt is rebuilt from a server-side forecast snapshot on every request. Free to install; merchants bring Gemini or Claude keys (BYOK), encrypted at rest.",
    audience:
      "Shopify merchants and partners who need trustworthy stockout / reorder signals and an AI that stays grounded in those signals.",
    usage: [
      "Install from the Shopify App Store (public $0 Free plan).",
      "Connect inventory & order history; configure lead times per SKU or shop-wide.",
      "Review forecast dashboard classifications (reorder_now / soon / healthy / no_recent_sales).",
      "Optionally add a BYOK AI key to ask grounded questions about the snapshot.",
    ],
    stack: [
      "Remix 2 (Vite)",
      "Shopify Polaris / Admin API",
      "Node ≥ 20",
      "Railway hosting",
      "AES-256-GCM for BYOK keys",
    ],
    architecture: [
      "forecasting.js — pure math, no network, same inputs → same outputs",
      "Server-built forecast snapshot for AI chat (never trust client-supplied numbers)",
      "Per-shop AI rate limiting and usage logging",
      "Multi-location inventory summed across locations",
    ],
    features: [
      "Weighted moving average demand & reorder-point math",
      "Days-of-cover and stock-status classification",
      "BYOK Gemini / Claude co-pilot with grounding tests",
      "Encrypted API key storage; no shared server AI key",
      "Open source MIT — PRs and discussions welcome",
    ],
    openSource: {
      license: "MIT",
      note: "Public GitHub repo. Issues, feature ideas, and pull requests are welcome.",
    },
  },
  "pipeline-aware-forecast": {
    summary:
      "Shopify forecast that folds open Salesforce wholesale pipeline into forward demand — three scenarios, read-only CRM pull.",
    problem:
      "Brands selling D2C on Shopify and wholesale via Salesforce see only retail history in inventory planning. Pipeline collisions show up after deals close.",
    solution:
      "Deterministic engine turns Opportunity line items into weighted B2B demand per SKU per week, merges with retail demand, and recomputes stockout / order-by dates. Three scenarios side by side. v1 is read-only on Salesforce; no AI invents numbers.",
    audience:
      "Hybrid retail + wholesale brands whose sales team lives in Salesforce and ops lives in Shopify.",
    usage: [
      "Connect a read-only Salesforce External Client App.",
      "Map ProductCode ↔ Shopify SKUs; review unmatched SKUs.",
      "Refresh pipeline snapshots on a schedule or manually.",
      "Compare retail-only vs weighted pipeline vs “if every deal closes.”",
    ],
    stack: [
      "React Router 7 (Vite)",
      "Polaris",
      "Prisma + PostgreSQL",
      "Salesforce REST / SOQL (read-only)",
      "AES-256-GCM credentials",
    ],
    architecture: [
      "pipeline-demand.js — opportunities → weighted weekly demand",
      "burn-down.js — stock + demand streams → stockout dates",
      "sku-matching.js — ProductCode ↔ SKU rules",
      "Scheduled + manual pipeline puller → PipelineSnapshot",
    ],
    features: [
      "Weighted pipeline demand by stage probability",
      "Three scenarios (retail / weighted / all-close)",
      "Unmatched SKU data-quality panel",
      "Read-only Salesforce by design",
      "MIT — open for PRs (early development)",
    ],
    openSource: {
      license: "MIT",
      note: "Public repo. Early development — not installable yet; contributions welcome on the engine and docs.",
    },
    buildingNote:
      "Honest status: engine, SF client, sync, and app shell are built and tested. Pending Shopify Partner review / App Store listing — not a vague “coming soon.” AI explain layer is explicitly out of v1.",
  },
  "bridge-core-recipes": {
    summary:
      "Small Shopify → Salesforce core with opinionated recipes — useful signals, dry-run first, not a mirror of the whole store.",
    problem:
      "Horizontal sync floods Salesforce; Zapier-style tools charge per task and leave rule design to the merchant.",
    solution:
      "Boring reliable core (signed webhooks, durable queue, retries, DLQ replay, Salesforce client, audit log) plus narrow recipes. Dry-run mode, kill switch, encrypted credentials. Recipe R1 exercised against a SF Developer org and Shopify development store.",
    audience:
      "Teams that want specific commerce signals in Salesforce without buying a full sync engine.",
    usage: [
      "Connect Salesforce via admin CLI or password-gated /admin.",
      "Enable a recipe in dry-run; inspect sync log.",
      "Go live only when dry-run decisions look right.",
      "Replay failed jobs; review privacy/compliance log.",
    ],
    stack: [
      "Node ≥ 22",
      "Postgres queue + retention windows",
      "Shopify webhooks (HMAC)",
      "Salesforce client",
      "Optional embedded Shopify admin",
    ],
    architecture: [
      "Webhook gateway → durable jobs → recipe executor",
      "Dry-run / live / kill-switch states per recipe",
      "Privacy webhooks: customers/data_request, redact, shop/redact, app/uninstalled",
      "Single-operator admin with CSRF + session cookie",
    ],
    features: [
      "Dry-run before any Salesforce write",
      "Dead-letter replay",
      "Encrypted stored credentials",
      "Compliance page for privacy requests",
      "MIT — open for PRs (developer preview)",
    ],
    openSource: {
      license: "MIT",
      note: "Developer preview — not App Store reviewed. PRs on recipes and core hardening welcome.",
    },
    buildingNote:
      "Pending Shopify Partner review / App Store listing. Core + recipes work in developer preview; production listing is the gate — not a vague “coming soon.” Working name may change for listing rules.",
  },
  "practitioner-protocols": {
    summary:
      "Practitioners share product “protocols” by link or QR; clients one-tap add the whole list to a Shopify cart. Zero PII by design. Shopify limited distribution — merchants install via the auth URL (replace [STORE-NAME]), not the public App Store.",
    problem:
      "Professional brands sell through practitioners, but clients forget recommendations and buy elsewhere — brands can’t attribute which practices drive sales.",
    solution:
      "A protocol is a reusable recommendation list with share tokens and a theme-native storefront page. Attribution via aggregate counters only — validator rejects patient/client PII keys. Engine, admin, and storefront modules verified with a large automated suite; live on Railway with Postgres.",
    audience:
      "DTC / professional brands (wellness, clinic-adjacent retail) that sell through practitioners on Shopify.",
    usage: [
      "Install (limited distribution): open https://practitioner.arsalandev.studio/api/auth?shop=[STORE-NAME].myshopify.com — replace [STORE-NAME] with your shop subdomain.",
      "Merchant admin: enrol / approve practitioners.",
      "Practitioner builds a protocol (search products, qty, notes).",
      "Share permanent link or QR with clients.",
      "Client opens storefront page → Add all to cart at retail prices.",
    ],
    stack: [
      "Shopify App Proxy + Liquid renderers",
      "PostgreSQL",
      "Railway hosting",
      "Cryptographic share tokens",
      "App Bridge merchant admin",
    ],
    architecture: [
      "Zero-PII validation barrier on protocol payloads",
      "Share token entropy ≥ 95 bits",
      "Cart line properties for protocol attribution",
      "orders/paid webhook path for aggregate attribution",
    ],
    features: [
      "Link / QR protocol sharing",
      "One-tap add-all cart",
      "Print-friendly handout mode",
      "Pending practitioner enrolment workflow",
      "MIT — open for PRs",
    ],
    openSource: {
      license: "MIT",
      note: "Open for PRs and discussions. Engine verified with extensive unit coverage; some milestones pending live verification.",
    },
    buildingNote:
      "Live on Railway. Shopify has the app in limited distribution — use the install guide URL (replace [STORE-NAME]) until a public App Store listing is available.",
  },
  "inventory-mcp": {
    summary:
      "Read-only MCP server that returns deterministic inventory forecasts so AI assistants explain numbers they didn’t invent.",
    problem:
      "Assistants can read inventory but guessed reorder numbers are dangerous. Official Shopify MCP covers storefront/cart — not Admin inventory forecasting.",
    solution:
      "Four MCP tools over local stdio (env BYOK) or hosted Streamable HTTP. Hosted users send Shopify credentials in headers (no shared Bearer gate). Same WMA / days-of-cover / reorder formulas as Agent Forecast.",
    audience:
      "Merchants and developers who use AI assistants (Cursor, Claude Desktop, etc.) and want auditable stock forecasts.",
    usage: [
      "Local: spawn stdio server with Shopify env creds.",
      "Hosted: point MCP client at Railway /mcp with X-Shopify-* headers.",
      "Call list_at_risk_skus, get_sku_forecast, get_reorder_suggestion, explain_forecast_inputs.",
    ],
    stack: [
      "TypeScript / Node ≥ 20",
      "MCP Streamable HTTP + stdio",
      "Shopify Admin API (client credentials or legacy token)",
      "Railway Docker deploy",
    ],
    architecture: [
      "Deterministic forecasting core (not ML)",
      "Hosted = infrastructure only; BYOK via headers",
      "v0 lead times store-wide; per-SKU config planned for v1",
      "Multi-location: sum available",
    ],
    features: [
      "list_at_risk_skus",
      "get_sku_forecast",
      "get_reorder_suggestion",
      "explain_forecast_inputs (auditable formulas)",
      "MIT — open for PRs",
    ],
    openSource: {
      license: "MIT",
      note: "Released v0.2.x. Contributions welcome on tools, docs, and evals.",
    },
  },
  "smart-record-cloner": {
    summary:
      "Salesforce deep-clone utility with smart date shifting, child tagging, active-only filters, and Agentforce/Flow invocable actions.",
    problem:
      "Native Salesforce clone is shallow or awkward for related lists, dates, and status resets — admins cobble workarounds.",
    solution:
      "LWC modal/page action + Apex DeepCloneService with savepoint atomicity. Configurable date shift, child name suffix, active-only children, status reset. Invocable for Flow and Agentforce.",
    audience:
      "Admins, consultants, and Agentforce builders who need reliable deep clones of Accounts, Opportunities, and related trees.",
    usage: [
      "Assign Smart_Record_Cloner_User permission set.",
      "Add Lightning Web Component quick action on target objects.",
      "Configure superpowers panel; select related lists; clone.",
      "Or call Smart Deep Clone Record from Flow / Agentforce.",
    ],
    stack: ["LWC", "Apex (with sharing)", "Jest + Apex tests", "2GP unlocked package"],
    architecture: [
      "DeepCloneService — describe + clone engine",
      "DeepCloneController — AuraEnabled for LWC",
      "DeepCloneInvocable — Flow / Agentforce",
      "Savepoint rollback on any child failure",
    ],
    features: [
      "Smart date shifting & status reset",
      "Child name tagging & active-only filter",
      "Celebration summary UI",
      "Interactive HTML demo on this site",
      "MIT — open for PRs; AppExchange in review",
    ],
    openSource: {
      license: "MIT",
      note: "GitHub PRs welcome. Packaged 2GP with install URL for orgs.",
    },
  },
  "clean-flow-toast": {
    summary:
      "Drop-in Flow UI notifications — rich toasts, Web Audio cues, confetti, sticky bars, and Platform Event listeners.",
    problem:
      "Standard Flows can’t fire rich native toasts without heavy Aura hacks or custom code.",
    solution:
      "Zero-friction LWC for Flow screens plus headless Platform Event path for notifications after screenless automations.",
    audience:
      "Salesforce admins and developers shipping Flow experiences that need clear user feedback.",
    usage: [
      "Install 2GP package.",
      "Place component on a Flow screen or subscribe via Platform Events.",
      "Configure toast copy, sound, confetti, sticky actions.",
    ],
    stack: ["LWC", "Apex", "Web Audio", "Canvas confetti", "Platform Events", "2GP"],
    architecture: [
      "Screen component for interactive Flows",
      "Event listener path for headless completion signals",
      "SLDS-aligned UI with optional celebration effects",
    ],
    features: [
      "Web Audio synthesizer cues",
      "Confetti particles",
      "Sticky actionable toast bar",
      "Interactive demo on this site",
      "MIT — open for PRs",
    ],
    openSource: {
      license: "MIT",
      note: "Contributions and AppExchange feedback welcome.",
    },
  },
  "universal-quick-file": {
    summary:
      "Record-page file gallery with lightbox, bulk ZIP download, drag-and-drop upload, and Agentforce summarizer readiness.",
    problem:
      "Working with files on Salesforce record pages is clunky — previews, bulk download, and upload UX are fragmented.",
    solution:
      "LWC gallery with thumbnails, keyboard lightbox, native bulk ZIP, and drag-and-drop uploader on the record page.",
    audience: "Teams that live on record pages and move documents constantly (sales, service, ops).",
    usage: [
      "Install package; place LWC on Lightning record pages.",
      "Browse thumbnails; open lightbox; bulk ZIP download.",
      "Drag-and-drop upload to the record.",
    ],
    stack: ["LWC", "Apex", "ContentDocument APIs", "2GP", "Jest"],
    architecture: [
      "Record-page targeted LWC",
      "Server Apex for bulk ZIP assembly",
      "Optional Agentforce summarizer hook",
    ],
    features: [
      "High-res thumbnail grid",
      "Fullscreen lightbox with keyboard nav",
      "1-click bulk ZIP",
      "Drag-and-drop uploader",
      "MIT — open for PRs",
    ],
    openSource: {
      license: "MIT",
      note: "Open source 2GP — PRs and issues welcome.",
    },
  },
  "shopify-sf-connector": {
    summary:
      "Shopify ↔ Salesforce connector focused on useful commerce signals — HMAC webhooks, DLQ retries, mapping UI, no per-task fees.",
    problem:
      "Merchants pay per sync task or drown CRM users in full-catalog mirrors.",
    solution:
      "Real-time Customer/Order/Lead-style ingestion via verified webhooks, dead-letter queue retries, and custom metadata mapping LWC in Setup.",
    audience:
      "B2B/hybrid merchants and Salesforce teams that need Shopify signals without a bloated sync tax.",
    usage: [
      "Install 2GP; configure mapping metadata.",
      "Register Shopify webhooks with HMAC verification.",
      "Monitor DLQ and replay failed jobs.",
    ],
    stack: ["Apex", "LWC Setup mapping UI", "HMAC webhooks", "DLQ retry engine", "2GP"],
    architecture: [
      "Webhook → verify → enqueue → map → Salesforce write",
      "Dead-letter queue with replay",
      "Custom metadata driven field maps",
    ],
    features: [
      "Zero per-task transaction fees by design",
      "HMAC-verified webhooks",
      "DLQ retry engine",
      "Interactive demo",
      "MIT — open for PRs",
    ],
    openSource: {
      license: "MIT",
      note: "Public GitHub. Prefer recipes over kitchen-sink sync — PRs that keep scope honest are welcome.",
    },
  },
  "shopify-ai-forecast-bridge": {
    summary:
      "Bring deterministic inventory intelligence into Salesforce — WMA stockouts plus BYOK conversational agent and opportunity stock checks.",
    problem:
      "Wholesale deals in Salesforce ignore storefront stockout risk computed on Shopify.",
    solution:
      "In-Salesforce forecast views from Shopify-derived math, BYOK AI that explains snapshots, and opportunity validation to protect deals against stockouts.",
    audience:
      "Salesforce sales/ops teams selling wholesale against Shopify inventory reality.",
    usage: [
      "Install package; connect Shopify-derived forecast inputs.",
      "Review executive dashboard & forecast LWC.",
      "Optional BYOK chat for explanations.",
      "Enable opportunity stock validation where appropriate.",
    ],
    stack: ["Apex", "LWC", "BYOK Gemini/Claude", "2GP", "WMA math"],
    architecture: [
      "Deterministic WMA stockout calculations in Salesforce",
      "Conversational agent grounded on server-side snapshot",
      "Opportunity stock validation guardrails",
    ],
    features: [
      "Executive dashboard",
      "Forecast intelligence LWC",
      "Conversational AI chat (BYOK)",
      "Deal protection validator",
      "MIT — open for PRs",
    ],
    openSource: {
      license: "MIT",
      note: "Open source package — contribute improvements and tests via GitHub.",
    },
  },
  "urdu-business-nlu": {
    summary:
      "MIT TypeScript library turning informal Urdu / Roman-Urdu business messages into validated structured records.",
    problem:
      "Orders and payments arrive as messy chat text; wrong quantities/amounts are costly. Few open, tested parsers exist for Urdu business messages.",
    solution:
      "Rules-only propose/extract + deterministic validator and router. Prefer confirm over a wrong number. Optional LLM is BYOK and deferred. Published on npm with a public eval set.",
    audience:
      "Builders of WhatsApp/ERP/shopkeeper tools who need offline, auditable NLU — not a hosted SaaS.",
    usage: [
      "npm i urdu-business-nlu",
      "Call propose/extract → validateRecord → route (auto / confirm / reject).",
      "Extend gold eval examples; run CI tests.",
    ],
    stack: ["TypeScript", "Node ≥ 18", "Vitest / CI", "npm package", "CC-BY-4.0 eval set"],
    architecture: [
      "Normalisers → propose/extract → validateRecord → route",
      "Ungrounded qty/amount → reject; ambiguity → confirm",
      "No network required on rules-only path",
    ],
    features: [
      "Urdu + Roman-Urdu + mixed English",
      "Deterministic validator",
      "Public gold eval set",
      "Silent-error focus",
      "Open for PRs / gold contributions",
    ],
    openSource: {
      license: "MIT (library) · CC-BY-4.0 (eval gold)",
      note: "npm + GitHub. Add gold examples and review PRs welcome — see CONTRIBUTING.",
    },
  },
  "sme-automation": {
    summary:
      "Fixed-scope automation services studio: WhatsApp order capture, inventory alerts, Shopify→Salesforce signals — with open-source recipes.",
    problem:
      "SMEs want finished automation, not another tool — data retyped between chat, sheets, Shopify, and Salesforce.",
    solution:
      "Narrow offers with written exclusions, built in the client’s accounts, approval steps before writes, reusable MIT recipes with client details removed.",
    audience:
      "Distributors, retailers, and hybrid merchants in Pakistan/Gulf and Shopify/Salesforce ecosystems.",
    usage: [
      "Discovery call with fixed checklist.",
      "One-page scope + acceptance tests + fixed price.",
      "Build → demo → handoff → short support window.",
    ],
    stack: ["Depends on offer — Shopify, Salesforce, Sheets/ERP, NLU library"],
    architecture: [
      "Services-led delivery, not a locked SaaS",
      "Human confirmation for uncertain parses",
      "Audit log / approval before money or order writes",
    ],
    features: [
      "Candidate offers O1–O4 documented as hypotheses",
      "Open-source recipe intent",
      "Honest exclusions",
    ],
    openSource: {
      license: "MIT for recipes/templates (client work under agreement)",
      note: "Being scoped — validate with conversations first. Contributions to recipes welcome when published.",
    },
    buildingNote: "No clients or published recipes yet — public listing entry is intentional and honest.",
  },
  "eu-ai-act-checker": {
    summary:
      "Open scanner for public-site AI Act transparency basics (chat widget disclosure, AI-content marking) plus optional paid audit report.",
    problem:
      "Site owners may need a technical check for AI Act transparency patterns — without pretending to be legal advice.",
    solution:
      "Public GitHub scanner (`ai-act-check`) for transparency basics; paid audit report path when demand is clear. Technical check, not legal advice.",
    audience: "Site operators and agencies needing a technical transparency checklist.",
    usage: [
      "Clone github.com/arsalan-arshad/ai-act-check and run against a public URL.",
      "Treat results as engineering signals — not legal compliance advice.",
    ],
    stack: ["TypeScript", "Node"],
    architecture: ["Open scanner first; paid report layer only if operators pull."],
    features: ["Technical check framing", "Not legal advice", "Public GitHub"],
    openSource: {
      license: "MIT (repo)",
      note: "Public GitHub — github.com/arsalan-arshad/ai-act-check. Issues and PRs welcome.",
    },
    buildingNote: "Repo is public; public listing / paid report still coming soon.",
  },
  "freight-exceptions": {
    summary:
      "Deterministic shipment-exception rules for small freight brokers/3PLs; AI extracts and drafts, humans approve.",
    problem:
      "Exception handling is manual and error-prone for small brokers.",
    solution:
      "Rules first; AI only extracts/drafts; humans approve. Public repo scaffolds the approach.",
    audience: "Small freight brokers and 3PLs.",
    usage: [
      "Follow github.com/arsalan-arshad/freight-exceptions for the rules-first design.",
      "Not a live production product yet — broker conversations still the gate.",
    ],
    stack: ["TypeScript"],
    architecture: ["Deterministic rules + human approval loop."],
    features: ["Honest “coming soon” product status", "Public GitHub"],
    openSource: {
      license: "MIT (repo)",
      note: "Public GitHub — github.com/arsalan-arshad/freight-exceptions. Design feedback welcome.",
    },
    buildingNote: "Repo is public; production broker product still gated on conversations.",
  },
  "influencer-hub": {
    summary:
      "Stockroom Studio hub for AI influencer characters — studio intro, app cards, email signup, privacy page. Labeled as AI characters, not human creators.",
    problem:
      "AI character channels need a simple landing that attributes signups and deep-links to real products without overclaiming.",
    solution:
      "Zero-dependency Node hub: character query tags, signup list on a Railway volume, click counters through /go/<app>, privacy page. No third-party scripts.",
    audience:
      "Visitors from Nana Says / Pallet the Robot Instagram bios; merchants curious about Stockroom Studio.",
    usage: [
      "Open hub with ?c=nana or ?c=pallet.",
      "Browse app cards; optional email signup.",
      "Clicks redirect to Shopify listing or Salesforce GitHub with UTM/campaign tags.",
    ],
    stack: ["Node 18+", "Railway + volume at /data", "Plain HTML/JS public page"],
    architecture: [
      "Campaign tag carried into signup + click stats",
      "Admin CSV/stats behind ADMIN_TOKEN",
      "No IPs, cookies, or third-party scripts",
    ],
    features: [
      "Character-aware signup",
      "App click attribution",
      "Privacy page",
      "Honest “AI character” labeling",
    ],
    openSource: {
      license: "Studio project — ask if you want to contribute patterns",
      note: "Hub is a thin marketing/ops surface; product repos linked from cards remain MIT open source.",
    },
  },
  "proposal-guard": {
    summary:
      "Deterministic, offline scope-creep checker for proposals and SOWs. Quotes the risky sentence, names the rule, suggests a fill-in-the-blanks fix. Not legal advice.",
    problem:
      "Freelancer proposals quietly invite extra work with wording like “etc.”, “unlimited revisions”, approvals with no deadline, or cloud bills with no stated payer.",
    solution:
      "Fixed TypeScript pattern rules (no model in the loop) scan pasted text, quote matching sentences, name the rule (SCOPE-01, TIME-03, HOST-02, REVISE-04), and offer clauses with blanks such as `[N]` business days. Offline, stores nothing, never edits the document.",
    audience:
      "Freelancers and small studios who want a fast wording check before sending a proposal or SOW.",
    usage: [
      "Open https://proposal-guard.arsalandev.studio and paste a draft proposal or SOW.",
      "Or install from npm: `npm i proposal-guard` — CLI (`scan`), library (`scan(text)`), or local MCP tools.",
      "Review High/Medium findings with quoted sentences and fill-in-the-blanks suggestions.",
    ],
    stack: [
      "TypeScript (strict, ESM)",
      "Node ≥ 20",
      "Vitest",
      "Optional MCP server (`@modelcontextprotocol/server`)",
      "npm package + hosted demo",
    ],
    architecture: [
      "Sentence segmenter with offsets (masks code/URLs/emails/filenames)",
      "Four fixed rules — no network calls in the scan core",
      "CLI + library + local MCP entry points",
      "Published evaluation corpus with known misses",
    ],
    features: [
      "Rule-based findings (not a risk score)",
      "Quoted sentence + why + blanked suggestion",
      "CLI, library, and MCP surfaces",
      "Honest “not legal advice” framing",
    ],
    openSource: {
      license: "MIT",
      note: "npm + GitHub — github.com/arsalan-arshad/proposal-guard. Issues and PRs welcome; evaluation report documents false positives and misses.",
    },
  },
};

export function getCaseStudyDetail(id: string): CaseStudyDetail | undefined {
  const base = caseStudies.find((c) => c.id === id);
  const extra = details[id];
  if (!base || !extra) return undefined;
  return { ...base, ...extra };
}

export function allCaseStudyIds(): string[] {
  return caseStudies.map((c) => c.id);
}

export function statusLabelLong(status: CaseStudyStatus): string {
  switch (status) {
    case "live":
      return "Live in production";
    case "released":
      return "Released (packaged / hosted)";
    case "completed":
      return "Completed library / product";
    case "pending-shopify":
      return "Pending Shopify review / App Store listing";
    case "waitlist":
      return "Under development · waitlist open";
    case "coming-soon":
      return "Coming soon / launching";
  }
}
