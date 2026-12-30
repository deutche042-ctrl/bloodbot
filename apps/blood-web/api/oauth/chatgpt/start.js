const USER_CODE_URL = 'https://auth.openai.com/api/accounts/deviceauth/usercode'
const VERIFICATION_URI = 'https://auth.openai.com/codex/device'
const CLIENT_ID = 'app_EMoamEEZ73f0CkXaXp7hrann'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  try {
    const resp = await fetch(USER_CODE_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ client_id: CLIENT_ID }),
    })
    const body = await resp.json().catch(() => ({}))
    if (!resp.ok || !body.device_auth_id || !body.user_code) {
      return res.status(resp.status || 502).json({ error: body?.error?.message || `OpenAI device auth HTTP ${resp.status}` })
    }
    return res.status(200).json({
      device_auth_id: body.device_auth_id,
      user_code: body.user_code,
      interval: Number(body.interval) || 5,
      verification_uri: VERIFICATION_URI,
    })
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to start device sign-in' })
  }
}
