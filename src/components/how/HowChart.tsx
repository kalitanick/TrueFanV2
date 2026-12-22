import { useRef } from 'react'
import { PROGRESS_MS, STEP_COLOR, STEPS, view, type Step } from './howChartModel'
import { useHowPlayback } from './useHowPlayback'
import styles from './HowChart.module.css'
import './howChart.css' // global keyframes (see the file for why)

/**
 * The animated chart and its four step buttons (design-how-it-works.md "The chart").
 * Static layout lives in HowChart.module.css; values that change per step or per bar are
 * inline styles, like the design source.
 */
export default function HowChart() {
  const section = useRef<HTMLElement>(null)
  const pb = useHowPlayback(section)
  const v = view(pb.st, pb.live)

  return (
    <section ref={section} className={styles.row} aria-label="How TrueFan picks your deep cuts">
      <div className={styles.panelWrap}>
        <div className={`tf-panel ${styles.panel}`} style={{ borderColor: v.edge, boxShadow: v.glow }}>
          <div className={styles.top}>
            <span className={`tf-num ${styles.num}`} style={{ animation: v.numAn, color: v.hue }}>
              {pb.num}
            </span>
            <span className={styles.unit}>{v.unit}</span>
            {v.chips.map((c) => (
              <span key={c.t} className={`tf-chip ${styles.chip}`} style={{ background: c.bg, animation: c.an }}>
                {c.t}
              </span>
            ))}
            {v.done && (
              <button type="button" className={styles.replay} onClick={pb.replay}>
                Replay
              </button>
            )}
          </div>

          <div className={styles.plot}>
            {/* Popularity axis: fixed through every step, decorative (the chart's aria-label covers it). */}
            <div aria-hidden="true" className={styles.axis}>
              <svg className={styles.arrow} width="12" height="9" viewBox="0 0 12 9">
                <path d="M6 0l6 9H0z" fill="#5A5568" />
              </svg>
              <span className={styles.axisFoot} />
              <span className={styles.high}>High</span>
              <span className={styles.axisTitle}>Popularity</span>
              <span className={`tf-num ${styles.low}`} style={{ color: v.lowC, fontWeight: v.lowW }}>
                Low
              </span>
            </div>
            <div role="img" aria-label={v.alt} className={styles.chart}>
              <div className={`tf-band ${styles.band}`} style={{ opacity: v.band }} />
              {/* Keyed by bar id so bars move between steps instead of remounting. */}
              {v.bars.map((b) => (
                <div
                  key={b.id}
                  className={`tf-bar ${styles.bar}`}
                  style={{
                    left: b.left,
                    width: b.w,
                    height: b.h,
                    boxShadow: b.sh,
                    zIndex: Number(b.z),
                    backgroundColor: b.bg,
                    border: `1px solid ${b.bd}`,
                    opacity: b.op,
                    transitionDelay: b.dl,
                    animation: b.an,
                  }}
                />
              ))}
              {v.tags.map((g) => (
                <span key={g.key} className={`tf-tag ${styles.tag}`} style={{ left: g.left, bottom: g.bottom, animation: g.an }}>
                  {g.t}
                </span>
              ))}
              {v.fx.map((f) => (
                <span
                  key={f.key}
                  className={`tf-fx ${styles.fx}`}
                  style={{ left: f.left, bottom: f.bottom, width: f.w, height: f.h, background: f.bg, border: f.bd, borderRadius: f.r, animation: f.an }}
                />
              ))}
            </div>
          </div>

          <div className={styles.captions}>
            <span>Each bar represents one track</span>
          </div>
        </div>
      </div>

      <ol className={styles.steps}>
        {STEPS.map((s) => {
          const on = s.n === pb.st
          const c = on ? STEP_COLOR[pb.st - 1] : '#A9A4B4'
          return (
            <li key={s.n}>
              <button
                type="button"
                className={`tf-step ${styles.step}`}
                aria-pressed={on}
                onClick={() => pb.pick(s.n as Step)}
                style={{
                  opacity: on ? 1 : 0.72,
                  boxShadow: on ? `inset 0 0 0 2px ${c}` : 'inset 0 0 0 0 transparent',
                  backgroundColor: on ? `${c}24` : 'transparent',
                }}
              >
                <span className={styles.stepNum} style={{ color: c }}>
                  {s.n}
                </span>
                <span className={styles.stepText}>
                  <span className={styles.stepTitle}>{s.title}</span>
                  <span className={styles.stepBody}>{s.body}</span>
                </span>
                {on && pb.auto && (
                  // Remounts per step (key), so the fill animation starts over each time.
                  <span
                    key={pb.st}
                    className={`tf-prog ${styles.progress}`}
                    style={{ background: c, animation: `tf-p${pb.st} ${PROGRESS_MS[pb.st - 1]}ms linear` }}
                  />
                )}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
