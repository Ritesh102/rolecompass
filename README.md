# RoleCompass

**RAG-powered AI career assistant with grounded, explainable job matches.**

Chat about your skills and goals. RoleCompass builds a structured career profile, retrieves real job listings with hybrid search (pgvector + full-text), ranks them deterministically, and explains every match from the job text itself — no invented openings.

> **Live demo:** [https://rolecompass-web.vercel.app](https://rolecompass-web.vercel.app)  
> **API:** [https://rolecompass-api.vercel.app](https://rolecompass-api.vercel.app) (`/health`)

## Features

| Screen | Route | What it does |
| --- | --- | --- |
| Career Assistant | `/` | Chat UI that extracts preferences via OpenAI tool calling |
| Recommendations | `/recommendations` | Ranked job cards with match score, why it matches, mismatches, Save / Not interested |
| Preferences | `/preferences` | Edit and PATCH your structured profile |
| Login | `/login` | Email/password sign up and sign in (Supabase Auth) |

Job listings are imported from [Arbeitnow](https://www.arbeitnow.com/) and [Remotive](https://remotive.com/). Every card links back to the original apply URL.

## Architecture

```
Browser (Next.js on :3000)
   │  Bearer token from Supabase session
   ▼
Express API (:4000)
   ├── Supabase Auth (JWT verify via JWKS or legacy secret)
   ├── Postgres + pgvector (Docker locally, or Supabase)
   ├── OpenAI (chat, embeddings, grounded explanations)
   └── Arbeitnow + Remotive (job ingest)
```

### RAG pipeline

1. Chat agent updates structured preferences with native tool calling (max 5 rounds).
2. Profile → query embedding (`text-embedding-3-small`).
3. Hybrid retrieve: pgvector cosine top 30 + Postgres FTS top 30 → Reciprocal Rank Fusion.
4. Hard exclusions (skills / responsibilities / remote-vs-onsite).
5. Weighted rank (skills 30%, responsibilities 25%, goals 20%, location/work 15%, experience 10%).
6. LLM writes grounded explanations from retrieved job text only; Zod validates the JSON.

## Prerequisites

- **Node.js 20+**
- **Docker Desktop** (local Postgres with pgvector), **or** a Supabase Postgres database
- **Git**
- A **Supabase** project (Auth is required even if you use Docker for the DB)
- An **OpenAI** API key with a credit balance (chat, embeddings, and explanations fail without credits)

## Run locally

### 1. Clone and install

```bash
git clone https://github.com/Ritesh102/rolecompass.git
cd rolecompass

cd api && npm install
cd ../web && npm install
```

### 2. Supabase (Auth)

1. Create a project at [supabase.com](https://supabase.com/).
2. **Database → Extensions** → enable **vector** (needed if you use Supabase as the app database).
3. **Project Settings → API Keys** — copy:
   - Project URL
   - **Publishable** key (`sb_publishable_…`) or legacy **anon** key (`eyJ…`)
   - **Secret** / service_role key (`sb_secret_…`) — API only, never put this in the frontend
4. Newer projects use **asymmetric JWT signing keys** (ECC / JWKS). In that case leave `SUPABASE_JWT_SECRET` empty; the API verifies tokens via JWKS from your project URL. Only set `SUPABASE_JWT_SECRET` if you still have a legacy HS256 shared secret.
5. **Authentication → URL configuration**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: `http://localhost:3000/**`
6. For faster local testing, turn **off** “Confirm email” under **Authentication → Providers → Email**.

### 3. Local database (Docker)

Auth still uses Supabase. The job/profile tables can run on Docker:

```bash
# from repo root — maps container 5432 → host 5433
docker compose up -d
```

Use these in `api/.env`:

```env
DATABASE_URL=postgresql://rolecompass:rolecompass@localhost:5433/rolecompass
DIRECT_URL=postgresql://rolecompass:rolecompass@localhost:5433/rolecompass
```

To use Supabase Postgres instead, set `DATABASE_URL` to the pooled URI (port **6543**) and `DIRECT_URL` to the direct URI (port **5432**). Replace `[YOUR-PASSWORD]` with your database password.

### 4. Environment files

**Never commit real env files.** Copy the examples, then fill in values:

```bash
cp api/.env.example api/.env
cp web/.env.example web/.env.local
```

#### `api/.env`

| Variable | Required | Where to get it |
| --- | --- | --- |
| `PORT` | no (default 4000) | — |
| `NODE_ENV` | no | `development` locally |
| `CORS_ORIGIN` | yes | `http://localhost:3000` (comma-separate extra origins if needed) |
| `CRON_SECRET` | yes for ingest cron | any long random string |
| `OPENAI_API_KEY` | yes for chat / embed / explanations | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| `DATABASE_URL` | yes | Docker URI above, or Supabase pooler (6543) |
| `DIRECT_URL` | yes | Same as Docker, or Supabase direct (5432) |
| `SUPABASE_URL` | yes | Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase secret / service_role key |
| `SUPABASE_JWT_SECRET` | optional | Only for legacy HS256 projects |

#### `web/.env.local`

| Variable | Required | Where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` **or** `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Publishable (`sb_publishable_…`) or anon (`eyJ…`) key |
| `NEXT_PUBLIC_API_URL` | no (defaults to `http://localhost:4000`) | Local API origin |

If Supabase env vars are missing, the web app shows a setup notice pointing at [SETUP.md](./SETUP.md) instead of crashing.

### 5. Migrate, ingest jobs, generate embeddings

```bash
cd api
npx prisma migrate deploy
npm run ingest          # pulls real jobs from Arbeitnow + Remotive (no API keys)
npm run embed           # needs OPENAI_API_KEY + credits
```

### 6. Start the servers

Terminal 1 — API:

```bash
cd api
npm run dev
# → http://localhost:4000
curl http://localhost:4000/health
```

Terminal 2 — Web:

```bash
cd web
npm run dev
# → http://localhost:3000
```

Open [http://localhost:3000](http://localhost:3000) → register → chat → Preferences → Recommendations → **Refresh matches**.

From the repo root you can also use:

```bash
npm run dev:api
npm run dev:web
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Chat: “Could not reach the API at http://localhost:4000” | Start the API (`cd api && npm run dev`). Confirm nothing else owns port 4000. |
| Chat / API blocked from the browser (CORS) | Set `CORS_ORIGIN` to the exact web origin (e.g. `http://localhost:3000`). If Next.js fell back to `:3001`, either free port 3000 or add `:3001` to `CORS_ORIGIN`, then **restart the API**. |
| Web shows “Supabase isn’t configured” | Create `web/.env.local` with URL + publishable/anon key, then restart `next dev`. |
| Chat: **Not enough credits** | Add billing credits at [OpenAI billing](https://platform.openai.com/settings/organization/billing/). |
| Sign-up asks to confirm email | Confirm the email, or disable email confirmation in Supabase Auth settings. |
| No recommendations | Run `npm run ingest` and `npm run embed`, fill Preferences or chat first, then click **Refresh matches**. |
| Port already in use | Stop other Node processes on 3000 / 3001 / 4000, then restart. |

## Scripts

```bash
# from repo root
npm run ingest    # fetch + upsert jobs
npm run embed     # embeddings for changed jobs
npm test          # api unit + integration tests
npm run eval      # ranking / explanation evaluation (needs ingested jobs)
```

```bash
cd api
npx prisma migrate deploy
npx prisma migrate dev    # create new migrations while developing
npm run prisma:generate
```

## Deploy (live link)

Full click-by-click guide: **[SETUP.md](./SETUP.md)**.

Summary:

1. Push this repo to GitHub (env files stay local — they are gitignored).
2. Point `api` `DATABASE_URL` / `DIRECT_URL` at Supabase → migrate, ingest, embed.
3. Deploy **`api/`** on [Render](https://render.com/) (Web Service).
4. Deploy **`web/`** on [Vercel](https://vercel.com/).
5. Set Render `CORS_ORIGIN` to the Vercel URL, set Vercel `NEXT_PUBLIC_API_URL` to the Render URL, and add the Vercel URL to Supabase Auth redirect / Site URL.

Free-tier notes: Vercel is fine for this MVP; Supabase free projects can pause; OpenAI needs a credit balance for chat, embeddings, and explanations. Production currently uses a Neon Postgres claim for job data (expires unless you run `npx neonctl claim accept morning-leaf-34533351` and sign in). Auth still uses Supabase.

**After first deploy, in Supabase → Authentication → URL configuration**, set Site URL to `https://rolecompass-web.vercel.app` and add `https://rolecompass-web.vercel.app/**` to Redirect URLs (keep `http://localhost:3000/**` for local).

## Job data attribution

Listings are imported from [Arbeitnow](https://www.arbeitnow.com/) and [Remotive](https://remotive.com/). Each recommendation card links to the original listing. Portfolio / non-commercial use; respect their terms and rate limits.

A local ingest on the author’s machine imported **2,643** active jobs (**2,631** Arbeitnow, **12** Remotive — Remotive’s public feed currently returns a small set). Re-run `npm run ingest` on your own database and report the count you get.

## License

MIT — for portfolio use. Third-party job content remains owned by the respective sources.
