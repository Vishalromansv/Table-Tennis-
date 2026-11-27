# RallyClub — Table Tennis (TT) Daily Doubles League

A full-stack Table Tennis League Management website for continuous daily doubles play, featuring a **Claymorphism UI** built with Next.js, Tailwind CSS, and Framer Motion, backed by **FastAPI**, **Supabase PostgreSQL**, and **Supabase Auth**.

## Project Structure

- `supabase/schema.sql` — PostgreSQL schema, indexes, and Row Level Security (RLS) policies for Supabase.
- `backend/` — Python FastAPI REST API, JWT authentication, balanced team pairing & round-robin match scheduler, and `pytest` suite.
- `frontend/` — Next.js App Router frontend with Claymorphism theme, Framer Motion shuffle animations, responsive desktop sidebar & mobile bottom navigation.

## 1. Supabase Setup

1. Create a new Supabase project.
2. Open the **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
3. In **Authentication → Users**, create your Admin user account.
4. Note your:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY` (for frontend)
   - `SUPABASE_JWT_SECRET` (Project Settings → API → JWT Secret, for backend)
   - PostgreSQL `DATABASE_URL` (Project Settings → Database → Connection string, using `postgresql+psycopg://...`)

## 2. Backend Setup (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your DATABASE_URL, SUPABASE_URL, SUPABASE_JWT_SECRET, ADMIN_EMAILS
uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```bash
pytest -v
```

## 3. Frontend Setup (Next.js)

```bash
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local with NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```

## 4. Deployment

- **Frontend (Vercel):** Import `frontend/` in Vercel and set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Backend (Render / Railway / Fly.io):** Deploy `backend/` with start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT` and set `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `ADMIN_EMAILS`, and `CORS_ORIGINS`.
