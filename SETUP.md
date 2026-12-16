# RoleCompass setup guide

Follow these steps in order. The app is built; you still need free/paid cloud accounts for chat, login, embeddings, and public deploy.

Do not commit real keys. Copy from `.env.example` files into local `.env` / `.env.local` only.

---

## 0. Prerequisites

- Node.js 20+
- Docker Desktop (for local Postgres with pgvector), **or** a Supabase project
- Git

```bash
# from repo root
cd api && npm install
cd ../web && npm install
```

---

## 1. OpenAI (required for chat, embeddings, explanations)

1. Create an account at [platform.openai.com](https://platform.openai.com/).
2. Add billing / credits (API calls fail without a balance).
3. Open **API keys** → **Create new secret key**.
4. Copy the key once.

Put it only here:

| Destination | Variable |
| --- | --- |
| `api/.env` | `OPENAI_API_KEY` |
| Render → Environment (later) | `OPENAI_API_KEY` |

Never put this in `web/` or any `NEXT_PUBLIC_` variable.

---

## 2. Supabase (database + auth)

1. Create a project at [supabase.com](https://supabase.com/).
2. Wait until the database is ready.
3. **Database → Extensions** → enable **vector**.
4. **Project Settings → API** — copy:
   - Project URL
   - `anon` `public` key
   - `service_role` key (secret)
5. **Project Settings → API → JWT Secret** (under JWT Settings) — copy the secret.
6. **Project Settings → Database** — copy:
   - **Connection string URI** with mode **Transaction** pooler (port **6543**) → `DATABASE_URL`
   - **Direct connection** URI (port **5432**) → `DIRECT_URL`
   - Replace `[YOUR-PASSWORD]` with the database password you set at project creation.
7. **Authentication → URL configuration**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: add `http://localhost:3000/**`
   - Later, add your Vercel URL the same way.

### Where each Supabase value goes

| Value | File / host | Variable |
| --- | --- | --- |
| Project URL | `web/.env.local` | `NEXT_PUBLIC_SUPABASE_URL` |
| Project URL | `api/.env` | `SUPABASE_URL` |
| anon public key | `web/.env.local` | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| service_role key | `api/.env` only | `SUPABASE_SERVICE_ROLE_KEY` |
| JWT secret | `api/.env` | `SUPABASE_JWT_SECRET` |
| Pooled URI (6543) | `api/.env` | `DATABASE_URL` |
| Direct URI (5432) | `api/.env` | `DIRECT_URL` |

Also set on the web app:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

## 3. Local Postgres option (Docker)

If you want to develop before creating Supabase, use Docker for the database only. Auth still needs Supabase.

1. Start Docker Desktop.
2. From the repo root:

```bash
docker compose up -d
```

3. In `api/.env`:

```env
DATABASE_URL=postgresql://rolecompass:rolecompass@localhost:5433/rolecompass
DIRECT_URL=postgresql://rolecompass:rolecompass@localhost:5433/rolecompass
```

Docker maps container port 5432 to host **5433** so it does not clash with another local Postgres on 5432.

When you switch to Supabase later, replace these with the Supabase URIs from step 2.

---

## 4. Migrate, ingest jobs, generate embeddings

```bash
cd api
npx prisma migrate deploy
npm run ingest
npm run embed
```

- `ingest` pulls real jobs from **Arbeitnow** and **Remotive** (no API keys).
- `embed` needs `OPENAI_API_KEY`.
- Job cards must keep the source apply URL and credit Arbeitnow / Remotive.

Check:

```bash
npm run dev
# in another terminal
curl http://localhost:4000/health
```

Start the frontend:

```bash
cd web
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) → register → chat → preferences → recommendations.

---

## 5. GitHub

1. Create a public repository named `rolecompass` on GitHub (empty, no README if this folder already has one).
2. From the project folder:

```bash
git init
git add .
git commit -m "Initial RoleCompass MVP"
git branch -M main
git remote add origin https://github.com/<your-username>/rolecompass.git
git push -u origin main
```

Confirm `.env` and `.env.local` are **not** in the commit (they are gitignored).

---

## 6. Render (API)

1. Sign up at [render.com](https://render.com/) and connect GitHub.
2. **New → Web Service** → select `rolecompass`.
3. Settings:
   - Root directory: `api`
   - Build command: `npm install && npx prisma generate && npm run build`
   - Start command: `node dist/index.js`
4. Add environment variables (same names as `api/.env`):
   - `DATABASE_URL`, `DIRECT_URL`
   - `OPENAI_API_KEY`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`
   - `CORS_ORIGIN` = your Vercel URL (add after step 7; you can start with `http://localhost:3000`)
   - `CRON_SECRET` = a long random string
   - `NODE_ENV=production`
5. Deploy and copy the service URL, e.g. `https://rolecompass-api.onrender.com`.

### Daily job ingest

Render cron is not available on every free plan. Use either:

- Manual: `cd api && npm run ingest && npm run embed` against production `DATABASE_URL`, or
- An external daily caller (GitHub Actions, cron-job.org) posting to:

```http
POST https://<your-render-url>/api/v1/internal/ingest
x-cron-secret: <CRON_SECRET>
```

Free Render services **cold-start** after idle time; the first request can take ~30–60s.

After the first API deploy, run migrations against Supabase if you have not already:

```bash
cd api
npx prisma migrate deploy
npm run ingest
npm run embed
```

---

## 7. Vercel (frontend)

1. Sign up at [vercel.com](https://vercel.com/) and import the GitHub repo.
2. Root directory: `web`
3. Framework: Next.js (auto)
4. Environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_URL` = your Render URL (no trailing slash)
5. Deploy and copy the URL, e.g. `https://rolecompass.vercel.app`.

---

## 8. Wire the three URLs together

1. Vercel `NEXT_PUBLIC_API_URL` → Render URL → redeploy web.
2. Render `CORS_ORIGIN` → Vercel URL → redeploy API.
3. Supabase Auth redirect URLs → add `https://<your-vercel-app>/**` and set Site URL.
4. Open the Vercel URL and verify:
   1. Register / log in
   2. Chat with the assistant
   3. Preferences save
   4. Recommendations show **real** imported jobs
   5. Explanations and feedback work

Until that checklist passes, the project is not “deployed” in the portfolio sense.

---

## Free-tier limits to expect

| Service | Note |
| --- | --- |
| OpenAI | Needs a credit balance |
| Supabase | Free projects can pause after inactivity |
| Render | Free web services sleep; cold starts are slow |
| Arbeitnow / Remotive | Rate-limit politely; always link back to the source listing |

---

## Quick variable checklist

**`api/.env`**

```env
PORT=4000
CORS_ORIGIN=http://localhost:3000
CRON_SECRET=
OPENAI_API_KEY=
DATABASE_URL=
DIRECT_URL=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_JWT_SECRET=
```

**`web/.env.local`**

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

## Tests and evaluation

```bash
cd api
npm test                 # unit + integration (DB optional)
npm run eval             # needs ingested jobs; writes eval/results/*.json
npx tsx scripts/journey.ts
```
