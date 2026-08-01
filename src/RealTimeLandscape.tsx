import { useEffect, useMemo, type CSSProperties } from 'react'
import './rtl.css'
import { computeScene } from './core/scene'
import { useSceneTime } from './core/time'
import type { WeatherState } from './core/weather'
import { Birds, Fireflies } from './layers/Ambient'
import { CloudSystem } from './layers/Clouds'
import { Forest } from './layers/Forest'
import { GodRays } from './layers/GodRays'
import { Halo22 } from './layers/Halo'
import { Cabin } from './layers/House'
import { Fog, Lake } from './layers/Lake'
import { Meadow } from './layers/Meadow'
import { Moon } from './layers/Moon'
import { Mountains } from './layers/Mountains'
import { Rainbow } from './layers/Rainbow'
import { Scrubber } from './layers/Scrubber'
import { Sky } from './layers/Sky'
import { ShootingStar, Stars } from './layers/Stars'
import { Sun } from './layers/Sun'
import { WeatherLayer } from './layers/WeatherLayer'

/**
 * Static finishing pass: a soft vignette that draws the eye toward the
 * sun→reflection→cabin path, plus a very restrained grain overlay for the
 * screen-print tactility. Both are non-animated and cheap to composite.
 */
function Finish() {
  return (
    <g data-testid="finish" pointerEvents="none" aria-hidden="true">
      <defs>
        <radialGradient id="rtl-vignette" cx="0.5" cy="0.46" r="0.75">
          <stop offset="55%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
        </radialGradient>
        <filter id="rtl-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
      <rect width="1600" height="900" fill="url(#rtl-vignette)" />
      <rect width="1600" height="900" filter="url(#rtl-grain)" opacity="0.045" style={{ mixBlendMode: 'overlay' as const }} />
    </g>
  )
}

export interface RealTimeLandscapeProps {
  latitude?: number
  weather?: WeatherState
  className?: string
  style?: CSSProperties
  /** Dev preview: park the scene at a fixed minute and hide the scrubber. */
  devOverride?: {
    minutes?: number
    latitude?: number
    weather?: WeatherState
  }
}

export function RealTimeLandscape({
  latitude = 28,
  weather,
  className,
  style,
  devOverride,
}: RealTimeLandscapeProps) {
  const time = useSceneTime(
    devOverride?.minutes != null
      ? { initialScrubMinutes: devOverride.minutes }
      : undefined,
  )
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
    () =>
      computeScene(time.date, {
        latitude: devOverride?.latitude ?? latitude,
        weather: devOverride?.weather ?? weather,
      }),
    [time.date, latitude, weather, devOverride],
  )

  return (
    <div className={className ? `rtl-root ${className}` : 'rtl-root'} style={style}>
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Mountain lake landscape reflecting the current time of day"
      >
        <Sky
          palette={scene.sky}
          bloomX={scene.sun.x}
          glare={scene.glare}
          optics={scene.optics}
          sunElevationDeg={scene.sun.elevationDeg}
          haze={scene.weather.hazeAmount ?? 0.15}
        />
        <Stars opacity={scene.starOpacity} />
        <ShootingStar active={scene.flags.isNight} />
        <Moon
          moon={scene.moon}
          daylight={scene.sky.lightIntensity}
          dim={1 - scene.weather.cloudDensity * 0.75}
        />
        {scene.moon.visible && scene.moon.illumination > 0.15 && (
          <Halo22
            cx={scene.moon.x * 1600}
            cy={scene.moon.y * 900}
            strength={scene.optics.halo22}
            warm={false}
          />
        )}
        <Sun
          sun={scene.sun}
          glare={scene.glare}
          optics={scene.optics}
          dim={1 - scene.weather.cloudDensity * 0.8}
          cloudDensity={scene.weather.cloudDensity}
        />
        {scene.sun.visible && (
          <Halo22
            cx={scene.sun.x * 1600}
            cy={scene.sun.y * 900}
            strength={scene.optics.halo22}
            warm
          />
        )}
        <GodRays
          optics={scene.optics}
          palette={scene.sky}
          sunX={scene.sun.x * 1600}
          sunY={scene.sun.y * 900}
        />
        <CloudSystem
          clouds={scene.clouds}
          wind={scene.wind}
          palette={scene.sky}
          glare={scene.glare}
          lighting={scene.lighting}
          sunElevationDeg={scene.sun.elevationDeg}
          windDirX={scene.weather.windDirX ?? 1}
        />
        <Rainbow rainbow={scene.optics.rainbow} />
        <Mountains
          palette={scene.sky}
          lighting={scene.lighting}
          snowLineFrac={scene.weather.snowLineFrac}
        />
        <Forest
          palette={scene.sky}
          lighting={scene.lighting}
          snowCover={scene.weather.snowCover ?? 0}
        />
        <Lake
          palette={scene.sky}
          glitter={scene.glitter}
          wind={scene.wind}
          lighting={scene.lighting}
          weather={scene.weather}
          windowsLit={scene.flags.windowsLit}
        />
        <Fog amount={scene.clouds.fog} palette={scene.sky} />
        <Meadow
          palette={scene.sky}
          wind={scene.wind}
          snowCover={scene.weather.snowCover ?? 0}
        />
        <Cabin
          palette={scene.sky}
          windowsLit={scene.flags.windowsLit}
          wind={scene.wind}
          lighting={scene.lighting}
          snowCover={scene.weather.snowCover ?? 0}
        />
        <Birds active={scene.flags.birdsActive} />
        <Fireflies active={scene.flags.firefliesActive} />
        <WeatherLayer weather={scene.weather} />
        <Finish />
      </svg>
      {time.mode === 'scrub' && !devOverride && (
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
