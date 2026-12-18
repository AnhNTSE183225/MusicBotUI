import {
  addDays,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { CalendarDays, Repeat2 } from 'lucide-react'
import {
  type Occurrence,
  type ServerMember,
  WEEKDAY_SHORT,
  getResponse,
  isInvited,
  isOccurrenceOnDay,
} from '@/lib/schedule'
import { getCategoryMeta } from '@/components/ScheduleCustomPickers'
import { CreatorAvatar, LocationLabel, StatusDot } from '@/components/schedule/ScheduleShared'

const HOUR_PX = 44

interface DaySlice {
  occurrence: Occurrence
  sliceStartHour: number
  sliceEndHour: number
}

function buildDayLanes(occurrences: Occurrence[], day: Date): DaySlice[][] {
  const slices: DaySlice[] = occurrences
    .filter((o) => isOccurrenceOnDay(o, day))
    .map((o) => ({
      occurrence: o,
      sliceStartHour: isSameDay(o.start, day) ? o.start.getHours() + o.start.getMinutes() / 60 : 0,
      sliceEndHour: isSameDay(o.end, day) ? o.end.getHours() + o.end.getMinutes() / 60 : 24,
    }))
    .sort((a, b) => a.sliceStartHour - b.sliceStartHour || (b.sliceEndHour - b.sliceStartHour) - (a.sliceEndHour - a.sliceStartHour))

  const lanes: DaySlice[][] = []
  for (const slice of slices) {
    const lane = lanes.find((l) => l[l.length - 1].sliceEndHour <= slice.sliceStartHour)
    if (lane) lane.push(slice)
    else lanes.push([slice])
  }
  return lanes
}

function formatWeekSliceTime(o: Occurrence, day: Date): string {
  const isStartDay = isSameDay(o.start, day)
  const isEndDay = isSameDay(o.end, day)
  if (isStartDay && isEndDay) return `${format(o.start, 'HH:mm')}–${format(o.end, 'HH:mm')}`
  if (isStartDay) return `${format(o.start, 'HH:mm')} → 24:00`
  if (isEndDay) return `00:00–${format(o.end, 'HH:mm')}`
  return 'All day'
}

export function MonthGrid({
  cursor,
  occurrences,
  userId,
  onOpen,
  onDay,
}: {
  cursor: Date
  occurrences: Occurrence[]
  userId: string
  onOpen: (o: Occurrence) => void
  onDay: (d: Date) => void
}) {
  const start = startOfWeek(startOfMonth(cursor))
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  return (
    <div className="month-grid">
      {WEEKDAY_SHORT.map((d) => <div key={d} className="month-head">{d}</div>)}
      {days.map((d) => {
        const list = occurrences.filter((o) => isOccurrenceOnDay(o, d))
        return (
          <div
            key={d.toISOString()}
            className={`month-cell ${isSameMonth(d, cursor) ? '' : 'is-outside'}`}
            onClick={() => onDay(d)}
            title="Click to create event on this date"
          >
            <span className={`month-day ${isToday(d) ? 'is-today' : ''}`}>{format(d, 'd')}</span>
            <div className="flex flex-col gap-1 min-w-0">
              {list.slice(0, 3).map((o) => {
                const CatIcon = getCategoryMeta(o.event.category, o.event.title, o.event.description).icon
                const isStartDay = isSameDay(o.start, d)
                const isEndDay = isSameDay(o.end, d)
                const timeText = isStartDay ? format(o.start, 'HH:mm') : isEndDay ? `ends ${format(o.end, 'HH:mm')}` : 'all day'
                return (
                  <button
                    key={`${o.event.id}${o.key}-${format(d, 'yyyy-MM-dd')}`}
                    className={`month-chip ${!isStartDay ? 'is-continuation opacity-90' : ''}`}
                    onClick={(e) => { e.stopPropagation(); onOpen(o) }}
                    title={`${o.event.title} (${format(o.start, 'MMM d, HH:mm')} – ${format(o.end, 'MMM d, HH:mm')})`}
                  >
                    <StatusDot status={getResponse(o.event, o.key, userId)} />
                    <CatIcon size={11} className="shrink-0 text-primary/80" />
                    <span className="shrink-0 text-muted-foreground font-mono text-[10px]">{timeText}</span>
                    <span className="truncate">{o.event.title}</span>
                  </button>
                )
              })}
              {list.length > 3 && <span className="month-more">+{list.length - 3} more</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function WeekGrid({
  cursor,
  occurrences,
  userId,
  members,
  onOpen,
}: {
  cursor: Date
  occurrences: Occurrence[]
  userId: string
  members: ServerMember[]
  onOpen: (o: Occurrence) => void
}) {
  const start = startOfWeek(cursor)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  return (
    <div className="week-wrap">
      <div className="week-head">
        <span />
        {days.map((d) => (
          <span key={d.toISOString()} className={isToday(d) ? 'is-today' : ''}>{format(d, 'EEE d')}</span>
        ))}
      </div>
      <div
        className="week-scroll custom-schedule-scrollbar"
        ref={(el) => { if (el && !el.dataset.init) { el.scrollTop = HOUR_PX * 8; el.dataset.init = '1' } }}
      >
        <div className="week-grid" style={{ height: HOUR_PX * 24 }}>
          <div className="week-hours">
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} style={{ top: h * HOUR_PX }}>{String(h).padStart(2, '0')}:00</span>
            ))}
          </div>
          {days.map((d) => {
            const lanes = buildDayLanes(occurrences, d)
            return (
              <div key={d.toISOString()} className="week-col">
                {lanes.map((lane, li) => lane.map((s) => {
                  const o = s.occurrence
                  const top = s.sliceStartHour * HOUR_PX
                  const height = Math.max(24, Math.max(0.35, s.sliceEndHour - s.sliceStartHour) * HOUR_PX - 2)
                  const CatIcon = getCategoryMeta(o.event.category, o.event.title, o.event.description).icon
                  const organizer = members.find((m) => m.id === o.event.organizerId)
                  const isStartDay = isSameDay(o.start, d)
                  return (
                    <button
                      key={`${o.event.id}${o.key}-${format(d, 'yyyy-MM-dd')}`}
                      className={`week-event ${!isStartDay ? 'is-continuation opacity-90' : ''}`}
                      onClick={() => onOpen(o)}
                      style={{ top, height, left: `${(li / lanes.length) * 100}%`, width: `${100 / lanes.length}%` }}
                      title={`${o.event.title} (${format(o.start, 'MMM d, HH:mm')} – ${format(o.end, 'MMM d, HH:mm')})`}
                    >
                      <span className="flex items-center gap-1 font-semibold truncate">
                        <StatusDot status={getResponse(o.event, o.key, userId)} />
                        <CatIcon size={12} className="shrink-0 text-primary/80" />
                        <span className="truncate">{o.event.title}</span>
                      </span>
                      <div className="flex items-center justify-between gap-1 text-muted-foreground text-[10px] min-w-0">
                        <span className="font-mono shrink-0">{formatWeekSliceTime(o, d)}</span>
                        {organizer && (
                          <span className="flex items-center gap-1 min-w-0 shrink truncate">
                            <CreatorAvatar name={organizer.name} avatar={organizer.avatar || o.event.organizerAvatar} id={organizer.id} size={12} />
                            <span className="truncate">{organizer.name}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  )
                }))}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function groupOccurrencesByDay(occurrences: Occurrence[]): { day: Date; items: Occurrence[] }[] {
  const groupsMap = new Map<string, { day: Date; items: Occurrence[] }>()
  for (const o of occurrences) {
    let cur = startOfDay(o.start)
    while (cur < o.end) {
      const dateKey = format(cur, 'yyyy-MM-dd')
      const g = groupsMap.get(dateKey) ?? { day: cur, items: [] }
      if (!groupsMap.has(dateKey)) groupsMap.set(dateKey, g)
      g.items.push(o)
      cur = addDays(cur, 1)
      if (cur >= o.end && !isSameDay(cur, o.end)) break
    }
  }
  return Array.from(groupsMap.values()).sort((a, b) => a.day.getTime() - b.day.getTime())
}

export function Agenda({
  occurrences,
  userId,
  members,
  onOpen,
}: {
  occurrences: Occurrence[]
  userId: string
  members: ServerMember[]
  onOpen: (o: Occurrence) => void
}) {
  if (!occurrences.length) {
    return (
      <div className="schedule-empty">
        <CalendarDays size={24} />
        <span>No events in the next 60 days.</span>
      </div>
    )
  }

  const groups = groupOccurrencesByDay(occurrences)
  return (
    <div className="agenda-list custom-schedule-scrollbar">
      {groups.map((g) => (
        <div key={g.day.toISOString()} className="agenda-day">
          <div className="agenda-date">
            <strong>{format(g.day, 'd')}</strong>
            <span>{isToday(g.day) ? 'Today' : format(g.day, 'EEE, MMM')}</span>
          </div>
          <div className="flex-1 flex flex-col gap-2 min-w-0">
            {g.items.map((o) => {
              const status = getResponse(o.event, o.key, userId)
              const organizer = members.find((m) => m.id === o.event.organizerId)
              const isStartDay = isSameDay(o.start, g.day)
              const isEndDay = isSameDay(o.end, g.day)
              const CatIcon = getCategoryMeta(o.event.category, o.event.title, o.event.description).icon
              const rsvpLabel = isInvited(o.event, userId, members)
                ? (status ? status[0].toUpperCase() + status.slice(1) : 'Respond')
                : 'Not invited'
              return (
                <button key={`${o.event.id}${o.key}-${format(g.day, 'yyyy-MM-dd')}`} className="agenda-item" onClick={() => onOpen(o)}>
                  <span className="agenda-time font-mono">
                    {isStartDay ? format(o.start, 'HH:mm') : '00:00'}
                    <br />
                    <span className="text-muted-foreground">{isEndDay ? format(o.end, 'HH:mm') : '24:00'}</span>
                  </span>
                  <span className="flex-1 min-w-0 flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 text-sm font-semibold truncate">
                      <CatIcon size={14} className="text-primary/85 shrink-0" />
                      <span className="truncate">{o.event.title}</span>
                      {!isStartDay && <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-primary/10 text-primary shrink-0">cont.</span>}
                      {o.event.recurrence && <Repeat2 size={13} className="text-muted-foreground shrink-0" />}
                    </span>
                    <span className="flex items-center gap-3 text-xs text-muted-foreground min-w-0">
                      <LocationLabel location={o.event.location} />
                      {organizer && (
                        <span className="shrink-0 flex items-center gap-1.5">
                          <CreatorAvatar name={organizer.name} avatar={organizer.avatar || o.event.organizerAvatar} id={organizer.id} size={16} />
                          <span>by {organizer.name}</span>
                        </span>
                      )}
                    </span>
                  </span>
                  <span className={`rsvp-pill ${status ? `is-${status}` : 'is-pending'}`}>{rsvpLabel}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
