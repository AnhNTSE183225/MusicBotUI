import { useMemo, useState, type ReactNode } from 'react'
import { Link2, MapPin, Volume2 } from 'lucide-react'
import type { EventLocation, RsvpStatus, ServerMember } from '@/lib/schedule'

export function StatusDot({ status }: { status: RsvpStatus | null }) {
  const cls = status === 'accepted'
    ? 'is-accepted'
    : status === 'declined'
      ? 'is-declined'
      : status === 'tentative'
        ? 'is-tentative'
        : 'is-pending'
  return <span className={`rsvp-dot ${cls}`} aria-hidden="true" />
}

export function CreatorAvatar({
  name,
  avatar,
  id,
  size = 16,
}: {
  name: string
  avatar?: string | null
  id?: string
  size?: number
}) {
  const [imgError, setImgError] = useState(false)
  const avatarUrl = useMemo(() => {
    if (!avatar) return null
    if (/^https?:\/\//i.test(avatar)) return avatar
    if (id) return `https://cdn.discordapp.com/avatars/${id}/${avatar}.png?size=64`
    return null
  }, [avatar, id])

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        onError={() => setImgError(true)}
        className="rounded-full object-cover shrink-0 border border-white/10 inline-block"
        style={{ width: size, height: size }}
      />
    )
  }

  const initial = (name || '?')[0].toUpperCase()
  return (
    <span
      className="rounded-full bg-primary/20 text-primary font-bold inline-flex items-center justify-center shrink-0 text-[9px] uppercase border border-primary/30"
      style={{ width: size, height: size }}
    >
      {initial}
    </span>
  )
}

export function LocationLabel({ location }: { location: EventLocation | null }) {
  if (!location) return null
  if (location.kind === 'discord') {
    return (
      <span className="inline-flex items-center gap-1 min-w-0">
        <Volume2 size={12} className="shrink-0 text-primary" />
        <span className="truncate">#{location.channelName}</span>
      </span>
    )
  }
  if (location.kind === 'address') {
    return (
      <span className="inline-flex items-center gap-1 min-w-0">
        <MapPin size={12} className="shrink-0 text-primary" />
        <span className="truncate">{location.address}</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 min-w-0">
      <Link2 size={12} className="shrink-0 text-primary" />
      <span className="truncate">{location.url?.replace(/^https?:\/\//, '')}</span>
    </span>
  )
}

export function Avatar({ m, size = 22 }: { m: ServerMember; size?: number }) {
  return m.avatar
    ? <img src={m.avatar} alt="" className="rounded-full object-cover inline-block shrink-0 shadow-xs" style={{ width: size, height: size }} />
    : <span className="rounded-full bg-muted inline-grid place-items-center shrink-0 text-[11px] font-semibold" style={{ width: size, height: size }}>{(m.name || 'U')[0]}</span>
}

export function RsvpButton({
  active,
  disabled,
  onClick,
  icon,
  label,
  tone,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  icon: ReactNode
  label: string
  tone: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`rsvp-btn ${tone} ${active ? 'is-active' : ''}`}
    >
      {icon}
      {label}
    </button>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold text-foreground/90">{label}</label>
      {children}
    </div>
  )
}
