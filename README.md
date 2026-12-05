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

### Database (Supabase PostgreSQL)
1. Create a Supabase project and copy the PostgreSQL connection string (`DATABASE_URL`).
2. Run `npx prisma migrate deploy` against the production `DATABASE_URL`.

### Backend (Render)
1. Connect your repository to Render using the included `render.yaml` blueprint (root directory: `backend`).
2. Set environment variables:
   - `DATABASE_URL`: Your Supabase PostgreSQL URL
   - `FRONTEND_URL`: Your Vercel frontend origin (e.g. `https://instatrace.vercel.app`)
   - `PUBLIC_APP_URL`: Same public frontend URL used to build `/u/:slug` links
   - `COOKIE_SECRET` & `CSRF_SECRET`: 32+ character random secrets
   - `TRUST_PROXY=true`
   - `NODE_ENV=production`

### Frontend (Vercel)
1. Import the repository in Vercel with Root Directory set to `frontend`.
2. Build Command: `npm run build`, Output Directory: `dist` (`frontend/vercel.json` handles SPA rewrites).
3. Set `VITE_API_URL` to your Render backend URL (e.g. `https://instatrace-api.onrender.com`).
