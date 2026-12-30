# Arsalan Studio — Web

Personal **brand marketplace** for [Arsalan Arshad](https://github.com/arsalan-arshad): clients inquire and chat; he is the sole worker. Conversion-led offers, case studies, and daily collaboration.

| | |
|---|---|
| **Brand** | Arsalan Arshad |
| **Domain** | [`arsalandev.studio`](https://arsalandev.studio) (custom DNS later; launch on Railway-generated URL first) |
| **Companion app** | [`arsalan-studio-mobile`](https://github.com/arsalan-arshad/arsalan-studio-mobile) (`studio.arsalan.app`) |
| **License** | [MIT](./LICENSE) |

Open source PRs are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript + Tailwind v4 |
| API | Route Handlers under `src/app/api/*` |
| DB | PostgreSQL + Prisma 6 |
| Auth | Auth.js (NextAuth v5) credentials + optional Google OAuth; JWT cookie (web); mobile Bearer access JWTs + rotatable refresh tokens |
| Email | Resend (`RESEND_API_KEY`) from `noreply@arsalandev.studio` — verification, password reset, inquiry notify |
| Analytics | Free **GA4** via `NEXT_PUBLIC_GA_MEASUREMENT_ID` (script omitted when unset) |
| Host | Railway (`railway.toml`) |

### Schema (Prisma)

- **User** — `CLIENT` \| `ADMIN` \| `SUB_ADMIN`, optional bcrypt `passwordHash` (null for Google-only), optional `emailVerified`
- **Account** — Auth.js OAuth link rows (Google `provider` + `providerAccountId`)
- **EmailVerificationToken** — signup verify links (24h; soft-consumed via `usedAt` for idempotent retries)
- **PasswordResetToken** — forgot-password / invite set-password links
- **AuthBootstrapToken** — one-time web sign-in after verify (no password in the link)
- **RefreshToken** — opaque mobile/API refresh tokens (sha256 at rest, 30d, rotatable)
- **Inquiry** — public contact submissions
- **MeetupBooking** — visitor Google Meet bookings from the studio assistant
- **Thread** / **Message** — client chat (+ optional attachments); bodies encrypted at rest when `CHAT_ENCRYPTION_SECRET` is set

### Role matrix

| Capability | CLIENT | SUB_ADMIN (Support) | ADMIN |
|---|---|---|---|
| Own client chat threads / messages | ✅ | ❌ | ✅ (all clients) |
| Decrypt chat message bodies (API) | ✅ (own) | ❌ | ✅ |
| Contact inquiries inbox (`/admin`) | ❌ | ✅ | ✅ |
| Invite users | ❌ | CLIENT + SUB_ADMIN | CLIENT + SUB_ADMIN + ADMIN |
| Delete users | ❌ | ❌ | ✅ |
| Change own password (`/admin/settings`) | ❌ | ✅ | ✅ |
| `/admin` desk | ❌ | Inquiries home | Threads + inquiries |

### Messages architecture (why one table)

Chat is **multi-tenant by thread**, not by physical table:

- **Thread** is the isolation boundary (`clientId`). Clients only load `where: { clientId: user.id }`; **ADMIN** sees all threads; **SUB_ADMIN** is denied all `/api/threads*` and `/api/uploads`.
- **Message** rows always carry `threadId` (+ `senderId`). Every message API loads the thread first and **rejects** if the caller is not the thread’s client (or ADMIN).
- Indexes: `(threadId, createdAt)`, `(threadId, id)`, `(senderId)`, and Thread `(clientId, updatedAt)`.

**Do not** create one message table per user — that breaks Prisma models, analytics, admin inbox, migrations, and foreign keys. Schema-per-tenant is for huge SaaS; for this marketplace, a single `Message` table scoped by thread membership is the correct design. Per-user “separation” is a **query/authorization** concern, already enforced in `/api/threads*`.

### Chat encryption (at rest — honesty)

This is **encrypted at rest for authorized participants**, not true zero-knowledge E2E:

- On write, message `body` (and optionally `attachmentName`) are sealed with **AES-256-GCM** using a key derived from `CHAT_ENCRYPTION_SECRET`, a random 12-byte IV per field (`bodyNonce` / `attachmentNameNonce`), and `bodyVersion` / `attachmentNameVersion` = `1`.
- Ciphertext lives in Postgres. A DB dump without the secret does not yield plaintext.
- On read, only **authorized** thread APIs decrypt (thread client or **ADMIN**). **SUB_ADMIN never decrypts or lists client chat.**
- The **server can read** messages whenever it holds `CHAT_ENCRYPTION_SECRET` — required so ADMIN can support clients in `/chat`. True client-only E2E would block that.
- Attachments remain **private R2 objects** with short-lived signed URLs; filenames may be encrypted the same way as bodies.
- Legacy plaintext rows (`bodyVersion = 0`) are **lazy-migrated** on thread GET when the secret is set. Batch migrate anytime with `npm run db:encrypt-messages`.
- Without `CHAT_ENCRYPTION_SECRET`, new messages stay plaintext (`bodyVersion = 0`) for local convenience — **set it on Railway before production chat**.

### Auth model (web vs Bearer)

| Surface | Mechanism | Lifetime |
|---|---|---|
| **Web (browser)** | Auth.js JWT **session cookie** (credentials and/or Google) | Unchanged Auth.js defaults (~30d) |
| **Mobile / API** | Bearer **access** JWT (`Authorization: Bearer …`) | **1 hour** (`expiresIn: 3600`) |
| **Mobile / API** | Opaque **refresh** token (POST body only; never in URLs) | **30 days**; stored hashed; **rotated** on each `/api/auth/refresh` |

Bearer endpoints:

- `POST /api/auth/token` — login → `{ accessToken, refreshToken, expiresIn }` (also `token` alias = access)
- `POST /api/auth/register` — same token shape
- `POST /api/auth/google` — `{ idToken }` (Google ID token) → same Bearer token shape (mobile / Expo)
- `POST /api/auth/refresh` — `{ refreshToken }` → new access + refresh; old refresh revoked
- `POST /api/auth/logout` — `{ refreshToken }` or `{ all: true }` with session/Bearer
- `POST /api/auth/forgot-password` — email reset link (no enumeration)
- `POST /api/auth/reset-password` — `{ token, password }` with strong-password rules

Access verification stays in `auth-helpers` via `verifyMobileToken` (expired access → 401). Refresh tokens are not JWTs; an access JWT submitted as `refreshToken` is rejected.

**Passwords** (signup, reset, any future change-password): min **10** chars, upper + lower + number + special — shared Zod helper in `src/lib/password.ts`. Rules are shown in the UI.

**Google (web):** set `AUTH_GOOGLE_ID` + `AUTH_GOOGLE_SECRET`. Same Google email links to an existing User (`allowDangerousEmailAccountLinking`) **only when Google’s profile `email_verified` is `true`**. Unverified Google emails are rejected (redirect to `/login?error=GoogleEmailNotVerified`) — we do not create or sign in that user as verified. When verified, we set `User.emailVerified` and allow access.

**Google (mobile / Expo):** the app obtains a Google **ID token** via `expo-auth-session` (`useIdTokenAuthRequest`), then `POST /api/auth/google` with `{ idToken }` for the same Bearer access/refresh bundle as password login. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (and optional iOS/Android client IDs) in the mobile app; server audience must include that client ID via `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_CLIENT_IDS`.

---

## Local setup

### 1. Postgres

```bash
docker compose up -d
# DATABASE_URL=postgresql://portfolio:portfolio@localhost:5432/portfolio?schema=public
```

### 2. App

```bash
cp .env.example .env
# set AUTH_SECRET and CHAT_ENCRYPTION_SECRET: openssl rand -base64 32
npm install
npx prisma migrate deploy
npm run db:seed          # ADMIN from ADMIN_EMAIL / ADMIN_PASSWORD
# optional: npm run db:encrypt-messages  # seal legacy plaintext after setting CHAT_ENCRYPTION_SECRET
npm run dev              # http://localhost:3000
```


Checks:

```bash
npm run lint
npm run typecheck
npm run build
```

---

## Environment

See [`.env.example`](./.env.example). Never commit `.env`.

| Var | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection |
| `AUTH_SECRET` | Auth.js + mobile access-JWT HMAC (refresh tokens are opaque DB rows, not signed with this) |
| `AUTH_URL` | Public site origin (must match production URL for OAuth + email links) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional Google OAuth (web) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seed admin (`npm run db:seed`) |
| `RESEND_API_KEY` | Send verification, password reset, contact notify |
| `EMAIL_FROM` | From address (default `noreply@arsalandev.studio`) |
| `CONTACT_TO_EMAIL` / `CONTACT_NOTIFY_TO` | Inquiry notify recipient |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional GA4 Measurement ID (`G-…`). **Omit / leave empty** until you create a real ID — do not invent one; gtag is not loaded when unset |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET_NAME` | Cloudflare R2 private attachments |
| `CHAT_ENCRYPTION_SECRET` | AES-256-GCM key material for message bodies at rest (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_SITE_URL` | Public URL for links in emails |
| `GROQ_API_KEY` | Server-side Groq key for the visitor assistant (never expose to the browser) |
| `GROQ_MODEL` | Optional Groq model id (default `openai/gpt-oss-120b`) |
| `GOOGLE_CALENDAR_CLIENT_ID` / `GOOGLE_CALENDAR_CLIENT_SECRET` | OAuth client for Calendar (falls back to `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`) |
| `GOOGLE_CALENDAR_REFRESH_TOKEN` | Offline refresh token for Arsalan’s Google Calendar |
| `GOOGLE_CALENDAR_ID` | Calendar that receives bookings (default `primary`) |
| `MEETUP_ORGANIZER_EMAIL` | Optional organizer email on the event |
| `MEETUP_TIMEZONE` / `MEETUP_WORK_*` / `MEETUP_SLOT_MINUTES` / `MEETUP_HORIZON_DAYS` / `MEETUP_MIN_NOTICE_HOURS` | Working-hours gate for meetup slots (defaults: Asia/Karachi, 10:00–18:00, Mon–Fri, 30 min) |

### Visitor assistant (Groq)

The public site includes a floating **Ask the studio** widget and `/ask`. Answers are grounded in published offers, case studies, FAQs, process, and experience. The model is instructed not to invent prices or metrics. Chat is rate-limited and length/turn capped on the server.

1. Create an API key at [Groq Console](https://console.groq.com/keys).
2. Set Railway / `.env.local`: `GROQ_API_KEY`. Optionally set `GROQ_MODEL` to another Groq model that supports tool calling. Groq shut down `llama-3.3-70b-versatile` for free and developer accounts on 2026-08-16, so do not set that unless the account has an enterprise contract.
3. Without `GROQ_API_KEY`, `/api/agent/chat` returns 503 and the widget points visitors to `/contact`. Booking can still work if Calendar is configured.

**When replies fail.** Search the Railway logs for `[agent/chat] groq`. Each call logs one JSON line with the model, tokens and Groq's rate-limit headers; a failure adds Groq's status, code and message. The API key and visitor text are never logged.

| `kind` | Meaning | What to do |
| --- | --- | --- |
| `rate_limited` | 429. Compare `x-ratelimit-limit-tokens` (per minute) and `x-ratelimit-limit-requests` (per day) | Raise the [Groq limits](https://console.groq.com/settings/limits) |
| `too_large` | 413. One request exceeds the per-minute token limit | Shorten the prompt or raise the limit |
| `config` | 401, 403, 404 or a retired model | Fix `GROQ_API_KEY` or `GROQ_MODEL` |
| `tool_call` | The model produced an invalid tool call | Retried automatically; try another model if frequent |
| `upstream`, `network`, `timeout`, `empty` | Groq was down, slow or sent no text | Retried automatically |

Short failures are retried up to twice, within 20 seconds in total. If that fails, the API answers 503 with JSON, because Cloudflare replaces the body of a 502.

### Google Calendar + Meet booking

Visitors pick a real free slot. Hours are evaluated in **Asia/Karachi (UTC+5)** by default; the UI shows times in the visitor’s timezone. A successful booking creates a Calendar event with a Google Meet conference and emails an invite (`sendUpdates=all`).

1. [Google Cloud Console](https://console.cloud.google.com/) → enable **Google Calendar API**.
2. Use the existing Web OAuth client (`AUTH_GOOGLE_ID`) or create a dedicated client. Add authorized redirect URI `https://developers.google.com/oauthplayground`.
3. OAuth consent screen: add scope `https://www.googleapis.com/auth/calendar`. If the app is in Testing, add Arsalan’s Google account as a test user.
4. Open [OAuth 2.0 Playground](https://developers.google.com/oauthplayground):
   - Gear icon → **Use your own OAuth credentials** → paste client id + secret.
   - Select **Calendar API v3** → `https://www.googleapis.com/auth/calendar`.
   - **Authorize APIs** as the Google account that owns the studio calendar.
   - **Exchange authorization code for tokens** → copy the **refresh token**.
5. Set:
   - `GOOGLE_CALENDAR_CLIENT_ID` / `GOOGLE_CALENDAR_CLIENT_SECRET` (or rely on `AUTH_GOOGLE_*`)
   - `GOOGLE_CALENDAR_REFRESH_TOKEN`
   - `GOOGLE_CALENDAR_ID=primary` (or a dedicated calendar id)
6. Optional: `MEETUP_WORK_START`, `MEETUP_WORK_END`, `MEETUP_WORK_DAYS`, `MEETUP_SLOT_MINUTES`.
7. Without these credentials, availability/booking return a clear unconfigured message (safe for local and preview). After schema changes, Railway runs `prisma migrate deploy` on start so `MeetupBooking` is created.

A consumer Gmail calendar can host Meet links when the event is created as that user (this OAuth refresh-token flow). Service accounts cannot add attendees or Meet links without Workspace domain-wide delegation, so this app uses the refresh-token flow instead.

### Google OAuth setup (web + mobile)

1. [Google Cloud Console](https://console.cloud.google.com/) → **OAuth consent screen**
   - External app; while **Publishing status = Testing**, add every Google account that should sign in under **Test users**.
   - **AccessBlocked** almost always means Testing mode without that email listed (or the app is restricted / unverified).
2. **Credentials** → Create **OAuth 2.0 Client ID** (Web application).
3. **Authorized JavaScript origins:** `https://arsalandev.studio` (and Railway URL if still in use).
4. **Authorized redirect URIs** on that Web client (add all that apply):
   - `https://arsalandev.studio/api/auth/callback/google` (Auth.js web; same host as `AUTH_URL`)
   - `arsalanstudio://oauthredirect` (Expo native scheme from mobile `app.json`)
5. Copy Client ID → Railway `AUTH_GOOGLE_ID` **and** mobile `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`; Client secret → `AUTH_GOOGLE_SECRET` (web only).
6. Optional: create **iOS** / **Android** OAuth clients for package/bundle `studio.arsalan.app` and set `AUTH_GOOGLE_IOS_ID` / `AUTH_GOOGLE_ANDROID_ID` + matching `EXPO_PUBLIC_GOOGLE_*` vars.
7. Redeploy web so `POST /api/auth/google` is live (branch `feat/mobile-google-auth` until merged). Prefer a **Dev Client / EAS build** over Expo Go for native Google.
8. Sign-in is allowed only if Google reports `email_verified: true` on the profile; otherwise the user sees a clear error on `/login`.

### File storage (Cloudflare R2)

1. Cloudflare → **R2** → create bucket (e.g. `arsalan-studio-uploads`) — keep **private**.
2. **Manage R2 API Tokens** → create token with Object Read & Write on that bucket.
3. Set Railway env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`.
4. Chat **Attach** → `POST /api/uploads` → object key stored on the message; clients receive **signed URLs** (~1h) when loading the thread (images/PDFs preview inline; **Download** always available).

### Email verification

1. Signup creates an unverified client and emails a link from `EMAIL_FROM`.
2. Open `/verify-email?token=…` (works logged out). Successful verify is **idempotent** (soft-consumed token + single client attempt), issues a short bootstrap sign-in token, creates a session, and refreshes JWT so `emailVerified` / `isEmailVerified` is true.
3. Messages (`/chat` + `/api/threads*`) stay gated until verified. Use **Resend verification** on the chat gate (rate-limited ~60s).
4. Keep `AUTH_URL` and `NEXT_PUBLIC_SITE_URL` aligned with the live origin so links and OAuth callbacks match.
5. Without `RESEND_API_KEY`, the token is still created and the verify URL is logged (local-friendly).

### Forgot password

1. `/forgot-password` → `POST /api/auth/forgot-password` → email from `noreply@arsalandev.studio`.
2. `/reset-password?token=…` → `POST /api/auth/reset-password` with strong password rules.
3. Google-only accounts (no `passwordHash`) do not receive a reset email (same generic success response).

### Admin / support desk

1. `/admin` — **ADMIN**: threads + inquiries. **SUB_ADMIN**: inquiries inbox only (no chat).
2. `/admin/users` — staff can list users. **Invite** roles: ADMIN → any; SUB_ADMIN → `CLIENT` | `SUB_ADMIN` only. **Delete** is ADMIN-only.
3. Invite creates a user with **no password**, 7-day `PasswordResetToken` (`purpose=INVITE`), email `/set-password?token=…`.
4. `/admin/settings` — staff change **own** password (`PATCH /api/admin/password`, strong rules + current password).
5. Header: Admin/Support + Users/Invite shortcuts when signed in as staff.

### Analytics (GA4 — optional, env-gated)

**Default:** leave `NEXT_PUBLIC_GA_MEASUREMENT_ID` unset. No Measurement ID is baked into the repo; inventing a placeholder ID would send traffic nowhere and is not supported.

When you want visit/source reporting:

1. [Google Analytics](https://analytics.google.com) → create a **GA4** property → **Admin → Data streams → Web** for `arsalandev.studio`.
2. Copy the real Measurement ID (`G-…`) into Railway / `.env.local` as `NEXT_PUBLIC_GA_MEASUREMENT_ID`.
3. Redeploy. `GoogleAnalytics` + `lib/analytics` load gtag **only** when that env is non-empty; events include `page_view`, `signup`, `contact_submit`.
4. Later: [Google Search Console](https://search.google.com/search-console) for queries/indexing. Optional: PostHog free tier if you want product analytics + mobile later — not required for visit/source reporting.

---

## Deploy on Railway (generated domain first)

Do **not** wait on custom DNS. Use Railway’s `*.up.railway.app` URL first; add `arsalandev.studio` later when DNS propagates.

1. [Railway](https://railway.app) → **New Project** → **Deploy from GitHub** → select **`arsalan-studio-web`** (repo root is the app; no subdirectory).
2. Add **PostgreSQL** → link it so `DATABASE_URL` is available on the web service.
3. Set variables on the web service:
   - `AUTH_SECRET` (long random)
   - `AUTH_URL` = `https://YOUR-SERVICE.up.railway.app`
   - `NEXT_PUBLIC_SITE_URL` = same as `AUTH_URL` for now
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`
   - `EMAIL_FROM=noreply@arsalandev.studio`
   - `RESEND_API_KEY`, `CONTACT_TO_EMAIL` / `CONTACT_NOTIFY_TO`
   - Optional: `NEXT_PUBLIC_GA_MEASUREMENT_ID`
   - Optional Google: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`
   - R2: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
   - **`CHAT_ENCRYPTION_SECRET`** (`openssl rand -base64 32`) — required for encrypted chat at rest
4. Deploy. `railway.toml` runs `prisma generate` on build and `prisma migrate deploy` on start.
5. Optional after deploy: `npm run db:encrypt-messages` against prod DB to seal any legacy plaintext rows (lazy migrate also runs on thread open).
6. After first deploy: open the Railway URL, then seed admin if not auto-run:
   - Locally against prod DB only if needed, or use Railway shell: `npm run db:seed`
7. **Later (DNS ready):** Railway → Custom Domain → `arsalandev.studio`, then update `AUTH_URL` and `NEXT_PUBLIC_SITE_URL`, and Google OAuth redirect URIs.

Mobile production should point `EXPO_PUBLIC_API_URL` at the Railway URL (then the custom domain).

---

## Key routes

| Surface | Path |
|---|---|
| Contact | `/contact` → `POST /api/contact` |
| Ask / book | `/ask` · widget → `POST /api/agent/chat`, `GET /api/agent/availability`, `POST /api/agent/book` |
| Auth | `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/set-password`, `/verify-email` |
| Chat | `/chat` (email verified) |
| Admin / Support | `/admin`, `/admin/users`, `/admin/settings` (gated `ADMIN` \| `SUB_ADMIN`) |
| SEO | `/sitemap.xml`, `/robots.txt`, JSON-LD Person/Organization, `/llms.txt` |
| Notifications | Header bell + `/notifications` (SSE `/api/notifications/stream`) |
| Chat live | Thread SSE `/api/threads/[id]/stream` (CLIENT / ADMIN; not SUB_ADMIN) |

---

## Contributing

Issues and PRs welcome. Branch from `main`, keep changes focused, and ensure `lint` / `typecheck` / `build` pass. See [CONTRIBUTING.md](./CONTRIBUTING.md).
