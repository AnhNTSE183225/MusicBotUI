import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import {
  Check,
  Clock,
  ExternalLink,
  HelpCircle,
  Link2,
  Pencil,
  Repeat2,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  type EventLocation,
  type Occurrence,
  type RsvpScope,
  type RsvpStatus,
  type ServerMember,
  canManageEvent,
  describeRecurrence,
  getResponse,
  isInvited,
  summarizeResponses,
} from '@/lib/schedule'
import { LocationMapPreview, getCategoryMeta } from '@/components/ScheduleCustomPickers'
import { Avatar, RsvpButton } from '@/components/schedule/ScheduleShared'

const RESPONSE_TABS = [
  ['accepted', 'Accepted'],
  ['tentative', 'Maybe'],
  ['declined', 'Declined'],
  ['pending', 'No response'],
] as const

function EventLocationBlock({
  location,
  guildName,
  guildId,
}: {
  location: EventLocation
  guildName: string
  guildId: string | null
}) {
  return (
    <div className="detail-block">
      {location.kind === 'discord' && (
        <div className="flex items-center gap-2 text-sm">
          <Volume2 size={16} className="text-primary shrink-0" />
          <span>#{location.channelName} <span className="text-muted-foreground text-xs">in {guildName}</span></span>
          <a
            className="ml-auto text-xs text-primary font-medium inline-flex items-center gap-1 hover:underline"
            href={`https://discord.com/channels/${guildId}/${location.channelId}`}
            target="_blank"
            rel="noreferrer"
          >
            Open in Discord<ExternalLink size={11} />
          </a>
        </div>
      )}
      {location.kind === 'address' && location.address && <LocationMapPreview address={location.address} />}
      {location.kind === 'link' && location.url && (
        <a className="flex items-center gap-2 text-sm text-primary font-medium hover:underline" href={location.url} target="_blank" rel="noreferrer">
          <Link2 size={15} />
          <span className="truncate">{location.url}</span>
          <ExternalLink size={12} />
        </a>
      )}
    </div>
  )
}

function EventDetailsFooter({
  isOwner,
  hasRecurrence,
  confirmDelete,
  busy,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onEdit,
  onClose,
}: {
  isOwner: boolean
  hasRecurrence: boolean
  confirmDelete: boolean
  busy: boolean
  onRequestDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: (whole: boolean) => void
  onEdit: () => void
  onClose: () => void
}) {
  if (!isOwner) {
    return (
      <div className="px-6 py-3.5 border-t border-border/70 shrink-0 bg-card/95 backdrop-blur-md flex justify-end">
        <Button variant="outline" size="sm" className="text-xs" onClick={onClose}>Close</Button>
      </div>
    )
  }

  return (
    <div className="px-6 py-3.5 border-t border-border/70 shrink-0 bg-card/95 backdrop-blur-md flex items-center justify-between gap-3 flex-wrap">
      {!confirmDelete ? (
        <div className="flex items-center gap-2 w-full justify-between">
          <Button variant="ghost" size="sm" className="text-xs text-destructive hover:bg-destructive/10" onClick={onRequestDelete} disabled={busy}>
            <Trash2 size={13} className="mr-1" />Delete
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="text-xs" onClick={onEdit} disabled={busy}>
              <Pencil size={13} className="mr-1" />Edit{hasRecurrence ? ' series' : ''}
            </Button>
            <Button variant="ghost" size="sm" className="text-xs" onClick={onClose}>Close</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 w-full justify-between flex-wrap">
          <span className="text-xs font-semibold text-destructive">Delete {hasRecurrence ? 'which events?' : 'this event?'}</span>
          <div className="flex items-center gap-2">
            {hasRecurrence && (
              <Button variant="outline" size="sm" className="text-xs" disabled={busy} onClick={() => onConfirmDelete(false)}>
                Only this one
              </Button>
            )}
            <Button variant="destructive" size="sm" className="text-xs" disabled={busy} onClick={() => onConfirmDelete(true)}>
              {hasRecurrence ? 'Whole series' : 'Confirm delete'}
            </Button>
            <Button variant="ghost" size="sm" className="text-xs" disabled={busy} onClick={onCancelDelete}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  )
}

export function EventDetails({
  occ,
  userId,
  isAdmin,
  members,
  guildName,
  guildId,
  onClose,
  onEdit,
  onDelete,
  onRespond,
}: {
  occ: Occurrence
  userId: string
  isAdmin: boolean
  members: ServerMember[]
  guildName: string
  guildId: string | null
  onClose: () => void
  onEdit: () => void
  onDelete: (whole: boolean) => Promise<void>
  onRespond: (status: RsvpStatus, scope: RsvpScope) => Promise<void>
}) {
  const ev = occ.event
  const isOwner = canManageEvent(ev, userId, isAdmin)
  const invited = isInvited(ev, userId, members)
  const myStatus = getResponse(ev, occ.key, userId)
  const [scope, setScope] = useState<RsvpScope>('occurrence')
  const [tab, setTab] = useState<RsvpStatus | 'pending'>('accepted')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const groups = summarizeResponses(ev, occ.key, members)
  const organizer = members.find((m) => m.id === ev.organizerId)
  const catMeta = getCategoryMeta(ev.category, ev.title, ev.description)
  const CatIcon = catMeta.icon
  const totalInvited = groups.accepted.length + groups.tentative.length + groups.declined.length + groups.pending.length

  const handleRespond = async (s: RsvpStatus) => {
    setBusy(true)
    try {
      await onRespond(s, ev.recurrence ? scope : 'series')
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async (whole: boolean) => {
    setBusy(true)
    try {
      await onDelete(whole)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="schedule-dialog max-w-xl p-0 overflow-hidden flex flex-col max-h-[88vh] rounded-2xl border border-border bg-card shadow-2xl">
        {ev.imageUrl && (
          <div className="relative shrink-0">
            <img src={ev.imageUrl} alt="" className="w-full h-36 object-cover" />
          </div>
        )}

        <div className="px-6 py-4 border-b border-border/70 shrink-0 bg-card/90 backdrop-blur-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 flex-wrap">
              <CatIcon size={19} className="text-primary shrink-0" />
              <span className="truncate">{ev.title}</span>
              <span className="text-[11px] font-normal px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border shrink-0">
                {catMeta.label}
              </span>
            </DialogTitle>
            <DialogDescription className="flex flex-col gap-1 text-xs mt-1">
              <span className="flex items-center gap-1.5 font-medium">
                <Clock size={13} className="text-primary shrink-0" />
                {format(occ.start, 'EEEE, MMM d, yyyy')} · {format(occ.start, 'HH:mm')}–{format(occ.end, 'HH:mm')}
              </span>
              {ev.recurrence && (
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Repeat2 size={13} className="text-primary shrink-0" />
                  {describeRecurrence(ev.recurrence, parseISO(ev.start))}
                </span>
              )}
              {organizer && (
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Avatar m={organizer} size={15} />
                  Organized by {organizer.name}{ev.organizerId === userId && ' (you)'}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 custom-schedule-scrollbar">
          {ev.description && <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{ev.description}</p>}
          {ev.location && <EventLocationBlock location={ev.location} guildName={guildName} guildId={guildId} />}
          {ev.links && ev.links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {ev.links.map((l, i) => (
                <a key={i} href={l.url} target="_blank" rel="noreferrer" className="link-chip">
                  <Link2 size={12} />{l.label || l.url}
                </a>
              ))}
            </div>
          )}

          {invited && (
            <div className="detail-block flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold">Your response{myStatus ? `: ${myStatus}` : ''}</span>
                {ev.recurrence && (
                  <div className="schedule-seg" role="radiogroup" aria-label="Response applies to">
                    <button role="radio" aria-checked={scope === 'occurrence'} className={scope === 'occurrence' ? 'is-active' : ''} onClick={() => setScope('occurrence')}>This event</button>
                    <button role="radio" aria-checked={scope === 'series'} className={scope === 'series' ? 'is-active' : ''} onClick={() => setScope('series')}>All events in series</button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <RsvpButton active={myStatus === 'accepted'} disabled={busy} onClick={() => { void handleRespond('accepted') }} icon={<Check size={14} />} label="Accept" tone="is-accepted" />
                <RsvpButton active={myStatus === 'tentative'} disabled={busy} onClick={() => { void handleRespond('tentative') }} icon={<HelpCircle size={14} />} label="Maybe" tone="is-tentative" />
                <RsvpButton active={myStatus === 'declined'} disabled={busy} onClick={() => { void handleRespond('declined') }} icon={<X size={14} />} label="Decline" tone="is-declined" />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Users size={14} className="text-primary" />
              {ev.inviteEveryone ? `Everyone in ${guildName}` : `${totalInvited} invited`}
            </div>
            <div className="schedule-seg w-full" role="tablist" aria-label="Responses">
              {RESPONSE_TABS.map(([k, label]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={`flex-1 ${tab === k ? 'is-active' : ''}`} onClick={() => setTab(k)}>
                  {label} · {groups[k].length}
                </button>
              ))}
            </div>
            <ul className="flex flex-col gap-2 min-h-[32px]">
              {groups[tab].length === 0 && <li className="text-xs text-muted-foreground py-1">Nobody here yet.</li>}
              {groups[tab].map((m) => (
                <li key={m.id} className="flex items-center gap-2.5 text-sm">
                  <Avatar m={m} />
                  <span>{m.name}</span>
                  {m.id === ev.organizerId && <span className="text-[11px] text-muted-foreground font-medium">Organizer</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <EventDetailsFooter
          isOwner={isOwner}
          hasRecurrence={Boolean(ev.recurrence)}
          confirmDelete={confirmDelete}
          busy={busy}
          onRequestDelete={() => setConfirmDelete(true)}
          onCancelDelete={() => setConfirmDelete(false)}
          onConfirmDelete={(whole) => { void handleRemove(whole) }}
          onEdit={onEdit}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  )
}
