import { memo, useEffect, useState } from 'react'

interface SnowFlakeSpec {
  left: string
  size: number
  duration: string
  delay: string
  drift: string
  opacity: number
}

// Fixed deterministic array of 36 lightweight CSS transform-only flakes (zero blur, zero emoji).
const SNOW_FLAKES: readonly SnowFlakeSpec[] = [
  { left: '2%', size: 4, duration: '14s', delay: '-2s', drift: '18px', opacity: 0.45 },
  { left: '6%', size: 6, duration: '18s', delay: '-7s', drift: '-22px', opacity: 0.35 },
  { left: '10%', size: 3, duration: '12s', delay: '-4s', drift: '14px', opacity: 0.5 },
  { left: '14%', size: 5, duration: '16s', delay: '-11s', drift: '-16px', opacity: 0.4 },
  { left: '18%', size: 3, duration: '13s', delay: '-1s', drift: '20px', opacity: 0.32 },
  { left: '22%', size: 7, duration: '21s', delay: '-9s', drift: '-24px', opacity: 0.28 },
  { left: '26%', size: 4, duration: '15s', delay: '-6s', drift: '12px', opacity: 0.44 },
  { left: '30%', size: 5, duration: '17s', delay: '-13s', drift: '-18px', opacity: 0.36 },
  { left: '34%', size: 3, duration: '11s', delay: '-3s', drift: '16px', opacity: 0.48 },
  { left: '38%', size: 6, duration: '19s', delay: '-10s', drift: '-20px', opacity: 0.3 },
  { left: '42%', size: 4, duration: '14s', delay: '-5s', drift: '22px', opacity: 0.42 },
  { left: '46%', size: 3, duration: '12s', delay: '-8s', drift: '-12px', opacity: 0.38 },
  { left: '50%', size: 5, duration: '16s', delay: '-2s', drift: '18px', opacity: 0.44 },
  { left: '54%', size: 4, duration: '15s', delay: '-12s', drift: '-16px', opacity: 0.35 },
  { left: '58%', size: 6, duration: '20s', delay: '-6s', drift: '20px', opacity: 0.28 },
  { left: '62%', size: 3, duration: '13s', delay: '-9s', drift: '-14px', opacity: 0.46 },
  { left: '66%', size: 5, duration: '17s', delay: '-1s', drift: '16px', opacity: 0.34 },
  { left: '70%', size: 4, duration: '14s', delay: '-14s', drift: '-22px', opacity: 0.4 },
  { left: '74%', size: 7, duration: '22s', delay: '-4s', drift: '24px', opacity: 0.26 },
  { left: '78%', size: 3, duration: '11s', delay: '-7s', drift: '-14px', opacity: 0.48 },
  { left: '82%', size: 5, duration: '16s', delay: '-11s', drift: '18px', opacity: 0.38 },
  { left: '86%', size: 4, duration: '13s', delay: '-3s', drift: '-18px', opacity: 0.42 },
  { left: '90%', size: 6, duration: '19s', delay: '-8s', drift: '20px', opacity: 0.32 },
  { left: '94%', size: 3, duration: '12s', delay: '-5s', drift: '-16px', opacity: 0.45 },
  { left: '97%', size: 5, duration: '17s', delay: '-10s', drift: '14px', opacity: 0.36 },
  { left: '4%', size: 3, duration: '15s', delay: '-12s', drift: '-12px', opacity: 0.3 },
  { left: '16%', size: 4, duration: '18s', delay: '-3s', drift: '22px', opacity: 0.34 },
  { left: '28%', size: 5, duration: '16s', delay: '-14s', drift: '-18px', opacity: 0.38 },
  { left: '40%', size: 3, duration: '13s', delay: '-6s', drift: '14px', opacity: 0.4 },
  { left: '52%', size: 6, duration: '20s', delay: '-11s', drift: '-20px', opacity: 0.27 },
  { left: '64%', size: 4, duration: '14s', delay: '-2s', drift: '18px', opacity: 0.38 },
  { left: '76%', size: 5, duration: '17s', delay: '-9s', drift: '-14px', opacity: 0.34 },
  { left: '88%', size: 3, duration: '12s', delay: '-4s', drift: '16px', opacity: 0.46 },
  { left: '20%', size: 4, duration: '19s', delay: '-15s', drift: '-20px', opacity: 0.3 },
  { left: '60%', size: 3, duration: '14s', delay: '-7s', drift: '12px', opacity: 0.42 },
  { left: '80%', size: 6, duration: '21s', delay: '-13s', drift: '-22px', opacity: 0.26 },
]

export const FallingSnow = memo(function FallingSnow() {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (typeof document === 'undefined') return
    const sync = () => setHidden(document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  return (
    <div
      className={`xmas-snow-layer${hidden ? ' is-paused' : ''}`}
      aria-hidden="true"
    >
      {SNOW_FLAKES.map((f, i) => (
        <span
          key={i}
          className="xmas-flake"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animationDuration: f.duration,
            animationDelay: f.delay,
            ['--xmas-drift' as string]: f.drift,
          }}
        />
      ))}
    </div>
  )
})

const GARLAND_BULBS = Array.from({ length: 14 }, (_, i) => {
  const tones = ['cran', 'gold', 'pine'] as const
  return {
    tone: tones[i % 3] ?? 'gold',
    offset: i % 2 === 0 ? 'mt-1.5' : 'mt-2.5',
    delay: `${(i * 0.45).toFixed(2)}s`,
  }
})

export const StringLightsGarland = memo(function StringLightsGarland() {
  return (
    <div className="xmas-garland" aria-hidden="true">
      <svg className="xmas-garland-wire" preserveAspectRatio="none" viewBox="0 0 100 14">
        <path
          d="M0 2Q6.25 12 12.5 2T25 2T37.5 2T50 2T62.5 2T75 2T87.5 2T100 2"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.65"
        />
      </svg>
      <div className="xmas-garland-bulbs">
        {GARLAND_BULBS.map((b, i) => (
          <span
            key={i}
            className={`xmas-bulb is-${b.tone} ${b.offset}`}
            style={{ animationDelay: b.delay }}
          />
        ))}
      </div>
    </div>
  )
})

export const SnowCap = memo(function SnowCap({
  drips = ['22%', '74%'],
  variant = 'card',
}: {
  drips?: readonly string[]
  variant?: 'card' | 'modal'
}) {
  const effectiveDrips = variant === 'modal' ? [] : drips
  return (
    <>
      <svg
        className={`xmas-snow-cap${variant === 'modal' ? ' is-modal' : ''}`}
        viewBox="0 0 400 18"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M6 12C12 4 36 2 62 5C90 8 112 1 146 3C180 5 204 8 236 3C268 -1 298 6 332 4C360 2 384 5 394 12C396 15 392 17 386 16C358 13 324 17 292 14C258 11 224 17 190 14C154 11 120 17 86 14C54 11 26 17 14 16C7 16 4 14 6 12Z"
          fill="#F5F2EA"
        />
      </svg>
      {effectiveDrips.map((left, i) => (
        <span
          key={left}
          className="xmas-drip"
          style={{ left, height: i % 2 === 0 ? '8px' : '5px' }}
          aria-hidden="true"
        />
      ))}
    </>
  )
})

export const SnowmanCorner = memo(function SnowmanCorner() {
  return (
    <svg className="xmas-snowman-corner" viewBox="0 0 48 64" aria-hidden="true">
      <circle cx="24" cy="50" r="13" fill="#F5F2EA" />
      <circle cx="24" cy="28" r="10" fill="#F5F2EA" />
      <rect x="15" y="4" width="18" height="13" rx="1.5" fill="#0B120F" />
      <rect x="11" y="16" width="26" height="3" rx="1.5" fill="#0B120F" />
      <rect x="15" y="13" width="18" height="2" fill="#C22F3F" />
      <circle cx="20" cy="27" r="1.4" fill="#0B120F" />
      <circle cx="28" cy="27" r="1.4" fill="#0B120F" />
      <path d="M24 30l6 2-6 1z" fill="#E98A3A" />
      <path d="M13 37h22l-2 4h-6l1 10h-5l-1-10H15z" fill="#C22F3F" />
    </svg>
  )
})

export const SnowmanFooter = memo(function SnowmanFooter() {
  return (
    <svg className="xmas-snowman-footer" viewBox="0 0 24 28" aria-hidden="true">
      <circle cx="12" cy="20" r="8" fill="#F5F2EA" />
      <circle cx="12" cy="9" r="6" fill="#F5F2EA" />
      <rect x="7" y="0" width="10" height="5" rx="1" fill="#0B120F" />
      <rect x="5" y="4" width="14" height="2" rx="1" fill="#0B120F" />
      <circle cx="10" cy="9" r="1" fill="#0B120F" />
      <circle cx="14" cy="9" r="1" fill="#0B120F" />
      <rect x="6" y="13" width="12" height="2.5" rx="1" fill="#C22F3F" />
    </svg>
  )
})

export const SnowmanSignIn = memo(function SnowmanSignIn() {
  return (
    <svg className="xmas-snowman-signin" viewBox="0 0 92 120" aria-hidden="true">
      <circle cx="46" cy="84" r="32" fill="#F5F2EA" />
      <circle cx="46" cy="40" r="21" fill="#F5F2EA" />
      <rect x="29" y="6" width="34" height="20" rx="2" fill="#0B120F" />
      <rect x="21" y="23" width="50" height="5" rx="2.5" fill="#0B120F" />
      <rect x="29" y="19" width="34" height="3.5" fill="#C22F3F" />
      <circle cx="38" cy="39" r="2.6" fill="#0D1A16" />
      <circle cx="54" cy="39" r="2.6" fill="#0D1A16" />
      <path d="M46 44l12 3-12 2.5z" fill="#E98A3A" />
      <rect x="22" y="56" width="48" height="9" rx="4.5" fill="#C22F3F" />
      <rect x="52" y="60" width="9" height="22" rx="3.5" fill="#C22F3F" />
      <circle cx="46" cy="79" r="2.5" fill="#0D1A16" />
      <circle cx="46" cy="91" r="2.5" fill="#0D1A16" />
    </svg>
  )
})

export const SnowmanEmptyQueue = memo(function SnowmanEmptyQueue() {
  return (
    <svg className="xmas-snowman-empty" viewBox="0 0 120 112" aria-hidden="true">
      <circle cx="48" cy="76" r="28" fill="#F5F2EA" />
      <circle cx="48" cy="36" r="19" fill="#F5F2EA" />
      <circle cx="41" cy="35" r="2.3" fill="#0D1A16" />
      <circle cx="55" cy="35" r="2.3" fill="#0D1A16" />
      <path d="M48 39l10 2.5-10 2z" fill="#E98A3A" />
      <rect x="28" y="50" width="40" height="7" rx="3.5" fill="#C22F3F" />
      <line x1="70" y1="68" x2="88" y2="50" stroke="#7B5538" strokeWidth="3.5" strokeLinecap="round" />
      <rect
        x="74"
        y="16"
        width="38"
        height="38"
        rx="8"
        fill="#14261F"
        stroke="#E9B949"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      <path
        d="M90 42V26l14-3v16"
        fill="none"
        stroke="#E9B949"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="87" cy="42" r="3.5" fill="#E9B949" />
      <circle cx="101" cy="39" r="3.5" fill="#E9B949" />
    </svg>
  )
})

export const HollySprig = memo(function HollySprig() {
  return (
    <svg className="xmas-holly" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M9 9C5 2 1 5 2 9c2-1 5 0 7 0zM9 9c4-7 8-4 7 0-2-1-5 0-7 0z" fill="#3F9A63" />
      <circle cx="9" cy="10.5" r="2.2" fill="#C22F3F" />
    </svg>
  )
})

export const WrappedRecordArt = memo(function WrappedRecordArt() {
  return (
    <div className="xmas-wrapped-record" aria-hidden="true">
      <svg viewBox="0 0 160 160" className="w-full h-full">
        <circle cx="80" cy="84" r="60" fill="#14261F" stroke="#24402F" strokeWidth="2" />
        <circle cx="80" cy="84" r="44" fill="none" stroke="#24402F" strokeWidth="1.5" />
        <circle cx="80" cy="84" r="30" fill="none" stroke="#24402F" strokeWidth="1" />
        <rect x="20" y="79" width="120" height="10" fill="#E9B949" opacity="0.9" />
        <rect x="75" y="24" width="10" height="120" fill="#E9B949" opacity="0.9" />
        <circle cx="80" cy="84" r="18" fill="#C22F3F" />
        <circle cx="80" cy="84" r="5" fill="#0D1A16" />
        <path
          d="M80 28 C64 8 44 20 62 30 C70 34 76 30 80 28 Z M80 28 C96 8 116 20 98 30 C90 34 84 30 80 28 Z"
          fill="none"
          stroke="#E9B949"
          strokeWidth="3.5"
        />
      </svg>
    </div>
  )
})
