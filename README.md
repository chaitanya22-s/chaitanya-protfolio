# Lakshmi Ramana Sai Chaitanya — Royal Midnight Luxury Portfolio

An editorial, full-stack personal portfolio and private owner administration platform crafted for **Duddukuru Lakshmi Ramana Sai Chaitanya** using a **Royal Midnight Luxury** aesthetic (`#090909` Obsidian, `#141414` Velvet, `#C9A45C` Royal Gold, `#E8D9B5` Champagne, `#F5F0E8` Ivory).

## Architecture & Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, React Router, Lucide Icons
- **Backend:** Node.js + Express 5 + TypeScript + Zod validation + Helmet security headers + Multer memory uploads
- **Database:** SQLite via Node's built-in `node:sqlite` (`WAL` mode, parameterized queries, foreign keys enabled)
- **Authentication:** `crypto.scrypt` memory-hard password hashing with per-user random salt, `crypto.timingSafeEqual`, opaque SHA-256-hashed sessions in SQLite via `HttpOnly; SameSite=Lax` cookies (no hardcoded credentials anywhere)

## Quick Start (Development)

```bash
npm install
npm run dev
```

- Public portfolio: `http://localhost:5173`
- Owner dashboard: `http://localhost:5173/admin`
- API server: `http://localhost:3001`

## Production Build & Run

```bash
npm run build
NODE_ENV=production npm start
```

The Express server serves both the secured `/api/*` endpoints and the built SPA bundle from `dist/`.

## First-Time Owner Account Setup (`/admin`)

No default credentials exist. On first startup with an empty `owners` table, the server generates a cryptographically random **one-time setup token**, saves it to `server/data/.setup-token`, and logs it to the server terminal.

You can create the owner account either way:

1. **Web UI:** Visit `/admin`, paste the one-time setup token, choose your owner email & strong password (min 10 chars with letters + numbers). The setup token is immediately deleted and `/api/auth/setup` is permanently locked.
2. **CLI:** Run `npm run admin:setup` in the server terminal.

## Security Model

- **Server-side authorization:** Every write route, private draft read, analytics route, contact inbox route, and upload endpoint enforces `requireOwner` + `verifyCsrf` (`X-Requested-With` custom header + origin check + `SameSite=Lax` cookie).
- **Verified file uploads:** Portrait images, project images, and certificate images/PDFs are checked via **magic-byte signatures** (PNG, JPEG, WebP, PDF only — SVGs/executables rejected), stored outside static public folders with UUID filenames, and streamed through `/api/files/:id`.
- **Certificate download permissions:** Visitors can only download certificates when the owner explicitly enables **Allow public download**; otherwise the server enforces `403 Forbidden` on `?download=1`.
- **Password reset:** Single-use, 15-minute expiring tokens stored SHA-256-hashed in SQLite. Tokens are never returned in HTTP responses. Configure `RESET_EMAIL_WEBHOOK_URL` for email delivery; otherwise reset tokens are written to server logs only.
- **Spam protection:** Contact form combines client + Zod validation, hidden honeypot field, minimum submission timing check, and sliding-window IP rate limiting.
- **No fabricated data:** Projects and achievements start completely empty with editorial empty states. No fake portrait, no fake skill percentages, no fake social URLs, no fake experience or awards.

## Environment Variables

See `.env.example` for optional production settings (`PORT`, `ALLOWED_ORIGINS`, `TRUST_PROXY`, `COOKIE_SECURE`, `ADMIN_SETUP_TOKEN`, `DATA_DIR`, `UPLOADS_DIR`, `RESET_EMAIL_WEBHOOK_URL`).
