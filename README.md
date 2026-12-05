# InstaTrace — Understand Your Bio Link Traffic

InstaTrace is a privacy-conscious Instagram bio-link analytics platform. Creators sign up with a username and password (no email required), receive a unique tracking link for their Instagram bio, and view analytics in a private dark-mode dashboard. Visitors who open the link get a playable **Snake & Ball** mini-game and may optionally share their Instagram handle with explicit consent.

> **Honest Analytics Principle:** InstaTrace never claims to automatically identify Instagram profile viewers. Traffic classification uses best-effort HTTP referrer and user-agent signals, and visitor Instagram handles are strictly voluntary and clearly labeled as user-provided (unverified).

---

## Architecture

- **Frontend (`frontend/`)**: React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide Icons
- **Backend (`backend/`)**: Node.js, Express 5, TypeScript, Argon2id, Zod, Helmet, Rate Limiting, HMAC-bound CSRF protection
- **Database (`backend/prisma/schema.prisma`)**: PostgreSQL + Prisma ORM

---

## Local Setup

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 15+ (or Supabase PostgreSQL connection string)

### 2. Environment Variables
Copy the example env files:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Update `backend/.env` with your PostgreSQL `DATABASE_URL` and strong secrets for `COOKIE_SECRET` and `CSRF_SECRET`.

### 3. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 4. Generate Prisma Client & Run Migrations
```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
```

### 5. Run Development Servers
In two terminals:
```bash
npm run dev:backend   # http://localhost:4000
npm run dev:frontend  # http://localhost:5173
```

---

## Testing

Run the automated backend integration & end-to-end test suite (covers auth, session persistence, link rotation/disable, traffic classification, duplicate/bot filtering, voluntary IG handle submission, account isolation, password change, recovery codes, CSRF, and rate limiting):

```bash
npm --prefix backend test
```

Build both projects to verify TypeScript and production bundles:
```bash
npm run build
```

---

## Production Deployment

### Option A: Single Vercel Project with Services (Recommended)
The root [vercel.json](./vercel.json) configures both `frontend` (Vite) and `instatrace-api` (Express) in a single Vercel project under one domain:

- `/api/(.*)` routes to `instatrace-api` (`backend/`)
- `/(.*)` routes to `frontend` (`frontend/`)

1. Provision a PostgreSQL database (e.g. Supabase PostgreSQL) and run `npx prisma migrate deploy` against `DATABASE_URL`.
2. In your Vercel project settings, set environment variables:
   - `DATABASE_URL`: Your PostgreSQL connection string
   - `COOKIE_SECRET` & `CSRF_SECRET`: 32+ character random secrets
   - `NODE_ENV=production`
   - Leave `VITE_API_URL` unset/empty so requests go to same-origin `/api/*`.
3. Test locally with `vercel dev` or deploy via `vercel --prod`.

### Option B: Separate Deployments (Supabase + Render + Vercel)
1. **Database (Supabase PostgreSQL):** Create a Supabase project and run `npx prisma migrate deploy` against `DATABASE_URL`.
2. **Backend (Render):** Connect the repo using `render.yaml` (`rootDir: backend`), and set `DATABASE_URL`, `FRONTEND_URL`, `PUBLIC_APP_URL`, `COOKIE_SECRET`, `CSRF_SECRET`, `TRUST_PROXY=true`, and `NODE_ENV=production`.
3. **Frontend (Vercel):** Import `frontend/` and set `VITE_API_URL` to your Render backend URL.
