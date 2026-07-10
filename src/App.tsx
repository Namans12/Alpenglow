import { useLiveWeather } from './core/liveWeather'
import { RealTimeLandscape } from './RealTimeLandscape'

export default function App() {
  // Live conditions from Open-Meteo once the viewer grants location access;
  // until then (or on denial/offline) both props fall back to the built-in
  // seeded ambient weather and the default latitude.
  const { weather, latitude } = useLiveWeather()
  return (
    <RealTimeLandscape
      weather={weather}
      latitude={latitude}
      style={{ position: 'fixed', inset: 0 }}
    />
  )
}
