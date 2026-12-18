import { useState } from 'react'
import { addMonths, format, isSameDay, parseISO, startOfDay } from 'date-fns'
import { CalendarDays, Check, ImageIcon, Loader2, Plus, Volume2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  type EventLink,
  type EventLocation,
  type Recurrence,
  type ScheduleEvent,
  type ServerMember,
  WEEKDAY_SHORT,
} from '@/lib/schedule'
import {
  CustomDatePicker,
  CustomDurationPicker,
  CustomSelect,
  CustomTimePicker,
  EVENT_CATEGORIES,
  LocationMapPreview,
  SlidingSegmentedControl,
  inferCategory,
  type EventCategory,
  type SelectOption,
} from '@/components/ScheduleCustomPickers'
import { Avatar, Field } from '@/components/schedule/ScheduleShared'

type LocKind = 'none' | EventLocation['kind']
type FreqKind = 'none' | Recurrence['freq']
type EndsKind = 'never' | 'until' | 'count'

const FREQ_OPTIONS: SelectOption<FreqKind>[] = [
  { value: 'none', label: 'Does not repeat (one-off)' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

const ENDS_OPTIONS: SelectOption<EndsKind>[] = [
  { value: 'never', label: 'Never' },
  { value: 'until', label: 'On specific date' },
  { value: 'count', label: 'After number of events' },
]

function computeInitialStart(initial?: ScheduleEvent, date?: Date): Date {
  if (initial) return parseISO(initial.start)
  const now = new Date()
  const target = date ? new Date(date) : now
  if (isSameDay(target, now)) {
    const nextHour = new Date(now)
    nextHour.setHours(now.getHours() + 1, 0, 0, 0)
    return nextHour
  }
  const d = startOfDay(target)
  d.setHours(19, 0, 0, 0)
  return d
}

interface EditorCoreValues {
  title: string
  description: string
  category: EventCategory
  day: string
  time: string
  duration: number
}

interface EditorRecurrenceValues {
  freq: FreqKind
  interval: number
  weekdays: number[]
  ends: EndsKind
  until: string
  count: number
}

interface EditorLocationValues {
  locKind: LocKind
  channelId: string
  address: string
  url: string
}

interface EditorMetaValues {
  imageUrl: string
  links: EventLink[]
  everyone: boolean
  invitees: string[]
}

type EditorFormValues = EditorCoreValues & EditorRecurrenceValues & EditorLocationValues & EditorMetaValues

function validateEventInput(v: EditorFormValues, initial?: ScheduleEvent): string | null {
  if (!v.title.trim()) return 'Give your event a title.'
  if (!v.everyone && v.invitees.length === 0) return 'Invite at least one person, or invite the whole server.'
  if (v.locKind === 'address' && !v.address.trim()) return 'Add an address or Google Maps link.'
  if (v.locKind === 'link' && !/^https?:\/\//.test(v.url)) return 'Online link must start with http:// or https://'

  const localDate = new Date(`${v.day}T${v.time}`)
  if (!isNaN(localDate.getTime())) {
    const isPast = localDate.getTime() < Date.now() - 60000
    const unchanged = Boolean(initial && parseISO(initial.start).getTime() === localDate.getTime())
    if (isPast && !unchanged) return 'Cannot schedule an event in the past. Please choose a future date and time.'
  }
  return null
}

function buildEventLocation(v: EditorLocationValues, channels: { id: string; name: string }[]): EventLocation | null {
  if (v.locKind === 'discord') {
    const ch = channels.find((c) => c.id === v.channelId)
    return ch ? { kind: 'discord', channelId: ch.id, channelName: ch.name } : null
  }
  if (v.locKind === 'address') return { kind: 'address', address: v.address.trim() }
  if (v.locKind === 'link') return { kind: 'link', url: v.url.trim() }
  return null
}

function buildEventRecurrence(v: EditorRecurrenceValues, day: string): Recurrence | null {
  if (v.freq === 'none') return null
  return {
    freq: v.freq,
    interval: Math.max(1, v.interval),
    weekdays: v.freq === 'weekly' ? (v.weekdays.length ? v.weekdays : [parseISO(day).getDay()]) : undefined,
    until: v.ends === 'until' ? v.until : null,
    count: v.ends === 'count' ? Math.max(1, v.count) : null,
  }
}

function buildEventPayload(
  v: EditorFormValues,
  channels: { id: string; name: string }[],
  initial?: ScheduleEvent,
): { error?: string; data?: Partial<ScheduleEvent> } {
  const err = validateEventInput(v, initial)
  if (err) return { error: err }

  const localDate = new Date(`${v.day}T${v.time}`)
  return {
    data: {
      title: v.title.trim(),
      description: v.description,
      category: v.category,
      start: isNaN(localDate.getTime()) ? `${v.day}T${v.time}` : localDate.toISOString(),
      durationMinutes: Math.max(15, v.duration),
      recurrence: buildEventRecurrence(v, v.day),
      location: buildEventLocation(v, channels),
      imageUrl: v.imageUrl.trim() || null,
      links: v.links.filter((l) => l.url.trim()),
      inviteEveryone: v.everyone,
      inviteeIds: v.everyone ? [] : v.invitees,
    },
  }
}

function RecurrenceFields({
  freq, interval, weekdays, ends, until, count,
  onFreqChange, onIntervalChange, onToggleWeekday, onEndsChange, onUntilChange, onCountChange,
}: {
  freq: FreqKind; interval: number; weekdays: number[]; ends: EndsKind; until: string; count: number
  onFreqChange: (v: FreqKind) => void; onIntervalChange: (v: number) => void; onToggleWeekday: (idx: number) => void
  onEndsChange: (v: EndsKind) => void; onUntilChange: (v: string) => void; onCountChange: (v: number) => void
}) {
  return (
    <>
      <Field label="Repeat">
        <div className="flex gap-3 flex-wrap items-center">
          <CustomSelect value={freq} onChange={onFreqChange} options={FREQ_OPTIONS} className="w-56" />
          {freq !== 'none' && (
            <span className="flex items-center gap-2 text-xs font-medium">
              every
              <Input type="number" min={1} className="w-16 h-8 text-center" value={interval} onChange={(e) => onIntervalChange(Math.max(1, Number(e.target.value)))} />
              {freq === 'daily' ? 'day(s)' : freq === 'weekly' ? 'week(s)' : 'month(s)'}
            </span>
          )}
        </div>
      </Field>
      {freq === 'weekly' && (
        <div className="flex gap-2 flex-wrap">
          {WEEKDAY_SHORT.map((d, i) => (
            <button key={d} type="button" aria-pressed={weekdays.includes(i)} className={`day-toggle ${weekdays.includes(i) ? 'is-active' : ''}`} onClick={() => onToggleWeekday(i)}>{d}</button>
          ))}
        </div>
      )}
      {freq !== 'none' && (
        <Field label="Ends">
          <div className="flex gap-3 flex-wrap items-center">
            <CustomSelect value={ends} onChange={onEndsChange} options={ENDS_OPTIONS} className="w-56" />
            {ends === 'until' && <CustomDatePicker value={until} onChange={onUntilChange} className="w-48" />}
            {ends === 'count' && (
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <Input type="number" min={1} className="w-20 h-8 text-center" value={count} onChange={(e) => onCountChange(Math.max(1, Number(e.target.value)))} />
                <span>events</span>
              </div>
            )}
          </div>
        </Field>
      )}
    </>
  )
}

function LocationFields({
  locKind, channelId, address, url, channelOptions,
  onLocKindChange, onChannelChange, onAddressChange, onUrlChange,
}: {
  locKind: LocKind; channelId: string; address: string; url: string; channelOptions: SelectOption<string>[]
  onLocKindChange: (v: LocKind) => void; onChannelChange: (v: string) => void; onAddressChange: (v: string) => void; onUrlChange: (v: string) => void
}) {
  return (
    <Field label="Location">
      <SlidingSegmentedControl<LocKind>
        value={locKind}
        onChange={onLocKindChange}
        options={[
          { value: 'discord', label: 'Voice channel' },
          { value: 'address', label: 'Google Maps / Address' },
          { value: 'link', label: 'Online link' },
          { value: 'none', label: 'None' },
        ]}
        className="w-full mb-3"
        buttonClassName="flex-1 py-1.5 text-xs font-medium"
        ariaLabel="Event location type"
      />
      {locKind === 'discord' && (
        <CustomSelect value={channelId} onChange={onChannelChange} options={channelOptions} placeholder="Select a voice channel..." className="w-full" triggerClassName="w-full py-2" />
      )}
      {locKind === 'address' && (
        <div className="space-y-3">
          <Input value={address} onChange={(e) => onAddressChange(e.target.value)} placeholder="Paste Google Maps link (maps.app.goo.gl) or street address..." />
          <LocationMapPreview address={address} />
        </div>
      )}
      {locKind === 'link' && <Input value={url} onChange={(e) => onUrlChange(e.target.value)} placeholder="https://twitch.tv/… or https://meet.google.com/…" />}
    </Field>
  )
}

function EventExtrasFields({
  imageUrl, links, everyone, invitees, others,
  onImageUrlChange, onLinksChange, onEveryoneChange, onToggleInvitee,
}: {
  imageUrl: string; links: EventLink[]; everyone: boolean; invitees: string[]; others: ServerMember[]
  onImageUrlChange: (v: string) => void; onLinksChange: (v: EventLink[]) => void; onEveryoneChange: (v: boolean) => void; onToggleInvitee: (id: string) => void
}) {
  return (
    <>
      <Field label="Cover image URL">
        <div className="flex items-center gap-2">
          <ImageIcon size={15} className="text-muted-foreground shrink-0" />
          <Input value={imageUrl} onChange={(e) => onImageUrlChange(e.target.value)} placeholder="https://…/image.jpg" />
        </div>
        {imageUrl && <img src={imageUrl} alt="" className="mt-2 w-full h-28 object-cover rounded-xl border border-border shadow-xs" />}
      </Field>

      <Field label="Additional Links">
        <div className="flex flex-col gap-2.5">
          {links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <Input className="w-1/3" value={l.label} placeholder="Label" onChange={(e) => onLinksChange(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              <Input value={l.url} placeholder="https://" onChange={(e) => onLinksChange(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
              <Button variant="ghost" size="icon" aria-label="Remove link" onClick={() => onLinksChange(links.filter((_, j) => j !== i))}><X size={14} /></Button>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="self-start text-xs font-medium" onClick={() => onLinksChange([...links, { label: '', url: '' }])}><Plus size={13} className="mr-1" />Add link</Button>
        </div>
      </Field>

      <Field label="Invite Audience">
        <label className="flex items-center gap-2 text-sm mb-2.5 cursor-pointer font-medium">
          <input type="checkbox" checked={everyone} onChange={(e) => onEveryoneChange(e.target.checked)} className="accent-[var(--primary)] h-4 w-4 rounded" />
          Everyone in this server
        </label>
        {!everyone && (
          <div className="flex flex-wrap gap-2">
            {others.length === 0 && <span className="text-xs text-muted-foreground">No other server members loaded.</span>}
            {others.map((m) => {
              const on = invitees.includes(m.id)
              return (
                <button key={m.id} type="button" aria-pressed={on} className={`invitee-chip ${on ? 'is-active' : ''}`} onClick={() => onToggleInvitee(m.id)}>
                  <Avatar m={m} size={18} />{m.name}{on && <Check size={12} />}
                </button>
              )
            })}
          </div>
        )}
      </Field>
    </>
  )
}

function createInitialRecurrenceValues(start0: Date, rec?: Recurrence | null): EditorRecurrenceValues {
  const ends: EndsKind = rec?.until ? 'until' : rec?.count ? 'count' : 'never'
  return {
    freq: rec?.freq ?? 'none',
    interval: rec?.interval ?? 1,
    weekdays: rec?.weekdays ?? [start0.getDay()],
    ends,
    until: rec?.until ?? format(addMonths(start0, 3), 'yyyy-MM-dd'),
    count: rec?.count ?? 10,
  }
}

function createInitialLocationValues(
  channels: { id: string; name: string }[],
  loc?: EventLocation | null,
): EditorLocationValues {
  return {
    locKind: loc?.kind ?? 'discord',
    channelId: loc?.kind === 'discord' ? (loc.channelId || '') : (channels[0]?.id ?? ''),
    address: loc?.kind === 'address' ? (loc.address || '') : '',
    url: loc?.kind === 'link' ? (loc.url || '') : '',
  }
}

function createInitialFormValues(channels: { id: string; name: string }[], initial?: ScheduleEvent, date?: Date): EditorFormValues {
  const start0 = computeInitialStart(initial, date)
  return {
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    category: initial?.category ?? 'other',
    day: format(start0, 'yyyy-MM-dd'),
    time: format(start0, 'HH:mm'),
    duration: initial?.durationMinutes ?? 60,
    ...createInitialRecurrenceValues(start0, initial?.recurrence),
    ...createInitialLocationValues(channels, initial?.location),
    imageUrl: initial?.imageUrl ?? '',
    links: initial?.links ?? [],
    everyone: initial?.inviteEveryone ?? true,
    invitees: initial?.inviteeIds ?? [],
  }
}

export function EventEditor({
  userId,
  members,
  channels,
  initial,
  date,
  onClose,
  onSave,
}: {
  userId: string
  members: ServerMember[]
  channels: { id: string; name: string }[]
  initial?: ScheduleEvent
  date?: Date
  onClose: () => void
  onSave: (data: Partial<ScheduleEvent>) => Promise<void>
}) {
  const [form, setForm] = useState<EditorFormValues>(() => createInitialFormValues(channels, initial, date))
  const [manualCategory, setManualCategory] = useState(Boolean(initial?.category && initial.category !== 'other'))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const patch = (updates: Partial<EditorFormValues>) => setForm((prev) => ({ ...prev, ...updates }))
  const others = members.filter((m) => m.id !== userId)
  const channelOptions: SelectOption<string>[] = channels.length > 0
    ? channels.map((c) => ({ value: c.id, label: `#${c.name}`, icon: <Volume2 size={13} className="text-primary" /> }))
    : [{ value: '', label: 'No voice channels found' }]

  const handleSave = async () => {
    const result = buildEventPayload(form, channels, initial)
    if (result.error || !result.data) { setError(result.error ?? 'Invalid event details.'); return }
    setSaving(true)
    setError('')
    try { await onSave(result.data) } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to save event') } finally { setSaving(false) }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="schedule-dialog max-w-xl p-0 overflow-hidden flex flex-col max-h-[88vh] rounded-2xl border border-border bg-card shadow-2xl">
        <div className="px-6 py-4 border-b border-border/70 shrink-0 bg-card/90 backdrop-blur-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2"><CalendarDays size={18} className="text-primary" />{initial ? 'Edit event' : 'New event'}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
              {initial?.recurrence ? 'Changes apply to every event in this series.' : 'Anyone in the server can create events. Only you or admins can edit or delete yours.'}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 custom-schedule-scrollbar">
          <Field label="Title">
            <Input
              value={form.title}
              onChange={(e) => {
                const val = e.target.value
                const inferred = !manualCategory ? inferCategory(val, form.description) : 'other'
                patch(inferred !== 'other' ? { title: val, category: inferred } : { title: val })
              }}
              placeholder="Friday listening party"
            />
          </Field>
          <Field label="Description">
            <textarea className="schedule-textarea" rows={3} value={form.description} onChange={(e) => patch({ description: e.target.value })} placeholder="What's happening?" />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Date"><CustomDatePicker value={form.day} onChange={(day) => patch({ day })} /></Field>
            <Field label="Start Time"><CustomTimePicker value={form.time} onChange={(time) => patch({ time })} /></Field>
            <Field label="Length"><CustomDurationPicker value={form.duration} onChange={(duration) => patch({ duration })} /></Field>
          </div>

          <RecurrenceFields
            freq={form.freq}
            interval={form.interval}
            weekdays={form.weekdays}
            ends={form.ends}
            until={form.until}
            count={form.count}
            onFreqChange={(freq) => patch({ freq })}
            onIntervalChange={(interval) => patch({ interval })}
            onToggleWeekday={(i) => patch({ weekdays: form.weekdays.includes(i) ? form.weekdays.filter((x) => x !== i) : [...form.weekdays, i] })}
            onEndsChange={(ends) => patch({ ends })}
            onUntilChange={(until) => patch({ until })}
            onCountChange={(count) => patch({ count })}
          />

          <Field label="Category">
            <SlidingSegmentedControl<EventCategory>
              value={form.category}
              onChange={(category) => { setManualCategory(true); patch({ category }) }}
              options={EVENT_CATEGORIES.map((cat) => ({ value: cat.id, label: cat.label, icon: <cat.icon size={13} /> }))}
              className="w-full"
              buttonClassName="flex-1 py-1.5 text-xs font-medium"
              ariaLabel="Event category"
            />
          </Field>

          <LocationFields
            locKind={form.locKind}
            channelId={form.channelId}
            address={form.address}
            url={form.url}
            channelOptions={channelOptions}
            onLocKindChange={(locKind) => patch({ locKind })}
            onChannelChange={(channelId) => patch({ channelId })}
            onAddressChange={(address) => patch({ address })}
            onUrlChange={(url) => patch({ url })}
          />

          <EventExtrasFields
            imageUrl={form.imageUrl}
            links={form.links}
            everyone={form.everyone}
            invitees={form.invitees}
            others={others}
            onImageUrlChange={(imageUrl) => patch({ imageUrl })}
            onLinksChange={(links) => patch({ links })}
            onEveryoneChange={(everyone) => patch({ everyone })}
            onToggleInvitee={(id) => patch({ invitees: form.invitees.includes(id) ? form.invitees.filter((x) => x !== id) : [...form.invitees, id] })}
          />
        </div>

        <div className="px-6 py-4 border-t border-border/70 shrink-0 bg-card/95 backdrop-blur-md flex items-center justify-between gap-3">
          {error ? <p className="text-xs text-destructive font-medium truncate max-w-xs">{error}</p> : <span className="text-xs text-muted-foreground">Fill in details and save</span>}
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button size="sm" onClick={() => { void handleSave() }} disabled={saving} className="min-w-28 font-medium">
              {saving ? <Loader2 size={13} className="animate-spin mr-1.5" /> : null}
              {initial ? 'Save changes' : 'Create event'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
