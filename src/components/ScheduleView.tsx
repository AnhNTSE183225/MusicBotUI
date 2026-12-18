import { useMemo, useState } from 'react'
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter as FilterIcon,
  Loader2,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  type Occurrence,
  type RsvpScope,
  type RsvpStatus,
  type ScheduleEvent,
  expandEvents,
  getResponse,
  isInvited,
  useScheduleStore,
} from '@/lib/schedule'
import {
  CustomSelect,
  SlidingSegmentedControl,
  type SelectOption,
} from './ScheduleCustomPickers'
import { Agenda, MonthGrid, WeekGrid } from '@/components/schedule/ScheduleGrids'
import { EventDetails } from '@/components/schedule/EventDetailsDialog'
import { EventEditor } from '@/components/schedule/EventEditorDialog'

type View = 'month' | 'week' | 'agenda'
type Filter = 'all' | 'invited' | 'mine' | 'pending'

const FILTER_OPTIONS: SelectOption<Filter>[] = [
  { value: 'all', label: 'All server events', icon: <FilterIcon size={12} /> },
  { value: 'invited', label: 'Invited to me', icon: <Users size={12} /> },
  { value: 'pending', label: 'Needs my response', icon: <Clock size={12} /> },
  { value: 'mine', label: 'Organized by me', icon: <CalendarDays size={12} /> },
]

export interface ScheduleGuild {
  id: string
  name: string
  channel_name?: string
  icon?: string | null
}

export interface ScheduleViewProps {
  guildId: string | null
  guildName: string
  userId: string
  isAdmin?: boolean
  guilds?: ScheduleGuild[]
  onSelectGuild?: (id: string) => void
}

function clearEventUrlParam() {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.has('event')) {
      url.searchParams.delete('event')
      const newSearch = url.searchParams.toString()
      window.history.replaceState(null, '', url.pathname + (newSearch ? `?${newSearch}` : '') + url.hash)
    }
  } catch {}
}

function computeRange(view: View, cursor: Date) {
  if (view === 'month') return { from: startOfWeek(startOfMonth(cursor)), to: addDays(endOfWeek(endOfMonth(cursor)), 1) }
  if (view === 'week') return { from: startOfWeek(cursor), to: addDays(endOfWeek(cursor), 1) }
  return { from: startOfDay(cursor), to: addDays(startOfDay(cursor), 60) }
}

function formatScheduleTitle(view: View, cursor: Date): string {
  if (view === 'month') return format(cursor, 'MMMM yyyy')
  if (view === 'week') {
    const s = startOfWeek(cursor)
    const e = endOfWeek(cursor)
    return isSameMonth(s, e) ? `${format(s, 'MMM d')} – ${format(e, 'd, yyyy')}` : `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`
  }
  return `Upcoming · from ${format(cursor, 'MMM d')}`
}

function ScheduleToolbar({
  title,
  loading,
  refreshing,
  guildId,
  guilds,
  filter,
  view,
  onStep,
  onToday,
  onSelectGuild,
  onFilterChange,
  onViewChange,
  onRefresh,
  onNewEvent,
}: {
  title: string
  loading: boolean
  refreshing: boolean
  guildId: string | null
  guilds: ScheduleGuild[]
  filter: Filter
  view: View
  onStep: (dir: 1 | -1) => void
  onToday: () => void
  onSelectGuild?: (id: string) => void
  onFilterChange: (f: Filter) => void
  onViewChange: (v: View) => void
  onRefresh: () => void
  onNewEvent: () => void
}) {
  return (
    <div className="schedule-toolbar">
      <div className="flex items-center gap-2 min-w-0">
        <Button variant="ghost" size="icon" aria-label="Previous" onClick={() => onStep(-1)}><ChevronLeft size={16} /></Button>
        <Button variant="ghost" size="icon" aria-label="Next" onClick={() => onStep(1)}><ChevronRight size={16} /></Button>
        <Button variant="ghost" size="sm" className="text-xs font-medium" onClick={onToday}>Today</Button>
        <h2 className="schedule-title truncate">{title}</h2>
        {(loading || refreshing) && <Loader2 size={14} className="animate-spin text-muted-foreground ml-2" />}
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        {guilds.length > 1 && onSelectGuild && (
          <CustomSelect
            value={guildId || ''}
            onChange={onSelectGuild}
            options={guilds.map((g) => ({ value: g.id, label: g.name, badge: g.channel_name ? 'in voice' : undefined }))}
            ariaLabel="Switch server calendar"
            className="w-48"
          />
        )}
        <CustomSelect value={filter} onChange={onFilterChange} options={FILTER_OPTIONS} ariaLabel="Filter events" className="w-44" />
        <SlidingSegmentedControl<View>
          value={view}
          onChange={onViewChange}
          options={[{ value: 'agenda', label: 'Agenda' }, { value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }]}
          ariaLabel="Calendar view"
        />
        <Button variant="outline" size="sm" className="text-xs" onClick={onRefresh} disabled={refreshing || loading} title="Refresh schedule">
          <RefreshCw size={13} className={refreshing || loading ? 'animate-spin' : ''} />
        </Button>
        <Button size="sm" className="text-xs font-semibold shadow-sm" onClick={onNewEvent}>
          <Plus size={14} className="mr-1" />New event
        </Button>
      </div>
    </div>
  )
}

function ScheduleViewInner({
  guildId,
  guildName,
  userId,
  isAdmin = false,
  guilds = [],
  onSelectGuild,
}: ScheduleViewProps) {
  const { events, members, channels, loading, error, refresh, createEvent, updateEvent, deleteEvent, respondToEvent } = useScheduleStore(guildId)

  const [view, setView] = useState<View>('agenda')
  const [filter, setFilter] = useState<Filter>('all')
  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const [cursorTouched, setCursorTouched] = useState(false)
  const [selected, setSelected] = useState<{ id: string; key: string } | null>(null)
  const [dismissedDeepLink, setDismissedDeepLink] = useState(false)
  const [editing, setEditing] = useState<{ event?: ScheduleEvent; date?: Date } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [slideDir, setSlideDir] = useState<'right' | 'left'>('right')

  const deepLinkedEvent = useMemo(() => {
    if (dismissedDeepLink || loading || typeof window === 'undefined') return null
    const urlEventId = new URLSearchParams(window.location.search).get('event')
    return urlEventId ? events.find((e) => e.id === urlEventId) ?? null : null
  }, [dismissedDeepLink, loading, events])

  const effectiveCursor = useMemo(() => {
    if (cursorTouched || !deepLinkedEvent?.start) return cursor
    try { return startOfDay(parseISO(deepLinkedEvent.start)) } catch { return cursor }
  }, [cursorTouched, deepLinkedEvent, cursor])

  const effectiveSelected = selected ?? (deepLinkedEvent?.start ? { id: deepLinkedEvent.id, key: deepLinkedEvent.start } : null)

  const range = useMemo(() => computeRange(view, effectiveCursor), [view, effectiveCursor])
  const occurrences = useMemo(() => expandEvents(events, range.from, range.to).filter((o) => {
    if (filter === 'mine') return o.event.organizerId === userId
    if (filter === 'invited') return isInvited(o.event, userId, members)
    if (filter === 'pending') return isInvited(o.event, userId, members) && !getResponse(o.event, o.key, userId)
    return true
  }), [events, range, filter, userId, members])

  const selectedOcc = useMemo(() => {
    if (!effectiveSelected) return null
    const ev = events.find((e) => e.id === effectiveSelected.id)
    if (!ev) return null
    const d = parseISO(effectiveSelected.key)
    return expandEvents([ev], d, addDays(d, 1))[0] ?? null
  }, [effectiveSelected, events])

  const closeDetails = () => {
    setSelected(null)
    setDismissedDeepLink(true)
    clearEventUrlParam()
  }

  const handleRefresh = async () => {
    if (refreshing || loading) return
    setRefreshing(true)
    const startTs = Date.now()
    try {
      await refresh()
      const elapsed = Date.now() - startTs
      if (elapsed < 600) await new Promise((resolve) => setTimeout(resolve, 600 - elapsed))
    } finally {
      setRefreshing(false)
    }
  }

  const step = (dir: 1 | -1) => {
    setCursorTouched(true)
    setSlideDir(dir > 0 ? 'right' : 'left')
    setCursor((c) => (view === 'month' ? addMonths(c, dir) : view === 'week' ? addWeeks(c, dir) : addDays(c, 30 * dir)))
  }

  const goToday = () => {
    const today = startOfDay(new Date())
    setCursorTouched(true)
    setSlideDir(today >= effectiveCursor ? 'right' : 'left')
    setCursor(today)
  }

  const handleViewChange = (nextView: View) => {
    if (nextView === view) return
    const order: Record<View, number> = { agenda: 0, month: 1, week: 2 }
    setSlideDir(order[nextView] >= order[view] ? 'right' : 'left')
    setView(nextView)
  }

  const open = (o: Occurrence) => setSelected({ id: o.event.id, key: o.key })
  const slideClass = `${slideDir === 'right' ? 'schedule-slide-from-right' : 'schedule-slide-from-left'} flex-1 min-h-0 flex flex-col`

  return (
    <section className="schedule-panel glass-surface" aria-label="Server schedule">
      <ScheduleToolbar
        title={formatScheduleTitle(view, effectiveCursor)}
        loading={loading}
        refreshing={refreshing}
        guildId={guildId}
        guilds={guilds}
        filter={filter}
        view={view}
        onStep={step}
        onToday={goToday}
        onSelectGuild={onSelectGuild}
        onFilterChange={setFilter}
        onViewChange={handleViewChange}
        onRefresh={() => { void handleRefresh() }}
        onNewEvent={() => setEditing({ date: effectiveCursor })}
      />

      {error && (
        <div className="schedule-error-banner text-xs text-destructive bg-destructive/10 px-3 py-1.5 rounded-md my-2 flex items-center justify-between">
          <span>{error}</span>
          <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => { void handleRefresh() }} disabled={refreshing || loading}>Retry</Button>
        </div>
      )}

      <div className="schedule-body">
        {!guildId ? (
          <div className="schedule-empty p-8 text-center flex flex-col items-center justify-center gap-3 h-full">
            <CalendarDays size={36} className="text-muted-foreground/60" />
            <h3 className="font-semibold text-base text-foreground">No Server Selected</h3>
            <p className="text-muted-foreground text-xs max-w-sm">
              Please choose a Discord server from the selector above to view and schedule server events.
            </p>
          </div>
        ) : view === 'month' ? (
          <div key={`month-${format(effectiveCursor, 'yyyy-MM')}`} className={slideClass}>
            <MonthGrid cursor={effectiveCursor} occurrences={occurrences} userId={userId} onOpen={open} onDay={(d) => setEditing({ date: d })} />
          </div>
        ) : view === 'week' ? (
          <div key={`week-${format(effectiveCursor, 'yyyy-ww')}`} className={slideClass}>
            <WeekGrid cursor={effectiveCursor} occurrences={occurrences} userId={userId} members={members} onOpen={open} />
          </div>
        ) : (
          <div key={`agenda-${format(effectiveCursor, 'yyyy-MM-dd')}`} className={slideClass}>
            <Agenda occurrences={occurrences} userId={userId} members={members} onOpen={open} />
          </div>
        )}
      </div>

      {selectedOcc && (
        <EventDetails
          occ={selectedOcc}
          userId={userId}
          isAdmin={isAdmin}
          members={members}
          guildName={guildName}
          guildId={guildId}
          onClose={closeDetails}
          onEdit={() => { setEditing({ event: selectedOcc.event }); closeDetails() }}
          onDelete={async (whole: boolean) => { await deleteEvent(selectedOcc.event.id, whole ? undefined : selectedOcc.key); closeDetails() }}
          onRespond={async (status: RsvpStatus, scope: RsvpScope) => { await respondToEvent(selectedOcc.event.id, selectedOcc.key, status, scope) }}
        />
      )}

      {editing && guildId && (
        <EventEditor
          key={editing.event?.id ?? 'new'}
          userId={userId}
          members={members}
          channels={channels}
          initial={editing.event}
          date={editing.date}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (editing.event) await updateEvent(editing.event.id, data)
            else await createEvent(data)
            setEditing(null)
          }}
        />
      )}
    </section>
  )
}

export function ScheduleView(props: ScheduleViewProps) {
  return <ScheduleViewInner key={props.guildId ?? '__none__'} {...props} />
}
