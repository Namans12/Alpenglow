import { useEffect, useState } from 'react'

function formatClock(date: Date): string {
  const h = date.getHours()
  const displayHour = h % 12 === 0 ? 12 : h % 12
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${displayHour}:${mm} ${h < 12 ? 'AM' : 'PM'}`
}

export function ClockReadout() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return <div className="rtl-clock"><time dateTime={now.toISOString()}>{formatClock(now)}</time><span>{now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span></div>
}
