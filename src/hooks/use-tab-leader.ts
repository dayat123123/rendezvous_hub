import { useSyncExternalStore } from 'react'

import { tabs } from '@/lib/tabs'

const subscribe = (notify: () => void) => tabs.onLeaderChange(() => notify())
const snapshot = () => tabs.isLeader()

export function useTabLeader() {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
