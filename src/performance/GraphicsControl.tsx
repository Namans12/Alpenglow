import type { QualityMode, QualityTier } from './quality'
import './graphics.css'

export function GraphicsControl({ mode, tier, onChange }: { mode: QualityMode; tier: QualityTier; onChange: (mode: QualityMode) => void }) {
  return <div className="graphics-control">
    <label htmlFor="graphics-quality">Graphics</label>
    <select id="graphics-quality" aria-label="Graphics quality" value={mode} onChange={e => onChange(e.target.value as QualityMode)}>
      <option value="auto">Auto</option>
      <option value="high">High</option>
      <option value="balanced">Balanced</option>
      <option value="low">Low</option>
    </select>
    {mode === 'auto' && <span className="graphics-control__tier">{tier}</span>}
  </div>
}
