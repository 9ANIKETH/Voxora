# Security Hardening

![SQLi](https://img.shields.io/badge/SQL%20Injection-Protected-10b981?style=flat-square)
![XSS](https://img.shields.io/badge/XSS%20%26%20SSML-Sanitized-10b981?style=flat-square)
![RateLimit](https://img.shields.io/badge/Brute%20Force-Rate%20Limited-0284c7?style=flat-square)

## Backend Protections (`backend/server.js` & `backend/db.js`)

1. **SQL Injection Prevention**:
   - All database reads/writes use `node:sqlite` prepared statements (`?` parameter binding).
   - Route parameters (`:id`) are validated strictly against `/^\d+$/` (`400 Bad Request` on non-numeric input).
2. **XSS & SSML Injection Sanitization**:
   - `POST /api/synthesize` validates types (`typeof body.text === "string"`), enforces a `2,500` character limit, strips control characters and `<` / `>` angle brackets, and validates `voice` & `locale` identifiers with strict regexes.
   - Tone presets are checked via `Object.hasOwn(TONE_PRESETS, rawTone)` and rate/pitch values are clamped to `[-50, 50]`.
   - `Content-Disposition` download filenames strip non-alphanumeric characters.
3. **Brute-Force Rate Limiting**:
   - `/api/*`: 120 requests/minute per IP.
   - `/api/synthesize`: 25 requests/minute per IP (`429 Too Many Requests` + `Retry-After`).
4. **Headers & Probe Blocking**:
   - `X-Powered-By` disabled; `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: same-origin`, and `Cross-Origin-Opener-Policy: same-origin` enforced.
   - Direct requests to `/voxora.db`, `/backend/*`, `/src/*`, `/.env`, `/.git`, `*.map`, and `*.py` return `403 Forbidden`.

## Frontend Protections

- `vite.config.js` sets `build.sourcemap: false` so original JSX source files are never emitted in `dist/`.
- `src/utils/securityGuard.js` silences `console.*` in production and blocks non-editable copy/cut/drag, context menu, and `F12` / `Ctrl+Shift+I/J/C` / `Ctrl+U` / `Ctrl+S` shortcuts without locking or freezing the page.
