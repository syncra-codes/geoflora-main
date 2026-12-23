import { useSyncExternalStore } from 'react'
import { describeUser } from '../services/access.js'
import { apiMode, auth } from '../services/index.js'

export const useAuth = () => useSyncExternalStore(auth.subscribe, auth.getState)

// The signed-in person for the side menu, or the preview's sample one.
export function useStaffName(sample) {
  const { user } = useAuth()
  return apiMode && user ? describeUser(user) : sample
}

export function useStaffLine(sample) {
  const { user } = useAuth()
  if (!apiMode || !user) return sample
  const { name, subtitle } = describeUser(user)
  return [name, subtitle, user.email].join(' · ')
}
