const DEVICE_TOKEN_URL = 'https://auth.openai.com/api/accounts/deviceauth/token'
const TOKEN_URL = 'https://auth.openai.com/oauth/token'
const REDIRECT_URI = 'https://auth.openai.com/deviceauth/callback'
const CLIENT_ID = 'app_EMoamEEZ73f0CkXaXp7hrann'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  try {
    const { device_auth_id, user_code } = req.body || {}
    if (!device_auth_id || !user_code) {
      return res.status(400).json({ status: 'error', error: 'Missing device_auth_id or user_code' })
    }
    const pollResp = await fetch(DEVICE_TOKEN_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ device_auth_id, user_code }),
    })
    if (pollResp.status === 403 || pollResp.status === 404) {
      return res.status(200).json({ status: 'pending' })
    }
    const pollBody = await pollResp.json().catch(() => ({}))
    if (!pollResp.ok) {
      const code = pollBody?.error?.code || pollBody?.error
      if (code === 'authorization_pending' || code === 'slow_down') {
        return res.status(200).json({ status: 'pending' })
      }
      return res.status(200).json({ status: 'error', error: pollBody?.error?.message || `Poll HTTP ${pollResp.status}` })
    }
    if (!pollBody.authorization_code || !pollBody.code_verifier) {
      return res.status(200).json({ status: 'pending' })
    }
    const form = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: CLIENT_ID,
      code: pollBody.authorization_code,
      code_verifier: pollBody.code_verifier,
      redirect_uri: REDIRECT_URI,
    })
    const tokResp = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    })
    const tokBody = await tokResp.json().catch(() => ({}))
    if (!tokResp.ok || !tokBody.access_token) {
      return res.status(200).json({ status: 'error', error: tokBody?.error_description || `Token HTTP ${tokResp.status}` })
    }
    return res.status(200).json({
      status: 'complete',
      access_token: tokBody.access_token,
      refresh_token: tokBody.refresh_token,
      expires_in: tokBody.expires_in,
    })
  } catch (err) {
    return res.status(500).json({ status: 'error', error: err?.message || 'Poll failed' })
  }
}
