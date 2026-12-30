import { useRef } from 'react'
import { GraphicsControl } from './performance/GraphicsControl'
import type { QualityMode, QualityTier } from './performance/quality'

export type PlayerView = 'player' | 'disc' | 'hidden'
export function SettingsPanel({ mode, tier, onQualityChange, playerView, onPlayerViewChange }: {
  mode: QualityMode; tier: QualityTier; onQualityChange: (mode: QualityMode) => void
  playerView: PlayerView; onPlayerViewChange: (view: PlayerView) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button className="settings-trigger glass-surface" aria-label="Open settings" onClick={() => dialog.current?.showModal()}>⚙</button>
    <dialog className="settings-panel glass-surface" ref={dialog} aria-labelledby="settings-title" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <div className="settings-content">
        <header><div><small>MAKE YOURSELF AT HOME</small><h2 id="settings-title">Your atmosphere</h2></div><button aria-label="Close settings" onClick={() => dialog.current?.close()}>×</button></header>
        <h3>Scenery</h3>
        <GraphicsControl mode={mode} tier={tier} onChange={onQualityChange} />
        <p>Auto adapts reflection and rendering resolution to your device. All scenery elements stay present.</p>
        <h3>Music player</h3>
        <label className="settings-row">Appearance<select aria-label="Player appearance" value={playerView} onChange={e => onPlayerViewChange(e.target.value as PlayerView)}><option value="player">Glass player</option><option value="disc">Album disc</option><option value="hidden">Fully hidden</option></select></label>
        <p>Restore a hidden player here. Spotify can keep playing in disc or hidden mode. YouTube pauses whenever its video is hidden.</p>
      </div>
    </dialog>
  </>
}
