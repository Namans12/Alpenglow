export function Scrubber({
  minutes,
  playSpeed,
  onMinutes,
  onSpeed,
}: {
  minutes: number
  playSpeed: number
  onMinutes: (m: number) => void
  onSpeed: (s: number) => void
}) {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
  const mm = String(Math.floor(minutes % 60)).padStart(2, '0')
  return (
    <div className="rtl-scrubber" data-testid="scrubber">
      <span className="rtl-clock">
        {hh}:{mm}
      </span>
      <input
        type="range"
        min={0}
        max={1439}
        value={Math.floor(minutes)}
        onChange={(e) => onMinutes(Number(e.target.value))}
        aria-label="Time of day"
      />
      <select
        value={playSpeed}
        onChange={(e) => onSpeed(Number(e.target.value))}
        aria-label="Play speed"
      >
        <option value={0}>Paused</option>
        <option value={2}>2 min/s</option>
        <option value={10}>10 min/s</option>
        <option value={30}>30 min/s</option>
      </select>
    </div>
  )
}
