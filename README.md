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

## What's wired to the API (Milestone 1)

| Page | Endpoints |
|---|---|
| Sign up, Verify email, Log in, Forgot / Reset password | `/users/*`, `/auth/*` |
| Uploads, Upload | `GET/POST/DELETE /curriculum`, `GET /curriculum/{id}/file` |
| Personalize, Course overview | `POST /curriculum/{id}/enroll`, `GET /curriculum/{id}/user-curriculum` (polled while building) |
| Lesson | `GET /user-curricula/{ucId}/lessons/{m}/{l}`, `POST …/complete` |
| Quiz | `POST /curriculum/{ucId}/attempt`, `POST /curriculum/{ucId}/explain` |

- `src/api/client.ts`: axios instance, tokens, automatic token refresh, error messages.
- `src/api/endpoints.ts`: one typed function per endpoint. Types in `src/types/` match the server.
- `src/auth/`: who's logged in, and route guards (signed-out users go to Log In; each role
  has its own home page).
- Every page loads from its URL, so refreshing any page works.

Still sample data: Teacher and Parent pages, Join a Class (Milestone 3), and the avatar
pages (Milestone 4). Until video arrives, every course is built as text, so the avatar
step is skipped.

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
