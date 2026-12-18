/**
 * Server schedule — types, pure recurrence/RSVP rules, and a reactive store
 * connected to the live backend API.
 */
import { useEffect, useCallback, useSyncExternalStore } from 'react'
import {
  addDays, addMinutes, differenceInCalendarMonths, differenceInCalendarWeeks,
  format, isAfter, isBefore, parseISO, startOfDay,
} from 'date-fns'
import {
  getSchedule, createScheduleEvent, updateScheduleEvent, deleteScheduleEvent, respondScheduleEvent,
  type ScheduleEvent, type ServerMember, type ServerChannel, type ScheduleEventLocation,
  type ScheduleEventRecurrence, type ScheduleEventLink, type RsvpStatus, type RsvpScope,
  type EventCategory,
} from '@/lib/api'

export type {
  ScheduleEvent, ServerMember, ServerChannel, ScheduleEventLocation as EventLocation,
  ScheduleEventRecurrence as Recurrence, ScheduleEventLink as EventLink, RsvpStatus, RsvpScope,
  EventCategory,
}

export interface Occurrence {
  event: ScheduleEvent
  key: string // yyyy-MM-dd
  start: Date
  end: Date
}

// ---------------------------------------------------------------------------
// Pure recurrence and RSVP calculation rules
// ---------------------------------------------------------------------------

export const occurrenceKey = (d: Date) => format(d, 'yyyy-MM-dd')

/** Whether an occurrence overlaps with a given calendar day (from 00:00:00 to 24:00:00). */
export function isOccurrenceOnDay(o: Occurrence, d: Date): boolean {
  const dayStart = startOfDay(d)
  const dayEnd = addDays(dayStart, 1)
  return o.start < dayEnd && o.end > dayStart
}

export function canManageEvent(event: ScheduleEvent, userId: string, isAdmin = false) {
  return event.organizerId === userId || isAdmin
}

function makeOccurrence(event: ScheduleEvent, start: Date): Occurrence {
  return {
    event,
    key: occurrenceKey(start),
    start,
    end: addMinutes(start, event.durationMinutes),
  }
}

function matchesRecurrenceDay(
  recurrence: ScheduleEventRecurrence,
  first: Date,
  day: Date,
  dayOffset: number,
  interval: number,
  weekdays: number[],
): boolean {
  if (recurrence.freq === 'daily') {
    return dayOffset % interval === 0
  }
  if (recurrence.freq === 'weekly') {
    return weekdays.includes(day.getDay()) && differenceInCalendarWeeks(day, first) % interval === 0
  }
  return day.getDate() === first.getDate() && differenceInCalendarMonths(day, first) % interval === 0
}

function expandRecurringEvent(
  event: ScheduleEvent,
  recurrence: ScheduleEventRecurrence,
  first: Date,
  from: Date,
  to: Date,
): Occurrence[] {
  const interval = Math.max(1, recurrence.interval || 1)
  const until = recurrence.until ? addDays(startOfDay(parseISO(recurrence.until)), 1) : null
  const weekdays = recurrence.freq === 'weekly' && recurrence.weekdays?.length ? recurrence.weekdays : [first.getDay()]
  const cancelled = new Set(event.cancelledOccurrences ?? [])
  const out: Occurrence[] = []
  let produced = 0
  const baseDay = startOfDay(first)

  for (let i = 0; i < 3660; i++) {
    const day = addDays(baseDay, i)
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), first.getHours(), first.getMinutes())
    if (!isBefore(start, to) || (until && !isBefore(start, until))) break
    if (!matchesRecurrenceDay(recurrence, first, day, i, interval, weekdays)) continue
    produced++
    if (recurrence.count && produced > recurrence.count) break
    if (cancelled.has(occurrenceKey(start))) continue
    const occ = makeOccurrence(event, start)
    if (isAfter(occ.end, from)) out.push(occ)
  }
  return out
}

/** All occurrences of an event that overlap with [from, to). */
export function expandEvent(event: ScheduleEvent, from: Date, to: Date): Occurrence[] {
  const first = parseISO(event.start)
  if (!event.recurrence) {
    const occ = makeOccurrence(event, first)
    const cancelled = event.cancelledOccurrences ?? []
    return isBefore(first, to) && isAfter(occ.end, from) && !cancelled.includes(occ.key) ? [occ] : []
  }
  return expandRecurringEvent(event, event.recurrence, first, from, to)
}

export function expandEvents(events: ScheduleEvent[], from: Date, to: Date): Occurrence[] {
  return events.flatMap((e) => expandEvent(e, from, to)).sort((a, b) => a.start.getTime() - b.start.getTime())
}

/** People invited to the event (organizer always included). */
export function getInviteeIds(event: ScheduleEvent, members: ServerMember[]) {
  const ids = event.inviteEveryone ? members.map((m) => m.id) : (event.inviteeIds || [])
  return Array.from(new Set([event.organizerId, ...ids]))
}

export function isInvited(event: ScheduleEvent, userId: string, members: ServerMember[]) {
  return getInviteeIds(event, members).includes(userId)
}

/** A single-occurrence answer overrides the whole-series answer. */
export function getResponse(event: ScheduleEvent, key: string, userId: string): RsvpStatus | null {
  return event.occurrenceResponses?.[key]?.[userId] ?? event.seriesResponses?.[userId] ?? null
}

export function applyResponse(
  event: ScheduleEvent,
  key: string,
  userId: string,
  status: RsvpStatus,
  scope: RsvpScope
): ScheduleEvent {
  if (scope === 'series' || !event.recurrence) {
    const occurrenceResponses = Object.fromEntries(
      Object.entries(event.occurrenceResponses || {}).map(([k, v]) => {
        const { [userId]: _drop, ...rest } = v
        return [k, rest]
      }),
    )
    return {
      ...event,
      seriesResponses: { ...event.seriesResponses, [userId]: status },
      occurrenceResponses,
    }
  }
  return {
    ...event,
    occurrenceResponses: {
      ...event.occurrenceResponses,
      [key]: { ...event.occurrenceResponses?.[key], [userId]: status },
    },
  }
}

export function summarizeResponses(event: ScheduleEvent, key: string, members: ServerMember[]) {
  const groups: Record<RsvpStatus | 'pending', ServerMember[]> = {
    accepted: [],
    tentative: [],
    declined: [],
    pending: [],
  }
  for (const id of getInviteeIds(event, members)) {
    const member = members.find((m) => m.id === id) ?? { id, name: 'Unknown member', avatar: '' }
    groups[getResponse(event, key, id) ?? 'pending'].push(member)
  }
  return groups
}

export function describeRecurrence(r: ScheduleEventRecurrence | null, start: Date) {
  if (!r) return 'Does not repeat'
  const every = r.interval > 1 ? `Every ${r.interval} ` : 'Every '
  let base = ''
  if (r.freq === 'daily') base = r.interval > 1 ? `${every}days` : 'Daily'
  else if (r.freq === 'weekly') {
    const days = (r.weekdays?.length ? r.weekdays : [start.getDay()])
      .slice()
      .sort((a, b) => a - b)
      .map((d) => WEEKDAY_SHORT[d])
      .join(', ')
    base = `${r.interval > 1 ? `${every}weeks` : 'Weekly'} on ${days}`
  } else base = `${r.interval > 1 ? `${every}months` : 'Monthly'} on day ${start.getDate()}`
  if (r.until) base += ` · until ${format(parseISO(r.until), 'MMM d, yyyy')}`
  else if (r.count) base += ` · ${r.count} times`
  return base
}

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function googleMapsEmbedUrl(address: string) {
  return `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`
}

export function googleMapsUrl(address: string) {
  const trimmed = (address || '').trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`
}

export function countPendingInvites(list: ScheduleEvent[], userId: string, members: ServerMember[], days = 30) {
  const now = new Date()
  return expandEvents(list, now, addDays(now, days))
    .filter((o) => isAfter(o.end, now) && isInvited(o.event, userId, members) && !getResponse(o.event, o.key, userId)).length
}

// ---------------------------------------------------------------------------
// Reactive Cache Store
// ---------------------------------------------------------------------------

interface GuildScheduleState {
  events: ScheduleEvent[]
  members: ServerMember[]
  channels: ServerChannel[]
  loading: boolean
  error: string | null
}

const scheduleCache = new Map<string, GuildScheduleState>()
const inFlightScheduleFetches = new Map<string, Promise<void>>()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

const EMPTY_SCHEDULE: GuildScheduleState = { events: [], members: [], channels: [], loading: false, error: null }

export function getCachedSchedule(guildId: string | null | undefined): GuildScheduleState {
  if (!guildId) {
    return EMPTY_SCHEDULE
  }
  return scheduleCache.get(guildId) ?? EMPTY_SCHEDULE
}

export async function fetchSchedule(guildId: string): Promise<void> {
  const existing = inFlightScheduleFetches.get(guildId)
  if (existing) {
    return existing
  }
  const promise = _doFetchSchedule(guildId).finally(() => {
    inFlightScheduleFetches.delete(guildId)
  })
  inFlightScheduleFetches.set(guildId, promise)
  return promise
}

async function _doFetchSchedule(guildId: string): Promise<void> {
  const prev = scheduleCache.get(guildId)
  scheduleCache.set(guildId, {
    events: prev?.events ?? [],
    members: prev?.members ?? [],
    channels: prev?.channels ?? [],
    loading: true,
    error: null,
  })
  notify()

  try {
    const data = await getSchedule(guildId)
    scheduleCache.set(guildId, {
      events: data.events || [],
      members: data.members || [],
      channels: data.channels || [],
      loading: false,
      error: null,
    })
  } catch (err: unknown) {
    scheduleCache.set(guildId, {
      events: prev?.events ?? [],
      members: prev?.members ?? [],
      channels: prev?.channels ?? [],
      loading: false,
      error: err instanceof Error ? err.message : 'Failed to load schedule',
    })
  } finally {
    notify()
  }
}

export function useScheduleStore(guildId: string | null | undefined) {
  const subscribe = useCallback((listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  const state = useSyncExternalStore(
    subscribe,
    () => getCachedSchedule(guildId),
    () => getCachedSchedule(guildId)
  )

  useEffect(() => {
    if (guildId) {
      void fetchSchedule(guildId)
    }
  }, [guildId])

  const createEvent = async (data: Partial<ScheduleEvent>) => {
    if (!guildId) return null
    const res = await createScheduleEvent(guildId, data)
    await fetchSchedule(guildId)
    return res.event
  }

  const updateEvent = async (eventId: string, data: Partial<ScheduleEvent>) => {
    if (!guildId) return null
    const res = await updateScheduleEvent(guildId, eventId, data)
    await fetchSchedule(guildId)
    return res.event
  }

  const deleteEvent = async (eventId: string, occurrence?: string) => {
    if (!guildId) return
    await deleteScheduleEvent(guildId, eventId, occurrence)
    await fetchSchedule(guildId)
  }

  const respondToEvent = async (eventId: string, key: string, status: RsvpStatus, scope: RsvpScope) => {
    if (!guildId) return null
    const res = await respondScheduleEvent(guildId, eventId, key, status, scope)
    await fetchSchedule(guildId)
    return res.event
  }

  return {
    ...state,
    refresh: () => (guildId ? fetchSchedule(guildId) : Promise.resolve()),
    createEvent,
    updateEvent,
    deleteEvent,
    respondToEvent,
  }
}
