import { execFileSync } from 'node:child_process';
import path from 'node:path';

/** Drops the throwaway e2e database so every run starts clean. Never touches other databases. */
export default function globalSetup() {
  const dbName = process.env.E2E_DB_NAME ?? 'personalearn_e2e';
  if (!dbName.endsWith('_e2e')) throw new Error(`Refusing to drop ${dbName}: e2e databases must end with _e2e`);
  const serverDir = path.resolve(process.env.SERVER_DIR ?? '../personalearn-server');
  const script = `
import asyncio, sys
from pymongo import AsyncMongoClient
from app.core.config import get_settings
async def main():
    client = AsyncMongoClient(get_settings().mongo_uri.get_secret_value())
    await client.drop_database(sys.argv[1])
    await client.close()
asyncio.run(main())
`;
  execFileSync(process.env.PYTHON ?? 'python3', ['-c', script, dbName], { cwd: serverDir, stdio: 'inherit' });
}
