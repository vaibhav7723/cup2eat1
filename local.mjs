import EmbeddedPostgres from 'embedded-postgres'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
mkdirSync('.local', { recursive: true })
const key = '.local/dbpass'
if (!existsSync(key)) writeFileSync(key, randomBytes(24).toString('hex'), { mode: 0o600 })
const password = readFileSync(key, 'utf8')
const secret = '.local/session'
if (!existsSync(secret)) writeFileSync(secret, randomBytes(36).toString('hex'), { mode: 0o600 })
process.env.SESSION_SECRET ||= readFileSync(secret, 'utf8')
const pg = new EmbeddedPostgres({
  databaseDir: process.cwd() + '/.local/db',
  user: 'postgres',
  password,
  port: 55484,
  persistent: true,
  autoRehydrateSymlinks: true,
  initdbFlags: ['--auth-host=scram-sha-256'],
})
if (!existsSync('.local/db/PG_VERSION')) await pg.initialise()
await pg.start()
const api = spawn(
  '.venv/bin/python',
  ['-m', 'uvicorn', 'backend.main:app', '--reload', '--reload-dir', 'backend', '--port', '8042'],
  {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: 'postgresql+psycopg://postgres:' + password + '@127.0.0.1:55484/postgres' },
  },
)
api.on('exit', async () => {
  await pg.stop()
  process.exit()
})
