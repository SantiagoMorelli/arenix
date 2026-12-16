import { useSyncExternalStore } from 'react'
import { subscribe, getSnapshot, getOpenSheets } from '../lib/clipUploadQueue'

/** All queued, running, failed and just-finished clip uploads of this phone. */
export function useClipUploads() {
  return useSyncExternalStore(subscribe, getSnapshot)
}

/** How many clips sheets are open right now. */
export function useOpenClipSheets() {
  return useSyncExternalStore(subscribe, getOpenSheets)
}
