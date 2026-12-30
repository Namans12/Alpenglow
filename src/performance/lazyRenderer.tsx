import { lazy, useEffect, type ComponentType } from 'react'

/** A chunk download failure is a renderer failure, not a reason to lose the app. */
export function lazyRenderer<P extends { onFailure?: () => void }>(load: () => Promise<{ default: ComponentType<P> }>) {
  return lazy(() => load().catch(error => {
    console.warn('Scenery renderer could not load; using the lightweight fallback.', error)
    function Unavailable(props: P) {
      useEffect(() => { props.onFailure?.() }, [props.onFailure])
      return null
    }
    return { default: Unavailable }
  }))
}
