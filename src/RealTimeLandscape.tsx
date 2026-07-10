import { useEffect, useMemo, type CSSProperties } from 'react'
import './rtl.css'
import { computeScene } from './core/scene'
import { useSceneTime } from './core/time'
import type { WeatherState } from './core/weather'
import { Birds, Fireflies } from './layers/Ambient'
import { Clouds } from './layers/Clouds'
import { House } from './layers/House'
import { Moon } from './layers/Moon'
import { Mountains } from './layers/Mountains'
import { Scrubber } from './layers/Scrubber'
import { Sky } from './layers/Sky'
import { ShootingStar, Stars } from './layers/Stars'
import { Sun } from './layers/Sun'
import { Trees } from './layers/Trees'
import { WeatherLayer } from './layers/WeatherLayer'

export interface RealTimeLandscapeProps {
  latitude?: number
  weather?: WeatherState
  className?: string
  style?: CSSProperties
}

export function RealTimeLandscape({
  latitude = 28,
  weather,
  className,
  style,
}: RealTimeLandscapeProps) {
  const time = useSceneTime()
  const { toggleMode } = time

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 't' && e.key !== 'T') return
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      )
        return
      toggleMode()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleMode])

  const scene = useMemo(
    () => computeScene(time.date, { latitude, weather }),
    [time.date, latitude, weather],
  )

  return (
    <div className={className ? `rtl-root ${className}` : 'rtl-root'} style={style}>
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Landscape reflecting the current time of day"
      >
        <Sky palette={scene.sky} />
        <Stars opacity={scene.starOpacity} />
        <ShootingStar active={scene.flags.isNight} />
        <Moon moon={scene.moon} skyTop={scene.sky.top} />
        <Sun sun={scene.sun} />
        <Mountains lightIntensity={scene.sky.lightIntensity} ambient={scene.sky.ambient} />
        <Trees lightIntensity={scene.sky.lightIntensity} />
        <House
          windowsLit={scene.flags.windowsLit}
          lightIntensity={scene.sky.lightIntensity}
          campfire={scene.flags.firefliesActive}
        />
        <Birds active={scene.flags.birdsActive} />
        <Fireflies active={scene.flags.firefliesActive} />
        <Clouds density={scene.weather.cloudDensity} lightIntensity={scene.sky.lightIntensity} />
        <WeatherLayer weather={scene.weather} />
      </svg>
      {time.mode === 'scrub' && (
        <Scrubber
          minutes={time.scrubMinutes}
          playSpeed={time.playSpeed}
          onMinutes={time.setScrubMinutes}
          onSpeed={time.setPlaySpeed}
        />
      )}
    </div>
  )
}
