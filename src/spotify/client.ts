import { spotifyGet } from './api'

export interface ClientStats {
  calls: Record<string, number> // per endpoint label, e.g. "/tracks"
  retries: { status: number; waitMs: number }[]
}

/**
 * Spotify GETs with a concurrency cap (at most `concurrency` requests in flight)
 * and per-endpoint call counts, for logging.
 */
export class SpotifyClient {
  readonly stats: ClientStats = { calls: {}, retries: [] }
  private active = 0
  private waiting: (() => void)[] = []

  private readonly concurrency: number

  constructor(concurrency: number) {
    this.concurrency = concurrency
  }

  /** `label` names the endpoint in stats (paths contain IDs, so they can't be used directly). */
  async get<T>(label: string, path: string, params?: Record<string, string | number>): Promise<T> {
    await this.acquire()
    try {
      this.stats.calls[label] = (this.stats.calls[label] ?? 0) + 1
      const query = params ? `?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}` : ''
      return await spotifyGet<T>(`${path}${query}`, undefined, (status, waitMs) =>
        this.stats.retries.push({ status, waitMs }),
      )
    } finally {
      this.release()
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.concurrency) {
      this.active++
      return Promise.resolve()
    }
    return new Promise((resolve) => this.waiting.push(resolve))
  }

  private release() {
    const next = this.waiting.shift()
    if (next) next() // hand the slot straight to the next request
    else this.active--
  }
}
