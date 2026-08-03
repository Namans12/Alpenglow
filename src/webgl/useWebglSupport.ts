import { useState } from 'react'
import { detectWebglCapability, type WebglCapability } from './support'

/**
 * Detected once per mount via a lazy useState initialiser — cheap (creates
 * one throwaway canvas) and stable for the component's lifetime. jsdom (the
 * test environment) has no WebGL2 implementation, so this always reports
 * unsupported under test, which is exactly the fallback path every consumer
 * must handle anyway.
 */
export function useWebglSupport(): WebglCapability {
  const [capability] = useState(() => detectWebglCapability())
  return capability
}
