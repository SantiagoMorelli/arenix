import { retry, remove } from '../../lib/clipUploadQueue'

/** "Interview" as a small word next to a file name. */
export function InterviewBadge() {
  return (
    <span className="flex-shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-accent">
      Interview
    </span>
  )
}

const pct = (p) => `${Math.round((p || 0) * 100)}%`

/** Status in words on the right of a row: the % while it moves. */
function Status({ u }) {
  const kicker = 'text-[12px] font-semibold tracking-[0.08em] uppercase'
  if (u.status === 'uploading') return <span className="font-display text-[22px] leading-none text-accent">{pct(u.progress)}</span>
  if (u.status === 'queued') return <span className={`${kicker} text-dim`}>{u.progress > 0 ? `Waiting · ${pct(u.progress)}` : 'Waiting'}</span>
  if (u.status === 'waiting') return <span className={`${kicker} text-dim`}>No signal · {pct(u.progress)}</span>
  if (u.status === 'done') return <span className={`${kicker} text-success`}>Saved</span>
  return <span className={`${kicker} text-error`}>Stopped · {pct(u.progress)}</span>
}

/**
 * Rows of the upload queue: name, status in words and, for a stopped upload,
 * Retry (resumes where it stopped) and Remove.
 *   uploads:   queue items to show
 *   showMatch: (item) => label of its match, for the app-wide list
 */
export default function ClipUploadRows({ uploads, showMatch }) {
  if (!uploads.length) return null
  return (
    <div className="bg-alt rounded-[18px] px-4">
      {uploads.map((u, i) => (
        <div key={u.key} className={`py-3 ${i < uploads.length - 1 ? 'border-b border-line' : ''}`}>
          <div className="flex items-center gap-3">
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="truncate text-[15px] font-semibold text-text">{u.name}</span>
              {showMatch && <span className="text-[13px] text-dim truncate">{showMatch(u)}</span>}
            </span>
            {u.kind === 'interview' && <InterviewBadge />}
            <span className="flex-shrink-0"><Status u={u} /></span>
          </div>
          {(u.status === 'uploading' || u.status === 'waiting' || (u.status === 'failed' && u.progress > 0)) && (
            <div className="h-1 bg-line rounded-full mt-2 overflow-hidden">
              <div
                className={`h-full transition-all ${u.status === 'uploading' ? 'bg-accent' : 'bg-dim'}`}
                style={{ width: pct(u.progress) }}
              />
            </div>
          )}
          {u.status === 'waiting' && (
            <div className="text-[13px] text-dim mt-1.5">It carries on by itself when the signal is back.</div>
          )}
          {u.status === 'failed' && (
            <div className="flex items-center gap-3 mt-2">
              <div className="flex-1 min-w-0 text-[13px] text-error">{u.error}</div>
              <button
                type="button"
                onClick={() => remove(u.key)}
                className="h-11 px-2 bg-transparent border-0 text-[14px] font-semibold text-dim cursor-pointer flex-shrink-0"
              >
                Remove
              </button>
              <button
                type="button"
                onClick={() => retry(u.key)}
                className="h-9 px-4 rounded-full bg-accent text-on-accent text-[14px] font-semibold border-0 cursor-pointer flex-shrink-0"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
