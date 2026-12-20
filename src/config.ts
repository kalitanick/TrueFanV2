// Spotify app settings. Values come from .env.local (see .env.example).
export const clientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string
export const redirectUri = import.meta.env.VITE_SPOTIFY_REDIRECT_URI as string

export const authEndpoint = 'https://accounts.spotify.com/authorize'
export const tokenEndpoint = 'https://accounts.spotify.com/api/token'
export const apiBase = 'https://api.spotify.com/v1'

// Requested at login so playlist creation later needs no second consent (decided 2026-12-20).
export const scopes = ['playlist-modify-private', 'playlist-modify-public']

if (!clientId || !redirectUri) {
  console.error('Missing VITE_SPOTIFY_CLIENT_ID or VITE_SPOTIFY_REDIRECT_URI. See .env.example.')
}
