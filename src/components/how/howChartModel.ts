/*
 * The How it works chart: made-up data and what every bar looks like in each step.
 * Ported line for line from data() and view() in
 * TrueFanV2Docs/design/source/HowItWorks.dc.html, so the motion matches the design.
 * Keyframe names refer to ./howChart.css.
 */

export type Step = 1 | 2 | 3 | 4

interface Bar {
  id: number
  k: 'song' | 'ver' | 'junk' // a song, an extra version of song `p`, or a filtered track
  p?: number // for versions: the id of their main song (one of the first 5 songs)
  h: number // height, % of the chart
  o: number // position among all 56 (steps 1–2)
  s?: number // position among the 32 songs (step 3)
  rank?: number // popularity rank among songs, 0 = least popular (step 4)
}

export const STEP_COLOR = ['#F4F1EA', '#FF8A5C', '#B794FF', '#1ED760'] as const
export const STEP_NUM = [56, 44, 32, 10] as const
/** How long each step plays before the next one starts automatically. */
export const STEP_MS = [2900, 3200, 3800] as const
/** Progress line length per step (step 4 has no next step; 3.3s is the design's value). */
export const PROGRESS_MS = [2900, 3200, 3800, 3300] as const
/** How long the number takes to count. */
export const COUNT_MS = [1300, 1200, 1600, 1700] as const

export const STEPS = [
  { n: 1, title: 'Grab everything', body: 'Every album and single by the artist.' },
  { n: 2, title: 'Filter down results', body: 'Skits, commentary, live takes and remixes sit this one out.' },
  { n: 3, title: 'Combine duplicate song releases', body: 'Different versions become one song.' },
  { n: 4, title: 'Keep the bottom ten', body: 'The least popular songs left are your deep cuts.' },
] as const

/** 56 bars: 32 songs, 12 versions of 5 of them, 12 filtered tracks. Seeded, so it's the same every visit. */
function makeData(): Bar[] {
  let s = 11
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const a: Bar[] = []
  for (let i = 0; i < 32; i++) a.push({ id: i, k: 'song', h: i < 5 ? 72 + r() * 24 : 6 + Math.pow(r(), 1.3) * 74, o: 0 })
  ;[3, 3, 2, 2, 2].forEach((c, p) => {
    for (let j = 0; j < c; j++) a.push({ id: a.length, k: 'ver', p, h: 5 + r() * 22, o: 0 })
  })
  for (let i = 0; i < 12; i++) a.push({ id: a.length, k: 'junk', h: 4 + r() * 16, o: 0 })
  const o = a
    .map((b) => [r(), b] as const)
    .sort((x, y) => x[0] - y[0])
    .map((x) => x[1])
  o.forEach((b, i) => {
    b.o = i
  })
  a.filter((b) => b.k === 'song')
    .sort((x, y) => x.o - y.o)
    .forEach((b, i) => {
      b.s = i
    })
  a.filter((b) => b.k === 'song')
    .sort((x, y) => x.h - y.h)
    .forEach((b, i) => {
      b.rank = i
    })
  return a
}

const DATA = makeData()

export interface BarView {
  id: number
  left: string
  w: string
  h: string
  bg: string
  bd: string
  op: string
  sh: string
  z: string
  dl: string
  an: string
}
export interface TagView {
  key: number
  left: string
  bottom: string
  t: string
  an: string
}
export interface FxView {
  key: number
  left: string
  bottom: string
  w: string
  h: string
  bg: string
  bd: string
  r: string
  an: string
}

/** Everything the chart draws for a step. `live` = playing its animation (else the resting state). */
export function view(st: Step, live: boolean) {
  const a = DATA
  const hue = STEP_COLOR[st - 1]
  const slot = (n: number) => (n / 32) * 100 + 0.6
  const at = (b: Bar) => (st < 3 ? (b.o / 56) * 100 + 0.3 : slot(st === 3 ? b.s! : b.rank!))
  const ease = ' cubic-bezier(.3,.7,.3,1) '

  const bars: BarView[] = a.map((b) => {
    const song = b.k === 'song',
      star = song && b.id < 5,
      ten = song && b.rank! < 10
    let left = at(b.k === 'ver' && st >= 3 ? a[b.p!] : b),
      bg = '#B4AFBF',
      op = '1',
      sh = 'none',
      z = '1',
      dl = '0s',
      an = 'none'
    if (!song && st === 4) left = slot(b.o % 32)
    if (st === 2) bg = b.k === 'junk' ? hue : '#645F72'
    if (st === 3) bg = star || b.k === 'ver' ? hue : b.k === 'junk' ? '#FF8A5C' : '#57526A'
    if (st === 4) bg = ten ? hue : '#423D50'
    if ((st === 2 && b.k === 'junk') || (st === 3 && star)) {
      sh = '0 0 16px ' + hue + '80'
      z = '3'
    }
    if (st === 4 && ten) {
      sh = '0 0 18px ' + hue + '99'
      z = '3'
    }
    if (!song && st >= 3) {
      op = '0'
      z = '4'
    }
    if (live) {
      if (st === 1) an = 'tf-rise .7s' + ease + b.o * 20 + 'ms backwards'
      if (st === 2) {
        dl = b.o * 20 + 'ms'
        an = b.k === 'junk' ? 'tf-kick 1s ease-in-out ' + b.o * 20 + 'ms' : 'tf-dip .5s ease-out ' + b.o * 20 + 'ms'
      }
      if (st === 3) {
        const w = (b.o % 8) * 40
        dl = '450ms, 450ms, 0s, 0s, 0s, 0s'
        if (b.k === 'junk') an = (b.o % 2 ? 'tf-flingr' : 'tf-flingl') + ' .95s ease-in ' + w + 'ms backwards'
        else if (b.k === 'ver') {
          dl = 450 + w + 'ms, 450ms, 0s, 0s, 0s, 0s'
          an = 'tf-fold 1.4s ease-in-out ' + w + 'ms backwards'
        } else an = star ? 'tf-gulp .8s ease-out ' + (1400 + b.id * 110) + 'ms' : 'tf-slide .8s ease-in-out 450ms'
      }
      if (st === 4 && song) {
        const w = b.rank! * 24,
          c = ten ? 1500 + b.rank! * 90 + 'ms' : '1100ms'
        dl = w + 'ms, 0s, 0s, ' + c + ', ' + c + ', ' + c
        an = (b.rank! < 16 ? 'tf-leap' : 'tf-duck') + ' .85s ease-in-out ' + w + 'ms' + (ten ? ', tf-hop .85s ease-out ' + (1500 + b.rank! * 90) + 'ms' : '')
      }
    }
    return { id: b.id, left: left + '%', w: st < 3 ? '1.25%' : '2%', h: b.h + '%', bg, bd: bg, op, sh, z, dl, an }
  })

  const stars = a.slice(0, 5)
  const tags: TagView[] =
    st === 3
      ? stars.map((b, i) => ({
          key: i,
          left: at(b) + 1 + '%',
          bottom: 'calc(' + b.h + '% + 5px)',
          t: '\u00d7' + ([3, 3, 2, 2, 2][i] + 1),
          an: live ? 'tf-pop .55s ease-out ' + (1550 + i * 110) + 'ms backwards' : 'none',
        }))
      : []

  const dot = (key: number, o: Partial<FxView> & { left: string; bottom: string; w: string; h: string; an: string }): FxView => ({
    key,
    bd: '0',
    bg: 'transparent',
    r: '50%',
    ...o,
  })
  let fx: FxView[] = []
  if (live && st < 3)
    fx = [dot(0, { left: '0', bottom: '0', w: '14%', h: '100%', r: '0', bg: 'linear-gradient(to right, transparent, ' + hue + '55 92%, ' + hue + ' 93%)', an: 'tf-scan' + st + ' 1.3s linear' })]
  if (live && st === 3)
    fx = stars.map((b, i) => dot(i, { left: at(b) + 1 + '%', bottom: b.h + '%', w: '110px', h: '110px', bd: '4px solid ' + hue, an: 'tf-ring .75s ease-out ' + (1480 + i * 110) + 'ms' }))
  if (live && st === 4)
    for (let i = 0; i < 30; i++) {
      const n = i % 10
      fx.push(
        dot(i, {
          left: slot(n) + 0.6 + '%',
          bottom: '22%',
          w: i % 3 ? '6px' : '9px',
          h: i % 3 ? '6px' : '9px',
          bg: i % 3 === 1 ? '#F4F1EA' : hue,
          an: 'tf-s' + ((i * 7 + n) % 4) + ' .9s ease-out ' + (1780 + n * 90 + Math.floor(i / 10) * 60) + 'ms',
        }),
      )
    }

  const chips =
    st === 2 || st === 3
      ? [{ bg: hue, t: ['\u221212 filtered', '\u221212 combined'][st - 2], an: live ? 'tf-chip' + st + ' .5s ease-out ' + (st === 2 ? 900 : 1500) + 'ms backwards' : 'none' }]
      : []

  return {
    bars,
    tags,
    fx,
    chips,
    hue,
    band: st === 4 ? '1' : '0',
    edge: st === 1 ? '#3A3645' : hue + '99',
    glow: st === 1 ? '0 0 0 rgba(0, 0, 0, 0)' : '0 0 70px ' + hue + '2E',
    numAn: live ? 'tf-n' + st + ' .6s ease-out ' + [1100, 1000, 1500, 1500][st - 1] + 'ms' : 'none',
    done: live && st === 4,
    // "deep cuts" on this chart only; the results page keeps "deepest cuts" (Nick, 2026-12-21).
    unit: ['tracks', 'tracks', 'songs', 'deep cuts'][st - 1],
    // Popularity axis "Low" label: green and bold in step 4, to match the ten bars.
    lowC: st === 4 ? hue : '#A9A4B4',
    lowW: st === 4 ? 700 : 400,
    alt: [
      '56 tracks of mixed popularity',
      '12 tracks are taken out, leaving 44',
      'Versions of the same song are grouped, leaving 32 songs',
      'Songs sorted from least to most popular, with the ten lowest in green',
    ][st - 1],
  }
}
