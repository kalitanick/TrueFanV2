// Spotify's iFrame API for the embed player. Docs (checked 2026-12-20):
// https://developer.spotify.com/documentation/embeds/references/iframe-api
// Lets us load a track into one embed and start it from a click, without reloading the iframe.

export interface EmbedController {
  /** Loads a Spotify URI or URL. Recommended over loadUri for new code. */
  loadEntity(uriOrUrl: string, preferVideo?: boolean, startAt?: number): void
  play(): void
  pause(): void
  /** Resumes if paused; starts playback if it never started. */
  resume(): void
  togglePlay(): void
  destroy(): void
  addListener(event: 'ready', handler: () => void): void
  addListener(event: 'playback_started', handler: (e: { data: { playingURI: string } }) => void): void
}

interface IFrameAPI {
  createController(
    element: HTMLElement, // replaced by the embed's iframe
    options: { uri?: string; url?: string; width?: number | string; height?: number | string },
    callback: (controller: EmbedController) => void,
  ): void
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: IFrameAPI) => void
  }
}

const SCRIPT_URL = 'https://open.spotify.com/embed/iframe-api/v1'
let apiPromise: Promise<IFrameAPI> | null = null

/** Loads the API script once per page. Rejects (and allows a retry) if the script fails. */
export function loadEmbedApi(): Promise<IFrameAPI> {
  apiPromise ??= new Promise<IFrameAPI>((resolve, reject) => {
    window.onSpotifyIframeApiReady = resolve
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onerror = () => {
      apiPromise = null
      script.remove()
      reject(new Error('Spotify iFrame API failed to load'))
    }
    document.body.appendChild(script)
  })
  return apiPromise
}
