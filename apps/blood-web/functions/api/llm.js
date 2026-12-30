// Stateless Cloudflare Pages Function — CORS relay for ChatGPT / Claude OAuth inference (stores nothing).

function decodeChatGptAccountId(authHeader) {
  try {
    const token = authHeader.replace(/^Bearer\s+/i, '').trim()
    const parts = token.split('.')
    if (parts.length < 2) return ''
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const payload = JSON.parse(atob(pad))
    return payload?.['https://api.openai.com/auth']?.chatgpt_account_id || ''
  } catch {
    return ''
  }
}

async function readCodexSse(resp) {
  if (!resp.body) return '(empty response)'
  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  const deltas = []
  let completed = ''
  let failedMsg = ''

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buf += decoder.decode(value, { stream: true })
      let nl
      while ((nl = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, nl).trim()
        buf = buf.slice(nl + 1)
        if (!line.startsWith('data:')) continue
        const dataStr = line.slice(5).trim()
        if (!dataStr || dataStr === '[DONE]') {
          await reader.cancel().catch(() => {})
          return deltas.join('') || completed || '(empty response)'
        }
        try {
          const ev = JSON.parse(dataStr)
          if (ev.type === 'response.output_text.delta' && typeof ev.delta === 'string') {
            deltas.push(ev.delta)
          } else if (ev.type === 'response.completed') {
            if (ev.response?.output) {
              completed = ev.response.output
                .flatMap(item => item.content || [])
                .filter(c => c.type === 'output_text' && c.text)
                .map(c => c.text)
                .join('\n')
            }
            await reader.cancel().catch(() => {})
            return deltas.join('') || completed || '(empty response)'
          } else if (ev.type === 'response.failed' || ev.type === 'error') {
            failedMsg = ev.response?.error?.message || ev.error?.message || ev.message || 'ChatGPT response failed'
            await reader.cancel().catch(() => {})
            throw new Error(failedMsg)
          }
        } catch (err) {
          if (failedMsg) throw err
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
  return deltas.join('') || completed || '(empty response)'
}

export async function onRequestPost({ request }) {
  try {
    const auth = request.headers.get('Authorization') || ''
    if (!auth.startsWith('Bearer ')) {
      return Response.json({ error: 'Missing Authorization header' }, { status: 401 })
    }
    const { provider, model, system, prompt } = await request.json()
    if (!prompt) {
      return Response.json({ error: 'Missing prompt' }, { status: 400 })
    }

    if (provider === 'claude') {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: auth,
          'anthropic-version': '2023-06-01',
          'anthropic-beta': 'oauth-2025-04-20',
        },
        body: JSON.stringify({
          model: model || 'claude-sonnet-5-6',
          max_tokens: 1024,
          system: system || 'You are a helpful assistant.',
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: AbortSignal.timeout(25000),
      })
      const data = await resp.json().catch(() => ({}))
      if (!resp.ok) {
        return Response.json({ error: data?.error?.message || `Claude HTTP ${resp.status}` }, { status: resp.status })
      }
      const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n')
      return Response.json({ text })
    }

    if (provider === 'chatgpt') {
      const accountId = decodeChatGptAccountId(auth)
      const headers = {
        'content-type': 'application/json',
        authorization: auth,
        'OpenAI-Beta': 'responses=experimental',
        originator: 'codex_cli_rs',
        'user-agent': 'codex_cli_rs/0.101.0',
        accept: 'text/event-stream',
      }
      if (accountId) headers['chatgpt-account-id'] = accountId

      const resp = await fetch('https://chatgpt.com/backend-api/codex/responses', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model || 'gpt-6-luna',
          instructions: system || 'You are a helpful assistant.',
          input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }] }],
          stream: true,
          store: false,
        }),
        signal: AbortSignal.timeout(25000),
      })
      if (!resp.ok) {
        const raw = await resp.text().catch(() => '')
        if (resp.status === 403 && raw.trim().startsWith('<')) {
          return Response.json({
            error: 'ChatGPT blocks requests from Cloudflare edge IPs. Use Sign in with Claude, or an OpenRouter / OpenAI / Anthropic API key here (or run Blood Bot natively).',
          }, { status: 403 })
        }
        let msg = `ChatGPT HTTP ${resp.status}`
        try {
          const err = JSON.parse(raw)
          msg = err?.error?.message || err?.detail || msg
        } catch {
          if (raw) msg = `${msg}: ${raw.slice(0, 140)}`
        }
        return Response.json({ error: msg }, { status: resp.status })
      }
      const text = await readCodexSse(resp)
      return Response.json({ text })
    }

    return Response.json({ error: 'Unsupported provider' }, { status: 400 })
  } catch (err) {
    return Response.json({ error: err?.message || 'LLM relay failed' }, { status: 500 })
  }
}
