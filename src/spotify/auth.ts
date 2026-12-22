// Spotify Authorization Code with PKCE. Ported from V1's src/auth.js.
// See https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
import { MOCK } from './mock'
import { authEndpoint, clientId, redirectUri, scopes, tokenEndpoint } from '../config'

const VERIFIER_KEY = 'spotify_code_verifier'
const TOKEN_KEY = 'spotify_token'

interface StoredToken {
  accessToken: string
  refreshToken?: string
  expiresAt: number // epoch ms
}

// Random code_verifier (43-128 chars allowed).
function generateVerifier(length = 64): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const values = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(values, (v) => chars[v % chars.length]).join('')
}

// code_challenge = base64url(sha256(verifier))
async function generateChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

/** Step 1: send the user to Spotify's login page. */
export async function login(): Promise<void> {
  if (MOCK) {
    localStorage.removeItem('mock_logged_out')
    window.location.href = '/search'
    return
  }
  const verifier = generateVerifier()
  sessionStorage.setItem(VERIFIER_KEY, verifier)
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope: scopes.join(' '),
    code_challenge_method: 'S256',
    code_challenge: await generateChallenge(verifier),
  })
  window.location.href = `${authEndpoint}?${params}`
}

function getStoredToken(): StoredToken | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null')
  } catch {
    return null
  }
}

// Bumped by logout(). A token request that started before a logout must not save its
// result afterward, or the user would be logged back in (design session, 2026-12-22).
let session = 0

/** Exchanges a code or refresh token. Returns null if logout() ran while it was pending. */
async function requestToken(body: Record<string, string>): Promise<StoredToken | null> {
  const startedIn = session
  const res = await fetch(tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, ...body }),
  })
  if (session !== startedIn) return null
  if (!res.ok) throw new Error(`Spotify token request failed: ${res.status}`)
  const data = await res.json()
  if (session !== startedIn) return null
  const token: StoredToken = {
    accessToken: data.access_token,
    // Spotify may not return a new refresh token on refresh; keep the old one.
    refreshToken: data.refresh_token ?? getStoredToken()?.refreshToken,
    expiresAt: Date.now() + data.expires_in * 1000,
  }
  localStorage.setItem(TOKEN_KEY, JSON.stringify(token))
  return token
}

// Guards so a one-time code (or a refresh) is never sent twice at once.
// React StrictMode runs effects twice in dev, so this matters.
let pending: Promise<StoredToken | null> | null = null

function once(fn: () => Promise<StoredToken | null>): Promise<StoredToken | null> {
  if (pending) return pending
  const p = fn().finally(() => {
    if (pending === p) pending = null // logout() may already have dropped it
  })
  pending = p
  return p
}

/**
 * Step 2: returns a valid access token, or null if the user must log in.
 * Handles the ?code= redirect back from Spotify, and refreshes a token
 * that expires within a minute.
 */
export async function getAccessToken(): Promise<string | null> {
  if (MOCK) return localStorage.getItem('mock_logged_out') ? null : 'mock-token'
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const error = params.get('error')

  if (code || error) {
    // Clean the URL so a reload doesn't reuse the code.
    window.history.replaceState({}, document.title, window.location.pathname)
  }
  if (error) {
    console.warn('Spotify login error:', error)
    return null
  }
  if (code) {
    const verifier = sessionStorage.getItem(VERIFIER_KEY) ?? ''
    sessionStorage.removeItem(VERIFIER_KEY)
    const token = await once(() =>
      requestToken({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    )
    return token?.accessToken ?? null
  }
  if (pending) return (await pending)?.accessToken ?? null

  const stored = getStoredToken()
  if (!stored) return null
  if (stored.expiresAt - Date.now() > 60_000) return stored.accessToken
  if (!stored.refreshToken) return null
  try {
    const refreshToken = stored.refreshToken
    const token = await once(() => requestToken({ grant_type: 'refresh_token', refresh_token: refreshToken }))
    return token?.accessToken ?? null
  } catch (e) {
    console.warn(e)
    logout()
    return null
  }
}

/** Forget all tokens. TrueFan keeps no server-side data (Terms V.8). */
export function logout(): void {
  session++ // any token request still in flight now discards its result
  pending = null
  if (MOCK) localStorage.setItem('mock_logged_out', '1')
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(VERIFIER_KEY)
}
