import { useState } from 'react'
import { detectThreeCapability, type ThreeCapability } from './support'

export function useThreeSupport(): ThreeCapability {
  const [capability] = useState(() => detectThreeCapability())
  return capability
}
