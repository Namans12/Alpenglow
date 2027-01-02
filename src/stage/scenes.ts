// A "stage" is one path-traced place, baked once per light direction. The engine
// (time, place, weather -> light) knows nothing about what is in the picture, so a
// new layout is a new asset folder plus an entry here.
export interface StageScene {
  id: string
  label: string
  dir: string
  /** Horizontal field of view of the bake, degrees. */
  hfov: number
  aspect: number
  /** Horizon height measured from the top of the image, 0..1. */
  horizon: number
  eyeHeight: number
  /** Which part of the picture to keep when the window is narrower than the bake. */
  focusX: number
  /** Baked light directions: elevation rings and their azimuths (degrees, 0 = into the picture, negative = left). */
  rings: { el: number; az: number[] }[]
  /** Radiance represented by a full-scale lamp texel. */
  lampScale: number
  chimney: { x: number; y: number; size: number } | null
  /** Where the place really is, for its own weather and daylight. */
  home: ScenePlace
  /** 'follow': snow lies when the chosen weather says so. 'home': the ground keeps the season of the real place. 'never': no snow. */
  ground: 'follow' | 'home' | 'never'
  /** Bakes of the same view at other times of year. White ground always shows winter. */
  seasons?: Partial<Record<Season, string>>
  /** First day of the year of each season at the real place. Without one, only the snow changes the picture. */
  calendar?: [day: number, season: Season][]
  /** What comes down from the tree in a season, as [red, green, blue, size], and 1 for the five points of a maple leaf. */
  falling?: Partial<Record<Season, [number, number, number, number, number?]>>
  /** Set on the picture being shown: what is falling in it. */
  drift?: [number, number, number, number, number?]
  /** How strongly the lamps light the leaves that drift past. */
  streetlit?: number
  /** How bright the eye takes daylight here; more than 1 where walls shade most of the picture. */
  daylight?: number
  /** Haziness of the air by comparison with the other places; 1 when absent. */
  air?: number
  /** Distance to the nearest far shore, metres, where the water ends in a visible waterline. */
  shore?: number
  /** Side of the picture with open sky for the clock. */
  clock?: 'right'
  /** The season on the picker's thumbnail. */
  cover?: Season
  aurora?: boolean
  /** The mirror under the picture is not a lake but the puddles that rain leaves in its paving. */
  puddles?: boolean
  /** Height of a raised part of that paving, metres above the rest. */
  terrace?: number
  /** Height of the part below a step in that paving, metres; negative. */
  sunken?: number
  /** Has a layer of lit rooms, which come on one by one in the evening and go dark late at night. */
  rooms?: boolean
  /** Colour of the flag that flies in it, in linear light; where it hangs is in meta.json. */
  flag?: [number, number, number]
  /** Lines of prayer flags that show the wind; where they hang is in meta.json. */
  prayers?: boolean
  /** A tower with twenty thousand flash lamps: where some of them sit is in meta.json. They go off for five minutes on the hour. */
  sparkles?: boolean
  /** Has a layer lit by open flames, and their places in meta.json. */
  flames?: boolean
  fireflies?: boolean
  /** A big city: its windows stay lit later, and no snow line crosses its towers. */
  city?: boolean
  /** Standing on a paved deck: how far below the eye it lies, metres. Rain leaves a shine on it. */
  deck?: number
  /** Sitting in the bow of a boat on a silty canal: how far below the eye its deck lies, metres. Rain leaves a shine on the planks. */
  boat?: number
  /** Flooded terraces: the height of one step between them, metres. `boat` is then the eye above the paving. */
  paddies?: number
  /** People passing by: how many there are at the busiest hour. */
  walkers?: number
  /** A pool on a terrace high above the sea: how far down the sea lies, metres. `eyeHeight` is above the pool, `boat` above the paving. */
  caldera?: number
  /** An open sea that breaks on the rocks, with a lighthouse: sea.bin and meta.json say how the swell comes in and where the lamp stands. */
  sea?: boolean
  /** Has a running fountain (its water is in meta.json) on a paved terrace this far below the eye, metres. */
  fountain?: number
  /** We stand under the roof of a house beside a pond: how far the house turns from the view, radians, metres to the drip line beside us and to the end of the eaves ahead. */
  eaves?: { turn: number; side: number; end: number }
  /** Hot drinks on the table, whose steam shows in still, dry air: [x, y] of each. */
  mugs?: [[number, number], [number, number]]
}
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export interface ScenePlace {
  name: string; latitude: number; longitude: number; zone: string
  /** Mean temperature of the coldest and the warmest month, for when its own report has not arrived. */
  months: [number, number]
}

export const LAKE_CABIN: StageScene = {
  id: 'lake-cabin', label: 'Lake cabin', dir: '/stage/lake-cabin', hfov: 58, aspect: 16 / 9,
  horizon: 0.5 + 0.055 * 16 / 9, eyeHeight: 3.55, focusX: 0.66,
  rings: [
    { el: 4, az: [0, -45, -90, -135, -180, -225] },
    { el: 18, az: [0, -45, -90, -135, -180, -225] },
    { el: 42, az: [0, -60, -120, -180, -240] },
    { el: 80, az: [-90] },
  ],
  lampScale: 1, chimney: { x: 0.836, y: 0.385, size: 0.012 },
  home: { name: 'Jackson Lake, Wyoming', latitude: 43.89, longitude: -110.68, zone: 'America/Denver', months: [-9, 16] }, ground: 'follow', fireflies: true, air: 0.8, shore: 1500,
}
export const NORDIC_FJORD: StageScene = {
  ...LAKE_CABIN, id: 'nordic-fjord', label: 'Nordic fjord', dir: '/stage/nordic-summer',
  seasons: { summer: '/stage/nordic-summer', winter: '/stage/nordic-winter' }, cover: 'winter',
  eyeHeight: 3.75, focusX: 0.7, chimney: { x: 0.6882, y: 0.3451, size: 0.007 },
  home: { name: 'Ersfjord, Norway', latitude: 69.701, longitude: 18.585, zone: 'Europe/Oslo', months: [-4, 12] }, ground: 'home', fireflies: false, aurora: true, air: 1, shore: undefined,
}
export const FUJI_LAKE: StageScene = {
  ...LAKE_CABIN, id: 'fuji-lake', label: 'Fuji lake', dir: '/stage/fuji-spring',
  seasons: { spring: '/stage/fuji-spring', summer: '/stage/fuji-summer', autumn: '/stage/fuji-autumn', winter: '/stage/fuji-winter' }, cover: 'spring',
  // By this lake, 830 m up, the cherries open in the second week of April and the maples turn in early November.
  calendar: [[1, 'winter'], [91, 'spring'], [121, 'summer'], [294, 'autumn'], [335, 'winter']],
  falling: { spring: [0.93, 0.76, 0.81, 1], autumn: [0.45, 0.14, 0.03, 1.7] },
  eyeHeight: 2.85, focusX: 0.6, chimney: null, air: 0.5, shore: 930, clock: 'right',
  home: { name: 'Lake Kawaguchi, Japan', latitude: 35.523, longitude: 138.746, zone: 'Asia/Tokyo', months: [-1, 23] }, ground: 'home', fireflies: false,
}
export const INDIA_LANE: StageScene = {
  ...LAKE_CABIN, id: 'india-lane', label: 'Indian lane', dir: '/stage/india-lane',
  eyeHeight: 2.1, focusX: 0.66, chimney: null, air: 1, shore: undefined, daylight: 1.6, puddles: true, terrace: 0.45, sunken: -0.3, rooms: true, flames: true, flag: [0.88, 0.235, 0.018],
  home: { name: 'Ahmedabad, India', latitude: 23.03, longitude: 72.58, zone: 'Asia/Kolkata', months: [20, 33] }, ground: 'never', fireflies: false,
}
export const NEW_YORK: StageScene = {
  ...LAKE_CABIN, id: 'new-york', label: 'New York terrace', dir: '/stage/new-york-summer',
  seasons: { summer: '/stage/new-york-summer', winter: '/stage/new-york-winter' }, cover: 'summer',
  // Flowers go out after the last frosts of April, and box and small firs take their place in November.
  calendar: [[1, 'winter'], [105, 'summer'], [319, 'winter']],
  horizon: 0.44, eyeHeight: 162, focusX: 0.24, chimney: null, air: 0.55, shore: undefined, clock: 'right', rooms: true, daylight: 1.6, city: true, deck: 2.4, mugs: [[0.204, 0.761], [0.1426, 0.767]],
  home: { name: 'New York City', latitude: 40.764, longitude: -73.956, zone: 'America/New_York', months: [1, 25] }, ground: 'follow', fireflies: false,
}
export const ITALIAN_VILLA: StageScene = {
  ...LAKE_CABIN, id: 'italian-villa', label: 'Italian villa', dir: '/stage/villa-summer',
  seasons: { summer: '/stage/villa-summer', autumn: '/stage/villa-autumn', winter: '/stage/villa-winter' }, cover: 'summer',
  // The lemon trees come out of the lemon house at the end of March and go back in at the start of December.
  calendar: [[1, 'winter'], [84, 'summer'], [288, 'autumn'], [336, 'winter']],
  falling: { autumn: [0.36, 0.12, 0.025, 1.5] },
  horizon: 0.55, eyeHeight: 14.7, focusX: 0.4, chimney: null, air: 0.7, shore: undefined, clock: 'right', rooms: true, daylight: 1.35, fountain: 2.7,
  home: { name: 'Varenna, Lake Como', latitude: 46.01, longitude: 9.28, zone: 'Europe/Rome', months: [4, 24] }, ground: 'follow', fireflies: true,
}
export const KYOTO_GARDEN: StageScene = {
  ...LAKE_CABIN, id: 'kyoto-garden', label: 'Kyoto garden', dir: '/stage/kyoto-spring',
  seasons: { spring: '/stage/kyoto-spring', summer: '/stage/kyoto-summer', autumn: '/stage/kyoto-autumn', winter: '/stage/kyoto-winter' }, cover: 'autumn',
  // Cherries open in the last days of March; the maples turn in the second week of November and are bare by mid-December.
  calendar: [[1, 'winter'], [84, 'spring'], [121, 'summer'], [312, 'autumn'], [346, 'winter']],
  falling: { spring: [0.93, 0.76, 0.81, 1], autumn: [0.30, 0.055, 0.016, 1.8, 1] },
  horizon: 0.44, eyeHeight: 2.45, focusX: 0.55, chimney: null, air: 1, shore: undefined, rooms: true, daylight: 3, lampScale: 0.75, fountain: 1.88, mugs: [[0.8037, 0.8212], [0.7853, 0.772]],
  eaves: { turn: Math.atan(0.25), side: 0.786, end: 11.5 },
  home: { name: 'Kyoto, Japan', latitude: 35.03, longitude: 135.79, zone: 'Asia/Tokyo', months: [4, 28] }, ground: 'follow', fireflies: true,
}
export const UDAIPUR_LAKE: StageScene = {
  ...LAKE_CABIN, id: 'udaipur-lakefront', label: 'Udaipur lakefront', dir: '/stage/udaipur-green',
  seasons: { summer: '/stage/udaipur-green', winter: '/stage/udaipur-dry' }, cover: 'winter',
  // The monsoon turns the Aravalli hills green in early July; by mid-November the grass has gone to straw again.
  calendar: [[1, 'winter'], [186, 'summer'], [319, 'winter']],
  horizon: 0.5, eyeHeight: 3.75, focusX: 0.8, chimney: null, air: 1, shore: 740, rooms: true, flames: true,
  home: { name: 'Lake Pichola, Udaipur', latitude: 24.57, longitude: 73.683, zone: 'Asia/Kolkata', months: [16, 32] }, ground: 'never', fireflies: false,
}
export const MAPLE_STREET: StageScene = {
  ...LAKE_CABIN, id: 'maple-street', label: 'Maple street', dir: '/stage/street-spring',
  seasons: { spring: '/stage/street-spring', summer: '/stage/street-summer', autumn: '/stage/street-autumn', winter: '/stage/street-winter' }, cover: 'autumn',
  // Maples leaf out in the last days of April, turn in late September and are bare by the second week of November.
  calendar: [[1, 'winter'], [115, 'spring'], [152, 'summer'], [270, 'autumn'], [315, 'winter']],
  falling: { spring: [0.93, 0.76, 0.81, 1], autumn: [0.36, 0.15, 0.035, 1.7, 1] },
  horizon: 0.58, eyeHeight: 1.62, focusX: 0.8, chimney: null, air: 1, shore: undefined, puddles: true, terrace: 0.16, rooms: true, daylight: 1.7, streetlit: 0.2,
  home: { name: 'Woodstock, Vermont', latitude: 43.624, longitude: -72.519, zone: 'America/New_York', months: [-8, 20] }, ground: 'follow', fireflies: true,
}
export const KERALA_BACKWATERS: StageScene = {
  ...LAKE_CABIN, id: 'kerala-backwaters', label: 'Kerala backwaters', dir: '/stage/kerala-backwaters',
  horizon: 0.57, eyeHeight: 2.3, focusX: 0.42, chimney: null, air: 1.1, shore: undefined, rooms: true, daylight: 1.3, boat: 1.25, mugs: [[0.1562, 0.8176], [0, 0]],
  home: { name: 'Alappuzha, Kerala', latitude: 9.498, longitude: 76.339, zone: 'Asia/Kolkata', months: [26, 29] }, ground: 'never', fireflies: false,
}
/** An invented village in the hills north of Ubud, with Mount Agung behind. */
export const BALI_TERRACES: StageScene = {
  ...LAKE_CABIN, id: 'bali-terraces', label: 'Bali terraces', dir: '/stage/bali-terraces',
  hfov: 64, horizon: 0.46, eyeHeight: 4.5, focusX: 0.5, chimney: null, air: 1.1, shore: undefined, clock: 'right', daylight: 1.3, boat: 1.6, paddies: 0.7, mugs: [[0.1416, 0.654], [0, 0]],
  home: { name: 'Tegallalang, Bali', latitude: -8.433, longitude: 115.279, zone: 'Asia/Makassar', months: [25, 27] }, ground: 'never', fireflies: true,
}
/** An invented light on a coast like that of Galloway. */
export const LIGHTHOUSE: StageScene = {
  ...LAKE_CABIN, id: 'lighthouse-headland', label: 'Lighthouse', dir: '/stage/lighthouse-headland',
  hfov: 64, horizon: 0.39, eyeHeight: 16, focusX: 0.47, chimney: null, air: 1, shore: undefined, clock: 'right', rooms: true, daylight: 1.25, sea: true,
  home: { name: 'Mull of Galloway, Scotland', latitude: 54.635, longitude: -4.857, zone: 'Europe/London', months: [5, 15] }, ground: 'follow', fireflies: false,
}
/** An invented canal, like those of the Grachtengordel. */
export const AMSTERDAM_CANAL: StageScene = {
  ...LAKE_CABIN, id: 'amsterdam-canal', label: 'Amsterdam canal', dir: '/stage/amsterdam-summer',
  seasons: { summer: '/stage/amsterdam-summer', autumn: '/stage/amsterdam-autumn', winter: '/stage/amsterdam-winter' }, cover: 'autumn',
  // Elms leaf out around 20 April, are golden from the second week of October and bare by the last week of November.
  calendar: [[1, 'winter'], [110, 'summer'], [283, 'autumn'], [329, 'winter']],
  falling: { autumn: [0.46, 0.31, 0.06, 1.1] },
  hfov: 64, horizon: 0.49, eyeHeight: 2.9, focusX: 0.55, chimney: null, air: 1.1, shore: undefined, clock: 'right', rooms: true, daylight: 1.3, boat: 1.75, streetlit: 0.15,
  home: { name: 'Amsterdam', latitude: 52.37, longitude: 4.89, zone: 'Europe/Amsterdam', months: [4, 18] }, ground: 'follow', fireflies: false,
}
/** An invented monastery in a valley like that of the Spiti, its slopes and river plain grown by simulated erosion. */
export const MONASTERY: StageScene = {
  ...LAKE_CABIN, id: 'himalayan-monastery', label: 'Monastery', dir: '/stage/himalayan-monastery',
  hfov: 64, horizon: 0.5, eyeHeight: 1.75, focusX: 0.62, chimney: null, air: 0.5, shore: undefined, puddles: true, rooms: true, flames: true, prayers: true, daylight: 1.15,
  home: { name: 'Spiti Valley, Himachal', latitude: 32.3, longitude: 78.01, zone: 'Asia/Kolkata', months: [-10, 15] }, ground: 'follow', fireflies: false,
}
/** An invented balcony on a hill over the roofs of the seventh arrondissement, half as far from the tower as such balconies are. */
export const PARIS_ROOFTOP: StageScene = {
  ...LAKE_CABIN, id: 'paris-rooftop', label: 'Paris rooftop', dir: '/stage/paris-summer',
  seasons: { summer: '/stage/paris-summer', winter: '/stage/paris-winter' },
  // Plane trees leaf out around 15 April and are bare by mid November.
  calendar: [[1, 'winter'], [105, 'summer'], [319, 'winter']],
  hfov: 64, horizon: 0.5, eyeHeight: 1.62, focusX: 0.55, chimney: null, air: 1.1, shore: undefined, puddles: true, rooms: true, sparkles: true, daylight: 1.2,
  home: { name: 'Paris', latitude: 48.86, longitude: 2.3, zone: 'Europe/Paris', months: [3, 18] }, ground: 'follow', fireflies: false,
}
export const SCENES = [LAKE_CABIN, NORDIC_FJORD, FUJI_LAKE, INDIA_LANE, NEW_YORK, ITALIAN_VILLA, KYOTO_GARDEN, UDAIPUR_LAKE, MAPLE_STREET, KERALA_BACKWATERS, BALI_TERRACES, LIGHTHOUSE, AMSTERDAM_CANAL, MONASTERY, PARIS_ROOFTOP]
export const sceneById = (id: string | null | undefined) => SCENES.find(s => s.id === id) ?? LAKE_CABIN

/** Days since the start of the year, from 1, by the viewer's calendar. */
export const dayOfYear = (d: Date) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 86_400_000) + 1
/** The season to show at the real place, for a date and the state of its ground. */
export function seasonOf(scene: StageScene, white: boolean, date: Date): Season {
  if (white) return 'winter'
  const day = dayOfYear(date)
  return scene.calendar?.reduce((now, [from, s]) => day >= from ? s : now, scene.calendar[scene.calendar.length - 1][1]) ?? 'summer'
}
const pictures = new Map<string, StageScene>()
/** The bake to show. The same object every time, so it can key an effect. */
export function pictureFor(scene: StageScene, white: boolean, date: Date): StageScene {
  const season = seasonOf(scene, white, date), dir = scene.seasons?.[season], drift = scene.falling?.[season]
  if (!dir || (dir === scene.dir && !drift)) return scene
  if (!pictures.has(dir)) pictures.set(dir, { ...scene, dir, drift })
  return pictures.get(dir)!
}
export const thumbOf = (scene: StageScene) => `${scene.seasons?.[scene.cover ?? 'summer'] ?? scene.dir}/thumb.webp`

export interface LayerWeight { name: string; weight: number }

/** Bilinear weights over the baked directions; they always sum to 1. */
export function lightWeights(scene: StageScene, azDeg: number, elDeg: number): LayerWeight[] {
  const { rings } = scene
  const el = Math.max(rings[0].el, Math.min(rings[rings.length - 1].el, elDeg))
  let r = 0
  while (r < rings.length - 2 && el > rings[r + 1].el) r++
  const t = (el - rings[r].el) / (rings[r + 1].el - rings[r].el)
  const out = new Map<string, number>()
  const add = (ring: StageScene['rings'][number], w: number) => {
    if (w < 1e-4) return
    // Fold anything right of the picture onto the nearer end of the baked arc.
    let az = ((azDeg % 360) + 360) % 360 - 360
    const min = ring.az[ring.az.length - 1]
    if (az < min) az = az < (min - 360) / 2 ? 0 : min
    az = Math.min(0, Math.max(min, az))
    let i = 0
    while (i < ring.az.length - 2 && az < ring.az[i + 1]) i++
    const a = ring.az[i], b = ring.az[i + 1] ?? a, f = a === b ? 0 : (az - a) / (b - a)
    for (const [az2, w2] of [[a, 1 - f], [b, f]] as const) {
      if (w * w2 > 1e-4) { const n = `sun_${ring.el}_${-az2}`; out.set(n, (out.get(n) ?? 0) + w * w2) }
    }
  }
  add(rings[r], 1 - t); add(rings[r + 1], t)
  return [...out].map(([name, weight]) => ({ name, weight }))
}
