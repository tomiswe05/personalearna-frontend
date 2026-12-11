import os from 'node:os';
import path from 'node:path';

// The server log lives outside the repo: cloud-synced folders (OneDrive, iCloud) can swap
// the file out while the server is still writing to it, and the tests would miss emails.
export const ARTIFACTS_DIR = process.env.E2E_ARTIFACTS_DIR ?? path.join(os.tmpdir(), 'personalearn-e2e');
export const SERVER_LOG = path.join(ARTIFACTS_DIR, 'server.log');
