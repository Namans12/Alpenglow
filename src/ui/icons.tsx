import type { ReactNode } from 'react'
const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
export const NoteIcon = () => <Icon><path d="M9 18V5.5l10-2V16" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></Icon>
export const SceneIcon = () => <Icon><circle cx="17" cy="7" r="2.6" /><path d="M2.5 19 9 9.5l4.2 6 2.3-3 6 6.5z" /></Icon>
export const FullIcon = () => <Icon><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></Icon>
export const CloseIcon = () => <Icon><path d="M6 6l12 12M18 6 6 18" /></Icon>
export const PlayIcon = () => <Icon><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></Icon>
export const PauseIcon = () => <Icon><path d="M9 6v12M15 6v12" strokeWidth="2.6" /></Icon>
export const NextIcon = () => <Icon><path d="M6 6.5v11l8.5-5.5z" fill="currentColor" /><path d="M18 6.5v11" /></Icon>
export const PrevIcon = () => <Icon><path d="M18 6.5v11L9.5 12z" fill="currentColor" /><path d="M6 6.5v11" /></Icon>
export const LinkIcon = () => <Icon><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Icon>
