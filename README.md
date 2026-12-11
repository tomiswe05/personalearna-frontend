# PersonaLearn frontend

React + TypeScript + Vite. Talks to [personalearn-server](https://github.com/bimsiker/personalearn-server).

## Run it with the server

1. Start the server (see its README): `python -m uvicorn app.main:app --reload` → http://localhost:8000
2. In this folder:

   ```bash
   npm install
   npm run dev        # http://localhost:5173
   ```

3. Sign up. With the server's `EMAIL_BACKEND=console`, the 6-digit code is printed in the
   **server terminal**.

To point at a different server, copy `.env.example` to `.env.local` and set `VITE_API_URL`.

Other commands: `npm run build` (type-check + production build), `npm run lint`.

## What's wired to the API

| Page | Endpoints |
|---|---|
| Sign up, Verify email, Log in, Forgot / Reset password | `/users/*`, `/auth/*` |
| Uploads, Upload | `GET/POST/DELETE /curriculum`, `GET /curriculum/{id}/file` |
| Personalize, Course overview | `POST /curriculum/{id}/enroll`, `GET /curriculum/{id}/user-curriculum` (polled while building) |
| Lesson | `GET /user-curricula/{ucId}/lessons/{m}/{l}`, `POST …/complete` |
| Quiz | `POST /curriculum/{ucId}/attempt`, `POST /curriculum/{ucId}/explain` |
| Join a class (students) | `GET /classes/lookup`, `POST /users/join-class`, `/users/classes` |
| Teacher dashboard, Invite, Student detail, Upload & assign | `/curriculum/teacher/students*`, `POST /curriculum/{id}/assign` |
| Parent dashboard, Add child, Child detail, "Learn as {child}" | `/parent/children*` (child mode adds `?childId=`) |
| Choose avatar, Library, Upload a photo (with consent) | `GET/POST/DELETE /heygen/avatars`, `GET /heygen/voices` |
| Course video banner, lesson video | `POST /heygen/video/{ucId}`, `GET /heygen/video/{ucId}/status` (polled while videos are made) |

- `src/api/client.ts`: axios instance, tokens, automatic token refresh, error messages.
- `src/api/endpoints.ts`: one typed function per endpoint. Types in `src/types/` match the server.
- `src/auth/`: who's logged in, and route guards (signed-out users go to Log In; each role
  has its own home page).
- Every page loads from its URL, so refreshing any page works.
- Video and Mixed courses ask for an avatar after personalizing (**Skip for now** keeps the
  course as text until one is chosen). Video links may be relative to the server (the fake
  provider's sample clip); `mediaUrl()` resolves them against `VITE_API_URL`.

**Tokens:** stored in `localStorage` so you stay logged in across tabs and refreshes. The
access token lasts 15 minutes and is renewed automatically; only one renewal runs at a time,
even across tabs. Logging out in one tab logs out the others.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.


## End-to-end tests (UAT)

`e2e/` holds a Playwright suite that walks through the UAT scenarios (see
`personalearn-server/docs/UAT.md`) in a real browser against a real server.

```bash
npm install
npx playwright install chromium        # once
PYTHON=~/.venvs/personalearn-server/bin/python3 npm run e2e
```

- Starts `personalearn-server` (from `SERVER_DIR`, default `../personalearn-server`) on port
  8001 with stand-in providers and the throwaway database `personalearn_e2e` (dropped at
  the start of every run), and Vite on port 5174.
- Reads verification codes and reset links from the server's console output
  (`$TMPDIR/personalearn-e2e/server.log`).
- `npm run e2e:report` opens the last HTML report; failures keep a trace and screenshot in
  `test-results/`.
- Specs: `s1`–`s6` (student loop), `t-teacher` (T1–T4), `p-parent` (P1–P4), `v-video`
  (V1–V3; V4 is covered by S4).

## CI

`.github/workflows/ci.yml` runs on every pull request:

- **Build, lint, audit**: `npm run build`, `npm run lint`, `npm audit --audit-level=high`.
- **End-to-end UAT**: checks out personalearn-server (the branch with the same name if it
  exists, otherwise `main`), starts MongoDB, and runs the whole Playwright suite. If the
  server repository is private, add a read-only token as the `SERVER_REPO_TOKEN` secret.

## Deploy

```bash
VITE_API_URL=https://<your-api> npm run build   # outputs dist/
```

Host `dist/` on any static host (Render static site, Netlify, Vercel, Cloudflare Pages).
Send every unknown path to `index.html` (single-page app routing), and add the site's
address to the server's `CORS_ORIGINS` and `FRONTEND_URL`.
