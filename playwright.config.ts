import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

/**
 * End-to-end UAT suite: drives the real frontend against a real personalearn-server.
 *
 * The server runs from SERVER_DIR (default ../personalearn-server) with its own .env,
 * but on a separate database (personalearn_e2e, dropped before each run) and with the
 * stand-in providers. Its console output goes to e2e/.artifacts/server.log, where the
 * tests read verification codes and reset links from the console email backend.
 */
const SERVER_DIR = path.resolve(process.env.SERVER_DIR ?? '../personalearn-server');
const PYTHON = process.env.PYTHON ?? 'python3';
const API_PORT = Number(process.env.E2E_API_PORT ?? 8001);
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5174);
export const SERVER_LOG = path.resolve('e2e/.artifacts/server.log');

const serverEnv = [
  'APP_ENV=development',
  `MONGO_DB_NAME=${process.env.E2E_DB_NAME ?? 'personalearn_e2e'}`,
  `CORS_ORIGINS=http://localhost:${WEB_PORT}`,
  `FRONTEND_URL=http://localhost:${WEB_PORT}`,
  'STORAGE_BACKEND=local',
  'AI_PROVIDER=fake',
  'EMAIL_BACKEND=console',
  'VIDEO_PROVIDER=fake',
  'RATE_LIMIT_ENABLED=false',
  'LOG_TO_FILE=false',
  'FAKE_AI_DELAY_SECONDS=0.5',
  'FAKE_VIDEO_DELAY_SECONDS=1',
  'FILE_LINK_TTL_SECONDS=30',
  'VERIFICATION_RESEND_COOLDOWN_SECONDS=5',
  'UPLOAD_DIR=uploads-e2e',
].join(' ');

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['json', { outputFile: 'e2e/.artifacts/results.json' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `mkdir -p "${path.dirname(SERVER_LOG)}" && cd "${SERVER_DIR}" && env ${serverEnv} ${PYTHON} -m uvicorn app.main:app --port ${API_PORT} > "${SERVER_LOG}" 2>&1`,
      url: `http://localhost:${API_PORT}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run dev -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
