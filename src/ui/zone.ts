/** Minutes to add to UTC for wall-clock time in `zone` at `date`; the device's own zone when omitted. */
export function zoneOffset(date: Date, zone?: string): number {
  if (!zone) return -date.getTimezoneOffset()
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(date).map(x => [x.type, Number(x.value)]))
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(date.getTime() / 60_000) * 60_000) / 60_000)
  } catch { return -date.getTimezoneOffset() }
}
/** Minutes past midnight on a wall clock in `zone`. */
export const localMinutes = (date: Date, zone?: string) => (((Math.floor(date.getTime() / 60_000) + zoneOffset(date, zone)) % 1440) + 1440) % 1440
/** The instant today when a wall clock in `zone` reads `minutes`. */
export const atLocalMinutes = (date: Date, minutes: number, zone?: string) => new Date(Math.floor(date.getTime() / 60_000) * 60_000 + (minutes - localMinutes(date, zone)) * 60_000)
