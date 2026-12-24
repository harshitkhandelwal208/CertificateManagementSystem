// Run only against the disposable PostgreSQL container on port 55439.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')
const url = new URL(process.env.DATABASE_URL)
assert.equal(url.hostname, '127.0.0.1')
assert.equal(url.port, '55439')
assert.equal(url.pathname, '/certificate_security')
const resolve = Module._resolveFilename
Module._resolveFilename = function(name, ...args) {
  return resolve.call(this, name.startsWith('@/') ? path.join(process.cwd(), name.slice(2)) : name, ...args)
}
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
}).outputText, filename)
process.env.SESSION_SECRET = 'disposable-session-secret-only-for-security-tests'
process.env.ADMIN_EMAIL = 'security@example.invalid'
process.env.ADMIN_PASSWORD = 'disposable-test-password'
const { getDb } = require('../../lib/server/db.ts')
const session = require('../../lib/server/session.ts')
const { POST } = require('../../app/api/auth/login/route.ts')
const { withIssuanceSlot } = require('../../lib/server/issuance-limit.ts')
async function main() {
  await getDb().query('DELETE FROM auth_attempts')
  const login = (password, ip = '192.0.2.1') => POST(new Request('http://localhost/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost', 'x-forwarded-for': ip, 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password })
  }))
  for (let i = 0; i < 5; i++) assert.equal((await login('incorrect')).status, 401)
  assert.equal((await login('incorrect')).status, 429)
  assert.equal((await login(process.env.ADMIN_PASSWORD)).status, 429)
  const bot = (ip = '192.0.2.3') => POST(new Request('http://localhost/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost', 'x-forwarded-for': ip, 'user-agent': 'curl/8.5.0' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: 'incorrect' })
  }))
  for (let i = 0; i < 5; i++) assert.equal((await bot()).status, 403)
  assert.equal((await bot()).status, 429)
  assert.equal((await login(process.env.ADMIN_PASSWORD, '192.0.2.2')).status, 200)
  console.log('PASS: failed-login budget does not lock out valid credentials')
  const token = await session.createSession()
  assert.equal(await session.validSession(token), true)
  process.env.ADMIN_PASSWORD += '-rotated'
  assert.equal(await session.validSession(token), false)
  const fresh = await session.createSession()
  assert.equal(await session.validSession(fresh), true)
  await session.deleteSession(fresh)
  assert.equal(await session.validSession(fresh), false)
  console.log('PASS: credential rotation and logout reject old sessions')
  const external = await getDb().connect()
  await external.query('SELECT pg_advisory_lock(73421002)')
  await assert.rejects(withIssuanceSlot(async () => assert.fail('must not execute')), e => e.status === 429)
  await external.query('SELECT pg_advisory_unlock(73421002)')
  external.release()
  let unblock
  let entered
  const ready = new Promise(r => entered = r)
  const first = withIssuanceSlot(async () => { entered(); await new Promise(r => unblock = r) })
  await ready
  await assert.rejects(withIssuanceSlot(async () => {}), e => e.status === 429)
  unblock(); await first
  await assert.rejects(withIssuanceSlot(async () => { throw new Error('simulated issuer failure') }))
  assert.equal(await withIssuanceSlot(async () => 42), 42)
  console.log('PASS: database and process concurrency limits, failure recovery')
}
main().catch(e => { console.error(e); process.exitCode = 1 }).finally(() => getDb().end())
