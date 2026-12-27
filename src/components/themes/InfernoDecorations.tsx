import { memo, useEffect, useRef, useState } from 'react'
import { InfernoFireEngine, type FireIntensity } from '@/components/themes/InfernoFireEngine'

interface EmberSpec {
  left: string
  width: number
  height: number
  duration: string
  delay: string
  drift: string
  opacity: number
  tone: 'gold' | 'lava' | 'hot'
}

// Fixed deterministic pool of 28 compositor-only rising spark streaks (zero blur, zero SVG filters).
const RISING_EMBERS: readonly EmberSpec[] = [
  { left: '2%', width: 2, height: 10, duration: '7.5s', delay: '-1.2s', drift: '18px', opacity: 0.72, tone: 'hot' },
  { left: '5%', width: 2, height: 7, duration: '9.8s', delay: '-4.6s', drift: '-14px', opacity: 0.56, tone: 'lava' },
  { left: '8%', width: 3, height: 12, duration: '6.8s', delay: '-2.1s', drift: '22px', opacity: 0.68, tone: 'gold' },
  { left: '12%', width: 2, height: 8, duration: '11.2s', delay: '-7.3s', drift: '-18px', opacity: 0.48, tone: 'lava' },
  { left: '16%', width: 2, height: 6, duration: '8.6s', delay: '-0.8s', drift: '16px', opacity: 0.62, tone: 'gold' },
  { left: '21%', width: 2, height: 9, duration: '10.4s', delay: '-5.9s', drift: '-20px', opacity: 0.42, tone: 'lava' },
  { left: '27%', width: 2, height: 7, duration: '9.1s', delay: '-3.4s', drift: '14px', opacity: 0.46, tone: 'gold' },
  { left: '33%', width: 2, height: 6, duration: '12.0s', delay: '-8.2s', drift: '-12px', opacity: 0.36, tone: 'lava' },
  { left: '39%', width: 2, height: 8, duration: '8.4s', delay: '-1.9s', drift: '18px', opacity: 0.44, tone: 'gold' },
  { left: '45%', width: 2, height: 6, duration: '10.6s', delay: '-6.5s', drift: '-16px', opacity: 0.34, tone: 'lava' },
  { left: '51%', width: 2, height: 9, duration: '9.3s', delay: '-2.8s', drift: '20px', opacity: 0.42, tone: 'gold' },
  { left: '57%', width: 2, height: 7, duration: '11.5s', delay: '-9.1s', drift: '-14px', opacity: 0.38, tone: 'lava' },
  { left: '63%', width: 2, height: 8, duration: '8.9s', delay: '-4.1s', drift: '16px', opacity: 0.46, tone: 'hot' },
  { left: '69%', width: 2, height: 6, duration: '10.2s', delay: '-7.6s', drift: '-18px', opacity: 0.4, tone: 'lava' },
  { left: '75%', width: 2, height: 10, duration: '7.8s', delay: '-0.5s', drift: '22px', opacity: 0.56, tone: 'gold' },
  { left: '80%', width: 2, height: 7, duration: '9.4s', delay: '-5.3s', drift: '-16px', opacity: 0.62, tone: 'hot' },
  { left: '84%', width: 3, height: 11, duration: '6.9s', delay: '-3.0s', drift: '18px', opacity: 0.66, tone: 'gold' },
  { left: '88%', width: 2, height: 8, duration: '10.8s', delay: '-8.5s', drift: '-22px', opacity: 0.54, tone: 'lava' },
  { left: '92%', width: 2, height: 12, duration: '7.2s', delay: '-2.4s', drift: '16px', opacity: 0.72, tone: 'hot' },
  { left: '95%', width: 2, height: 7, duration: '9.0s', delay: '-6.1s', drift: '-14px', opacity: 0.6, tone: 'gold' },
  { left: '98%', width: 2, height: 9, duration: '8.1s', delay: '-1.6s', drift: '-18px', opacity: 0.68, tone: 'lava' },
  { left: '4%', width: 2, height: 6, duration: '11.8s', delay: '-9.4s', drift: '12px', opacity: 0.5, tone: 'gold' },
  { left: '14%', width: 2, height: 10, duration: '8.2s', delay: '-4.9s', drift: '-16px', opacity: 0.58, tone: 'hot' },
  { left: '24%', width: 2, height: 7, duration: '10.9s', delay: '-6.8s', drift: '14px', opacity: 0.4, tone: 'lava' },
  { left: '48%', width: 2, height: 7, duration: '12.4s', delay: '-10.2s', drift: '-12px', opacity: 0.34, tone: 'gold' },
  { left: '72%', width: 2, height: 8, duration: '8.8s', delay: '-3.7s', drift: '16px', opacity: 0.52, tone: 'lava' },
  { left: '86%', width: 2, height: 10, duration: '7.4s', delay: '-5.6s', drift: '-20px', opacity: 0.68, tone: 'hot' },
  { left: '94%', width: 2, height: 6, duration: '10.1s', delay: '-8.0s', drift: '14px', opacity: 0.58, tone: 'gold' },
]

const FRAME_INTERVAL_MS = 40 // ~25 FPS cinema flame cadence keeps --disable-gpu CPU load crisp & low.

function bindFireWallCanvas(canvas: HTMLCanvasElement, intensity: FireIntensity): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}

  const engine = new InfernoFireEngine(intensity)
  const reduceMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  let prefersReduced = Boolean(reduceMotionQuery?.matches)
  let rafId: number | null = null
  let lastTimestamp = 0

  const syncSize = () => {
    const rect = canvas.getBoundingClientRect()
    const cssW = Math.max(1, Math.round(rect.width || window.innerWidth))
    const cssH = Math.max(1, Math.round(rect.height || 140))
    if (canvas.width !== cssW || canvas.height !== cssH) {
      canvas.width = cssW
      canvas.height = cssH
    }
    engine.resize(cssW, cssH, ctx)
    engine.renderFrame(ctx, 0.04)
  }

  const stopLoop = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  const tick = (now: number) => {
    if (document.hidden || prefersReduced) {
      rafId = null
      return
    }
    if (now - lastTimestamp >= FRAME_INTERVAL_MS) {
      const dt = lastTimestamp > 0 ? (now - lastTimestamp) / 1000 : 0.033
      lastTimestamp = now
      engine.renderFrame(ctx, dt)
    }
    rafId = window.requestAnimationFrame(tick)
  }

  const startLoop = () => {
    if (rafId !== null || document.hidden || prefersReduced) return
    lastTimestamp = 0
    rafId = window.requestAnimationFrame(tick)
  }

  const onVisibility = () => {
    if (document.hidden) stopLoop()
    else startLoop()
  }

  const onMotionChange = (e: MediaQueryListEvent) => {
    prefersReduced = e.matches
    if (prefersReduced) {
      stopLoop()
      engine.renderFrame(ctx, 0.033)
    } else {
      startLoop()
    }
  }

  syncSize()
  startLoop()

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null
  ro?.observe(canvas)
  window.addEventListener('resize', syncSize)
  document.addEventListener('visibilitychange', onVisibility)
  reduceMotionQuery?.addEventListener?.('change', onMotionChange)

  return () => {
    stopLoop()
    ro?.disconnect()
    window.removeEventListener('resize', syncSize)
    document.removeEventListener('visibilitychange', onVisibility)
    reduceMotionQuery?.removeEventListener?.('change', onMotionChange)
  }
}

export const InfernoFireWall = memo(function InfernoFireWall({
  intensity = 'room',
}: {
  intensity?: FireIntensity
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined') return
    return bindFireWallCanvas(canvas, intensity)
  }, [intensity])

  return (
    <div
      className={`inferno-firewall${intensity === 'signin' ? ' is-signin' : ''}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="inferno-firewall-canvas" />
    </div>
  )
})

export const RisingEmbers = memo(function RisingEmbers() {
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
      className={`inferno-embers-layer${hidden ? ' is-paused' : ''}`}
      aria-hidden="true"
    >
      {RISING_EMBERS.map((e, i) => (
        <span
          key={i}
          className={`inferno-ember is-${e.tone}`}
          style={{
            left: e.left,
            width: `${e.width}px`,
            height: `${e.height}px`,
            opacity: e.opacity,
            animationDuration: e.duration,
            animationDelay: e.delay,
            ['--inferno-drift' as string]: e.drift,
          }}
        />
      ))}
    </div>
  )
})

export const MoltenCrackDivider = memo(function MoltenCrackDivider() {
  return (
    <div className="inferno-seam" aria-hidden="true">
      <div className="inferno-seam-core" />
      <div className="inferno-seam-pulse" />
    </div>
  )
})

export const ForgeRim = memo(function ForgeRim({
  variant = 'card',
}: {
  variant?: 'card' | 'modal'
}) {
  return (
    <span
      className={`inferno-forge-rim${variant === 'modal' ? ' is-modal' : ''}`}
      aria-hidden="true"
    />
  )
})

export const EmberGlowFooter = memo(function EmberGlowFooter() {
  return (
    <svg className="inferno-footer-glyph" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="infFooterFlame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#D9260E" />
          <stop offset="0.55" stopColor="#FF5A1F" />
          <stop offset="1" stopColor="#FFD166" />
        </linearGradient>
      </defs>
      <path
        d="M12.2 2.2C14.8 6.4 18.6 9.3 18.2 14.3C17.9 18.1 15.2 21.1 12 21.6C8.6 21.2 5.9 18.2 5.8 14.4C5.7 11.7 7.1 9.5 8.5 8C8.3 9.9 9.2 11 10.1 11.2C9.5 8.1 10.6 4.8 12.2 2.2Z"
        fill="url(#infFooterFlame)"
      />
      <path
        d="M12.1 10.5C13.6 12.5 14.6 14.1 14.4 16.3C14.2 18 13.2 19.2 12 19.5C10.8 19.2 9.8 18 9.7 16.3C9.6 14.7 10.7 12.8 12.1 10.5Z"
        fill="#FFF2BD"
      />
    </svg>
  )
})

export const InfernoCornerSigil = memo(function InfernoCornerSigil() {
  return (
    <svg className="inferno-corner-sigil" viewBox="0 0 40 32" aria-hidden="true">
      <path d="M5 28L13 12L20 22L27 10L35 28Z" fill="#2A110C" stroke="#FF5A1F" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M19.8 2C21.8 6 24.4 8.2 24 11.8C23.7 14.3 22 16 20 16.3C18 16 16.4 14.3 16.2 11.8C16 8.4 18.1 6.2 19.8 2Z" fill="#FFB23E" />
      <path d="M20 7.6C21 9.2 21.8 10.5 21.6 12.1C21.4 13.3 20.8 14.1 20 14.3C19.2 14.1 18.5 13.3 18.4 12.1C18.3 10.6 19.1 9.3 20 7.6Z" fill="#FFF2BD" />
    </svg>
  )
})

export const ForgedVinylRecord = memo(function ForgedVinylRecord() {
  return (
    <div className="inferno-vinyl-wrap" aria-hidden="true">
      <svg viewBox="0 0 160 160" className="w-full h-full">
        <defs>
          <radialGradient id="infVinylCore" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFF2BD" />
            <stop offset="0.38" stopColor="#FFB23E" />
            <stop offset="0.72" stopColor="#FF4D1F" />
            <stop offset="1" stopColor="#7A1308" />
          </radialGradient>
        </defs>
        <circle cx="80" cy="80" r="62" fill="#130907" stroke="#4D1E14" strokeWidth="2.5" />
        <circle cx="80" cy="80" r="50" fill="none" stroke="#2D120C" strokeWidth="1.4" />
        <circle cx="80" cy="80" r="39" fill="none" stroke="#451A10" strokeWidth="1.2" strokeDasharray="18 7 8 11" />
        <circle cx="80" cy="80" r="29" fill="none" stroke="#FF5A1F" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M28 52L46 61L54 71M132 106L112 96L103 87" fill="none" stroke="#FF5A1F" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="80" cy="80" r="21" fill="url(#infVinylCore)" />
        <circle cx="80" cy="80" r="6" fill="#0B0605" />
      </svg>
    </div>
  )
})

export const InfernoEmptyQueue = memo(function InfernoEmptyQueue() {
  return (
    <svg className="inferno-empty-art" viewBox="0 0 120 104" aria-hidden="true">
      <defs>
        <linearGradient id="infEmptyFlame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#B81D0A" />
          <stop offset="0.55" stopColor="#FF5A1F" />
          <stop offset="1" stopColor="#FFD166" />
        </linearGradient>
      </defs>
      <circle cx="52" cy="56" r="36" fill="#1B0D0A" stroke="#4E1F14" strokeWidth="2" />
      <circle cx="52" cy="56" r="26" fill="none" stroke="#36160E" strokeWidth="1.4" />
      <circle cx="52" cy="56" r="14" fill="#FF4D1F" fillOpacity="0.22" stroke="#FF5A1F" strokeWidth="1.6" />
      <circle cx="52" cy="56" r="4.5" fill="#0B0605" />
      <path d="M84 14C90 25 99 33 97 46C95 57 88 64 80 65C71 64 65 56 65 46C65 39 69 33 73 28C72 34 75 37 77 38C76 29 79 21 84 14Z" fill="url(#infEmptyFlame)" />
      <path d="M82.5 34C86.2 40 89 44.5 88.5 50.5C88 55 85 58 81.5 59C78 58 75 55 75 50.5C75 45.5 78.5 40.5 82.5 34Z" fill="#FFF2BD" />
    </svg>
  )
})
