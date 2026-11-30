// Password gate in front of the static site (Cloudflare Workers).
//
// Every request runs through here first (wrangler.jsonc: run_worker_first).
// Visitors without the access cookie get the landing page (gate.html) and can
// reach only what that page needs; everything else — index.html with the case
// studies, /projects/*, /about/* — is served only after the password is entered.
//
// The password is never stored in the repo, only its SHA-256. To change it,
// either set a SITE_PASSWORD secret (`npx wrangler secret put SITE_PASSWORD`),
// which takes precedence, or replace PASSWORD_SHA256 below with
//   node -e "console.log(require('crypto').createHash('sha256').update('new-password').digest('hex'))"
const PASSWORD_SHA256 = 'dcfca7ed3941004490c77f13de31bf8921639985960c58e627c4a16c6c8ad22d'

const COOKIE = 'lm_access'
const MAX_AGE = 60 * 60 * 24 * 30 // 30 days
// reachable without the password: the gate's own bundles and fonts, the
// public resume, and the social/robots files
const PUBLIC = [/^\/assets\//, /^\/fonts\//, /^\/resume\.pdf$/, /^\/og\.png$/, /^\/robots\.txt$/]

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
// compare without leaking where two strings first differ
function same(a, b) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
const expectedHash = async (env) => (env.SITE_PASSWORD ? sha256(env.SITE_PASSWORD) : PASSWORD_SHA256)
// the cookie holds a value derived from the password hash, so changing the
// password signs everyone out
const tokenFor = (hash) => sha256(`${hash}|access-v1`)

function cookieValue(request) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`))
  return m ? m[1] : ''
}

async function gatePage(env, url) {
  let res = await env.ASSETS.fetch(new Request(new URL('/gate.html', url)))
  // the assets layer may redirect /gate.html to its extensionless form
  if (res.status >= 300 && res.status < 400 && res.headers.get('Location')) {
    res = await env.ASSETS.fetch(new Request(new URL(res.headers.get('Location'), url)))
  }
  return new Response(res.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const hash = await expectedHash(env)
    const token = await tokenFor(hash)

    if (url.pathname === '/__unlock') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
      let password = ''
      try { password = String((await request.json()).password || '') } catch { /* empty body */ }
      if (same(await sha256(password), hash)) {
        return new Response(null, {
          status: 204,
          headers: {
            'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
            'Cache-Control': 'no-store',
          },
        })
      }
      await new Promise((r) => setTimeout(r, 400)) // slow down guessing
      return new Response('Incorrect password', { status: 401, headers: { 'Cache-Control': 'no-store' } })
    }

    if (url.pathname === '/__lock') {
      return new Response(null, {
        status: 302,
        headers: { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` },
      })
    }

    const authed = same(cookieValue(request), token)
    if (authed || PUBLIC.some((re) => re.test(url.pathname))) {
      const res = await env.ASSETS.fetch(request)
      if (!authed) return res
      // signed-in pages must not be cached where a signed-out visitor could get them
      const out = new Response(res.body, res)
      out.headers.set('Cache-Control', 'private, no-cache')
      return out
    }

    // signed out: the landing page lives at "/" (its asset paths are relative)
    const wantsPage = request.method === 'GET' && (request.headers.get('Accept') || '').includes('text/html')
    if (wantsPage) {
      if (url.pathname !== '/') return Response.redirect(new URL('/', url), 302)
      return gatePage(env, url)
    }
    return new Response('Password required', { status: 401, headers: { 'Cache-Control': 'no-store' } })
  },
}
