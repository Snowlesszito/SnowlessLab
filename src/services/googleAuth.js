// src/services/googleAuth.js
const CLIENT_ID  = import.meta.env.VITE_GOOGLE_CLIENT_ID
const SCOPE      = 'https://www.googleapis.com/auth/yt-analytics.readonly'
const TOKEN_KEY  = 'gauth_token'
const EXP_KEY    = 'gauth_exp'

export function startOAuth() {
  const params = new URLSearchParams({
    client_id:     CLIENT_ID,
    redirect_uri:  window.location.origin,
    response_type: 'token',
    scope:         SCOPE,
    prompt:        'select_account',
  })
  window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params}`
}

export function extractTokenFromUrl() {
  const p = new URLSearchParams(window.location.hash.slice(1))
  const token = p.get('access_token')
  if (!token) return null
  const exp = Date.now() + parseInt(p.get('expires_in') || '3600') * 1000
  sessionStorage.setItem(TOKEN_KEY, token)
  sessionStorage.setItem(EXP_KEY, String(exp))
  history.replaceState(null, '', window.location.pathname)
  return token
}

export function getToken() {
  const token = sessionStorage.getItem(TOKEN_KEY)
  const exp   = parseInt(sessionStorage.getItem(EXP_KEY) || '0')
  return token && Date.now() < exp ? token : null
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(EXP_KEY)
}
