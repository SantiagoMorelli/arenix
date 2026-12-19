import { useEffect, useState } from 'react'
import { AppSheet } from './ui-new'
import ClipUploadRows from './tournament/ClipUploadRows'
import { useClipUploads, useOpenClipSheets } from '../hooks/useClipUploads'
import { useWakeLock } from '../hooks/useWakeLock'
import { isActive, abandonActive, clearDone } from '../lib/clipUploadQueue'

/** Keeps the screen on while mounted (uploads stop when the phone locks). */
function KeepAwake() {
  useWakeLock()
  return null
}

/**
 * App-wide companion of the clip upload queue:
 *   • keeps the screen on while something is uploading
 *   • asks before closing or reloading Sandnet mid-upload
 *   • when no clips sheet is open, a small pill shows the progress in words
 *     (or a stopped upload, in red) and opens the list of uploads with Retry
 */
export default function ClipUploadIndicator() {
  const uploads = useClipUploads()
  const sheetsOpen = useOpenClipSheets()
  const [open, setOpen] = useState(false)

  const active = uploads.filter(isActive)
  const failed = uploads.filter(u => u.status === 'failed')
  const busy = active.length > 0

  useEffect(() => {
    if (!busy) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    window.addEventListener('pagehide', abandonActive)
    return () => {
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('pagehide', abandonActive)
    }
  }, [busy])

  const current = active.find(u => u.status === 'uploading') || active[0]
  const offline = current?.status === 'waiting'
  const showPill = !sheetsOpen && !open && (busy || failed.length > 0)

  let label = ''
  if (busy) {
    const pct = Math.round((current?.progress || 0) * 100)
    label = offline
      ? 'No signal, uploads paused'
      : `Uploading ${active.length === 1 ? '1 clip' : `${active.length} clips`} · ${pct}%`
  } else if (failed.length) {
    label = failed.length === 1 ? '1 upload stopped' : `${failed.length} uploads stopped`
  }

  return (
    <>
      {busy && <KeepAwake />}
      {showPill && (
        <button
          onClick={() => setOpen(true)}
          className={`fixed left-1/2 -translate-x-1/2 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[140] h-11 px-4 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.3)] flex items-center gap-2 text-[14px] font-semibold border-0 cursor-pointer whitespace-nowrap ${
            !busy ? 'bg-error text-white' : 'bg-surface text-text'
          }`}
        >
          {busy && (
            <span className={`w-2 h-2 rounded-full shrink-0 ${offline ? 'bg-dim' : 'bg-accent animate-pulse'}`} />
          )}
          {label}
          {!busy && <span className="opacity-80">· See</span>}
        </button>
      )}
      <AppSheet
        open={open}
        onClose={() => { clearDone(); setOpen(false) }}
        title="Uploads"
      >
        <div className="flex flex-col gap-3">
          {uploads.length
            ? <ClipUploadRows uploads={uploads} showMatch={(u) => u.label} />
            : <div className="bg-alt rounded-[18px] px-4 py-4 text-[15px] text-dim">No uploads left.</div>}
          <div className="text-[13px] text-dim">
            Uploads keep going while Sandnet is open, and pause if you close it or lock the phone.
          </div>
        </div>
      </AppSheet>
    </>
  )
}
