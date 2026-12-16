import { CheckCircle2, AlertCircle, Loader2, WifiOff, RotateCcw, X } from 'lucide-react'
import { retry, remove } from '../../lib/clipUploadQueue'

export function InterviewBadge() {
  return (
    <span className="flex-shrink-0 px-1.5 py-0.5 rounded-md bg-accent/10 text-accent text-[12px] font-bold">
      Interview
    </span>
  )
}

const pct = (p) => `${Math.round((p || 0) * 100)}%`

function statusLabel(u) {
  if (u.status === 'uploading') return pct(u.progress)
  if (u.status === 'queued') return u.progress > 0 ? `Waiting · ${pct(u.progress)}` : 'Waiting'
  if (u.status === 'waiting') return `No signal · ${pct(u.progress)}`
  if (u.status === 'done') return 'Saved'
  return `Stopped · ${pct(u.progress)}`
}

/**
 * Rows of the upload queue: name, progress and, for a stopped upload,
 * Retry (resumes where it stopped) and remove.
 *   uploads:   queue items to show
 *   showMatch: (item) => label of its match, for the app-wide list
 */
export default function ClipUploadRows({ uploads, showMatch }) {
  if (!uploads.length) return null
  return (
    <div className="bg-alt rounded-[18px] overflow-hidden">
      {uploads.map((u, i) => {
        const moving = u.status === 'uploading' || u.status === 'queued'
        return (
          <div key={u.key} className={`px-3 py-2 ${i < uploads.length - 1 ? 'border-b border-line' : ''}`}>
            <div className="flex items-center gap-2 text-[14px]">
              {u.status === 'done' && <CheckCircle2 size={14} className="text-success flex-shrink-0" />}
              {u.status === 'failed' && <AlertCircle size={14} className="text-error flex-shrink-0" />}
              {u.status === 'waiting' && <WifiOff size={14} className="text-dim flex-shrink-0" />}
              {moving && <Loader2 size={14} className="text-accent animate-spin flex-shrink-0" />}
              <span className="flex-1 truncate text-text">{u.name}</span>
              {u.kind === 'interview' && <InterviewBadge />}
              <span className="text-dim flex-shrink-0">{statusLabel(u)}</span>
            </div>
            {showMatch && <div className="text-[13px] text-dim truncate mt-0.5">{showMatch(u)}</div>}
            {(u.status === 'uploading' || u.status === 'waiting' || (u.status === 'failed' && u.progress > 0)) && (
              <div className="h-1 bg-line rounded-full mt-1.5 overflow-hidden">
                <div
                  className={`h-full transition-all ${u.status === 'uploading' ? 'bg-accent' : 'bg-dim'}`}
                  style={{ width: pct(u.progress) }}
                />
              </div>
            )}
            {u.status === 'waiting' && (
              <div className="text-[13px] text-dim mt-1">Lost the connection. It carries on by itself when the signal is back.</div>
            )}
            {u.status === 'failed' && (
              <div className="flex items-center gap-2 mt-1.5">
                <div className="flex-1 text-[13px] text-error">{u.error}</div>
                <button
                  onClick={() => retry(u.key)}
                  className="h-8 px-3 rounded-full bg-accent text-white text-[13px] font-bold flex items-center gap-1 border-0 cursor-pointer flex-shrink-0"
                >
                  <RotateCcw size={13} /> Retry
                </button>
                <button
                  onClick={() => remove(u.key)}
                  aria-label="Remove from the list"
                  className="w-8 h-8 rounded-full bg-surface text-dim flex items-center justify-center border-0 cursor-pointer flex-shrink-0"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
