# TrueFan V2

Finds an artist's least popular Spotify tracks. Client-only: Vite + React + TypeScript.

## Setup

1. `cp .env.example .env.local` and fill in the Spotify Client ID.
2. `npm install`

## Commands

- `npm run dev`: dev server at http://127.0.0.1:3000 (must match the registered Spotify redirect URI).
- `npm run dev:mock`: same, with fake Spotify data and no login. For UI work.
- `npm run build`: type-check and build to `dist/`.
- `npm run lint`: lint with oxlint.
