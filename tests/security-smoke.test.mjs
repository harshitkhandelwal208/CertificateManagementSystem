import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const base = new URL(process.env.SECURITY_SMOKE_URL || 'http://localhost:3301')
assert.ok(['http:', 'https:'].includes(base.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname),
  'Run this test against a disposable local deployment.')
const origin = process.env.SECURITY_SMOKE_ORIGIN || base.origin
const email = process.env.SECURITY_SMOKE_EMAIL
const password = process.env.SECURITY_SMOKE_PASSWORD
assert.ok(email && password, 'Set SECURITY_SMOKE_EMAIL and SECURITY_SMOKE_PASSWORD to test credentials.')

const doRequest = (path, init = {}) => fetch(new URL(path, base), {
  redirect: 'manual',
  signal: AbortSignal.timeout(30000),
  ...init,
})

function post(path, body, cookie, requestOrigin = origin) {
  const headers = { 'Content-Type': 'application/json', Origin: requestOrigin, 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' }
  if (cookie) headers.Cookie = cookie
  return doRequest(path, { method: 'POST', headers, body: JSON.stringify(body) })
}

test('protects staff records, validates uploads, and signs, verifies and revokes a certificate', async () => {
  const health = await doRequest('/api/health')
  assert.equal(health.status, 200)
  assert.match(health.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
  for (const path of ['/api/events', '/api/certificates', '/api/templates/download?templateKey=example']) {
    assert.equal((await doRequest(path)).status, 401, path)
  }
  assert.equal((await doRequest('/events')).status, 307)
  assert.equal((await post('/api/auth/login', { email, password }, undefined, 'https://different-origin.invalid')).status, 403)
  assert.equal((await post('/api/auth/login', { email, password: 'incorrect test password' })).status, 401)

  const login = await post('/api/auth/login', { email, password })
  assert.equal(login.status, 200)
  const cookieHeader = login.headers.get('set-cookie')
  assert.match(cookieHeader, /\bHttpOnly\b/i)
  assert.match(cookieHeader, /\bSameSite=Lax\b/i)
  if (origin.startsWith('https:')) assert.match(cookieHeader, /\bSecure\b/i)
  const cookie = cookieHeader.split(';')[0]

  try {
    const events = await doRequest('/api/events', { headers: { Cookie: cookie } })
    assert.equal(events.status, 200)
    assert.match(events.headers.get('cache-control'), /no-store/)
    assert.equal((await post('/api/events', {}, cookie, 'https://different-origin.invalid')).status, 403)

    const key = `draft-${randomUUID()}`
    const resource = '/api/templates/upload'
    const form = new FormData()
    form.set('templateKey', key)
    form.set('file', new Blob(['Invalid PDF']), 'invalid.pdf')
    assert.equal((await doRequest(resource, { method: 'POST', headers: { Cookie: cookie, Origin: origin }, body: form })).status, 400)

    form.set('file', new Blob([new Uint8Array(11 * 1024 * 1024)]), 'oversize.pdf')
    assert.equal((await doRequest(resource, { method: 'POST', headers: { Cookie: cookie, Origin: origin }, body: form })).status, 413)

    const artwork = await readFile(new URL('../lib/server/assets/coastal-care-5.pdf', import.meta.url))
    form.set('file', new Blob([artwork], { type: 'application/pdf' }), 'coastal-care-5.pdf')
    assert.equal((await doRequest(resource, { method: 'POST', headers: { Cookie: cookie, Origin: origin }, body: form })).status, 200)

    const template = await post('/api/templates/coastal-care', { templateKey: key }, cookie)
    assert.equal(template.status, 200)
    assert.deepEqual(Buffer.from(await template.arrayBuffer()), artwork)
    const layoutResponse = await doRequest(`/api/templates/layout?templateKey=${key}`, { headers: { Cookie: cookie } })
    assert.equal(layoutResponse.status, 200)
    const layout = await layoutResponse.json()
    const eventId = `security-check-${randomUUID()}`
    const eventName = 'Coastal Care 5.0 (disposable security test)'
    const created = await post('/api/events', { eventId, eventName, templateId: `custom-${key}` }, cookie)
    assert.equal(created.status, 201)
    const { templateId } = await created.json()
    const issuance = await post('/api/issue', { eventId, eventName, templateId, layout, fullName: 'Alex Morgan QA' }, cookie)
    assert.equal(issuance.status, 200)
    const { publicId } = await issuance.json()
    assert.match(publicId, /^[a-f0-9]{32}$/)

    const publicPage = await doRequest(`/verify/${publicId}`)
    assert.equal(publicPage.status, 200)
    assert.match(await publicPage.text(), /Certificate verified/)
    const downloadUrl = `/api/certificates/${publicId}/download`
    const file = await doRequest(downloadUrl)
    assert.equal(file.status, 200)
    assert.match(file.headers.get('content-disposition'), /^attachment;/)
    assert.match(Buffer.from(await file.arrayBuffer()).subarray(0, 5).toString(), /^%PDF-/)
    assert.equal((await doRequest(`/api/certificates/${publicId}`)).status, 401)

    const batch = await post('/api/issue/batch', {
      eventId, eventName, templateId, layout,
      recipients: [{ name: 'Taylor Morgan QA' }, { name: 'Aditi Devika Priyadarshini Ramanathan QA' }],
    }, cookie)
    assert.equal(batch.status, 200)
    const results = await batch.json()
    assert.equal(results.length, 2)
    for (const result of results) {
      assert.equal(result.success, true)
      const verification = await doRequest(result.data.verifyPath)
      assert.match(await verification.text(), /Certificate verified/)
    }

    assert.equal((await post(`/api/certificates/${publicId}/revoke`, { reason: 'Completed disposable test' }, cookie)).status, 200)
    const revoked = await doRequest(`/verify/${publicId}`)
    assert.match(await revoked.text(), /Certificate revoked/)
    assert.equal((await doRequest(downloadUrl)).status, 404)
  } finally {
    assert.equal((await post('/api/auth/logout', {}, cookie)).status, 204)
  }
  assert.equal((await doRequest('/api/events', { headers: { Cookie: cookie } })).status, 401)
})
