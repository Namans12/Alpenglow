/** Water samples only the strip above the shoreline, not the whole scene.
 * Extra margins retain distorted wave samples at both ends of that strip. */
export function reflectionBand(horizon: number): [number,number] {
  const low=Math.max(0,Math.min(0.99,horizon-0.03))
  const high=Math.max(low+0.01,Math.min(1,horizon*2+0.04))
  return [low,high]
}
export function reflectionTargetSize(width:number,height:number,budget:number,band:[number,number]):[number,number] {
  const scale=Math.min(1,budget/Math.max(width,height,1))
  return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale*(band[1]-band[0])))]
}
