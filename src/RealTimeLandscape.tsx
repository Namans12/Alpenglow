import { useEffect, useMemo, type CSSProperties } from 'react'
import './rtl.css'
import { computeScene } from './core/scene'
import { useSceneTime } from './core/time'
import type { WeatherState } from './core/weather'
import { Birds, Fireflies } from './layers/Ambient'
import { CloudSystem } from './layers/Clouds'
import { Forest } from './layers/Forest'
import { Cabin } from './layers/House'
import { Fog, Lake } from './layers/Lake'
import { Meadow } from './layers/Meadow'
import { Moon } from './layers/Moon'
import { Mountains } from './layers/Mountains'
import { Scrubber } from './layers/Scrubber'
import { Sky } from './layers/Sky'
import { ShootingStar, Stars } from './layers/Stars'
import { Sun } from './layers/Sun'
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
        aria-label="Mountain lake landscape reflecting the current time of day"
      >
        <Sky palette={scene.sky} bloomX={scene.sun.x} glare={scene.glare} />
        <Stars opacity={scene.starOpacity} />
        <ShootingStar active={scene.flags.isNight} />
        <Moon
          moon={scene.moon}
          daylight={scene.sky.lightIntensity}
          dim={1 - scene.weather.cloudDensity * 0.75}
        />
        <Sun sun={scene.sun} glare={scene.glare} dim={1 - scene.weather.cloudDensity * 0.8} />
        <CloudSystem
          clouds={scene.clouds}
          wind={scene.wind}
          palette={scene.sky}
          glare={scene.glare}
        />
        <Mountains palette={scene.sky} />
        <Forest palette={scene.sky} />
        <Lake palette={scene.sky} glitter={scene.glitter} wind={scene.wind} />
        <Fog amount={scene.clouds.fog} palette={scene.sky} />
        <Meadow palette={scene.sky} wind={scene.wind} />
        <Cabin palette={scene.sky} windowsLit={scene.flags.windowsLit} wind={scene.wind} />
        <Birds active={scene.flags.birdsActive} />
        <Fireflies active={scene.flags.firefliesActive} />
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
