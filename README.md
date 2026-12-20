# Royal Midnight Luxury Portfolio (Supabase-Backed)

A luxury, full-stack personal portfolio and private owner administration platform powered entirely by **Supabase PostgreSQL** and **Supabase Storage**.

- **Zero hardcoded personal details:** all profile text, portrait, skills, education, projects, achievements, certificates, and contact details are stored in Supabase and managed via `/admin`.
- **Server-side security:** `crypto.scrypt` password hashing, timing-safe login, brute-force account lockout, RFC 6238 TOTP 2FA with single-use recovery codes, `HttpOnly; SameSite=Lax` sessions with 2-hour idle timeout, Fetch-Site + custom-header CSRF defense, prototype-pollution blocker, magic-byte upload validation, and Row Level Security (RLS) on every Supabase table.

## 1. Create Supabase Tables

Open **Supabase Dashboard → SQL Editor → New Query**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.

This creates:
- Private storage bucket: `portfolio-media`
- Tables (with RLS enabled on every table): `files`, `site_settings`, `owners`, `sessions`, `password_resets`, `security_audit_logs`, `skills`, `education`, `projects`, `achievements`, `contact_messages`, `analytics_events`

## 2. Environment Variables (Render / Production / Local `.env`)

| Variable | Required | Value |
|---|---|---|
| `SUPABASE_URL` | **Yes** | `https://<your-project-ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | **Yes** | Your **server-only** Supabase secret / service-role key (never expose to frontend or prefix with `VITE_`) |
| `SUPABASE_STORAGE_BUCKET` | Optional | `portfolio-media` (default) |
| `ALLOWED_ORIGINS` | **Yes (prod)** | `https://<your-render-service>.onrender.com` |
| `ADMIN_SETUP_TOKEN` | Recommended (first run) | Any 16+ character secret code for creating your owner account at `/admin` (remove after setup) |
| `NODE_ENV` | **Yes (prod)** | `production` |
| `TRUST_PROXY` | **Yes (Render)** | `true` |
| `COOKIE_SECURE` | **Yes (HTTPS)** | `true` |

## 3. Local Development

```bash
npm install
npm run dev
```

## 4. Production Build & Start

```bash
npm run build
npm start
```
