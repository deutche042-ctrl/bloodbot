const TOKEN_URL = 'https://platform.claude.com/v1/oauth/token'
const CLIENT_ID = '9d1c250a-e61b-44d9-88ed-5944d1962f5e'
const REDIRECT_URI = 'https://platform.claude.com/oauth/code/callback'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  try {
    const { code, state, verifier } = req.body || {}
    if (!code || !verifier) {
      return res.status(400).json({ error: 'Missing code or verifier.' })
    }
    const resp = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: CLIENT_ID,
        code,
        state: state || verifier,
        redirect_uri: REDIRECT_URI,
        code_verifier: verifier,
      }),
    })
    const body = await resp.json().catch(() => ({}))
    if (!resp.ok) {
      return res.status(resp.status).json({ error: body?.error_description || body?.error || `HTTP ${resp.status}` })
    }
    return res.status(200).json({
      access_token: body.access_token,
      refresh_token: body.refresh_token,
      expires_in: body.expires_in,
    })
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Exchange failed' })
  }
}
