import { useCallback, useEffect, useRef, useState } from 'react'
import { Video, Upload, Mic, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { AppSheet, AppButton } from '../ui-new'
import { fetchMatchClips, uploadMatchClip } from '../../services/driveService'

function sizeLabel(bytes) {
  if (!bytes) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(mb < 10 ? 1 : 0)} MB`
}

function InterviewBadge() {
  return (
    <span className="flex-shrink-0 px-1.5 py-0.5 rounded-md bg-accent/10 text-accent text-[10px] font-bold uppercase tracking-wide">
      Interview
    </span>
  )
}

function MatchClipsSheet({ match, open, onClose, canUpload, title }) {
  const [clips, setClips] = useState(null) // null = not loaded yet
  const [uploads, setUploads] = useState([]) // { key, name, progress, status, error }
  const inputRef = useRef(null)
  const kindRef = useRef('clip') // which button opened the file picker
  const busy = uploads.some(u => u.status === 'uploading' || u.status === 'queued')

  const load = useCallback(() => {
    return fetchMatchClips(match.id).then(setClips).catch(() => setClips([]))
  }, [match.id])

  useEffect(() => { if (open) load() }, [open, load])

  function pick(kind) {
    kindRef.current = kind
    inputRef.current?.click()
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || [])
    if (!files.length) return
    const kind = kindRef.current
    const batch = files.map((f, i) => ({ key: `${Date.now()}-${i}`, name: f.name, kind, progress: 0, status: 'queued', file: f }))
    setUploads(prev => [...prev, ...batch])
    const patch = (key, p) => setUploads(prev => prev.map(u => (u.key === key ? { ...u, ...p } : u)))
    // one at a time: phones on beach Wi-Fi do better than with parallel uploads
    for (const u of batch) {
      patch(u.key, { status: 'uploading' })
      try {
        await uploadMatchClip(match.id, u.file, (progress) => patch(u.key, { progress }), u.kind)
        patch(u.key, { status: 'done', progress: 1, file: null })
      } catch (err) {
        patch(u.key, { status: 'error', error: err.message, file: null })
      }
    }
    load()
  }

  const close = () => { if (!busy) { setUploads([]); onClose() } }

  return (
    <AppSheet open={open} onClose={close} title={title} icon={<Video size={18} className="text-accent" />}>
      <div className="flex flex-col gap-3">
        {canUpload && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="video/*,image/*"
              multiple
              className="hidden"
              onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }}
            />
            <div className="flex gap-2">
              <AppButton onClick={() => pick('clip')} disabled={busy}>
                <Upload size={16} className="mr-2" /> {busy ? 'Uploading…' : 'Add clips'}
              </AppButton>
              <AppButton variant="outline" onClick={() => pick('interview')} disabled={busy}>
                <Mic size={16} className="mr-2" /> Add interview
              </AppButton>
            </div>
            <div className="text-[11px] text-dim text-center -mt-1">
              Clips go to the tournament&apos;s clips folder in Google Drive, post-match interviews to its entrevistas folder. Keep the app open until it finishes.
            </div>
          </>
        )}

        {uploads.length > 0 && (
          <div className="bg-alt rounded-xl border border-line overflow-hidden">
            {uploads.map((u, i) => (
              <div key={u.key} className={`px-3 py-2 ${i < uploads.length - 1 ? 'border-b border-line' : ''}`}>
                <div className="flex items-center gap-2 text-[12px]">
                  {u.status === 'done' && <CheckCircle2 size={14} className="text-success flex-shrink-0" />}
                  {u.status === 'error' && <AlertCircle size={14} className="text-error flex-shrink-0" />}
                  {(u.status === 'uploading' || u.status === 'queued') && <Loader2 size={14} className="text-accent animate-spin flex-shrink-0" />}
                  <span className="flex-1 truncate text-text">{u.name}</span>
                  {u.kind === 'interview' && <InterviewBadge />}
                  <span className="text-dim flex-shrink-0">
                    {u.status === 'uploading' ? `${Math.round(u.progress * 100)}%` : u.status === 'queued' ? 'Waiting' : u.status === 'done' ? 'Saved' : 'Failed'}
                  </span>
                </div>
                {u.status === 'uploading' && (
                  <div className="h-1 bg-line rounded-full mt-1.5 overflow-hidden">
                    <div className="h-full bg-accent transition-all" style={{ width: `${Math.round(u.progress * 100)}%` }} />
                  </div>
                )}
                {u.error && <div className="text-[11px] text-error mt-1">{u.error}</div>}
              </div>
            ))}
          </div>
        )}

        <div className="text-[11px] font-bold text-dim uppercase tracking-wide mt-1">
          {clips?.length ? `${clips.length} file${clips.length === 1 ? '' : 's'}` : 'Files'}
        </div>
        {clips === null ? (
          <div className="text-[13px] text-dim py-2 text-center">Loading…</div>
        ) : clips.length === 0 ? (
          <div className="text-[13px] text-dim py-2 text-center">No clips or interviews for this match yet.</div>
        ) : (
          <div className="bg-alt rounded-xl border border-line overflow-hidden">
            {clips.map((c, i) => (
              <div key={c.id} className={`px-3 py-2 flex items-center gap-2 text-[12px] ${i < clips.length - 1 ? 'border-b border-line' : ''}`}>
                <span className="flex-1 truncate text-text">{c.original_name || c.file_name}</span>
                {c.kind === 'interview' && <InterviewBadge />}
                <span className="text-dim flex-shrink-0">{c.status === 'uploading' ? 'Uploading' : sizeLabel(c.size_bytes)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppSheet>
  )
}

/**
 * Clips of a match: a button that opens a sheet to see and upload clips
 * and post-match interviews.
 * Renders nothing unless Drive folders are on for the league.
 *   drive: league part of useDriveSettings ({ enabled, canUpload })
 *   variant: 'icon' (header) | 'button' (full width)
 */
export default function MatchClipsButton({ match, drive, variant = 'button', title = 'Clips & interviews' }) {
  const [open, setOpen] = useState(false)
  if (!match?.id || !drive?.enabled) return null
  if (variant === 'button' && !drive.canUpload) return null
  return (
    <>
      {variant === 'icon' ? (
        <button
          onClick={() => setOpen(true)}
          aria-label="Clips and interviews"
          className="w-9 h-9 flex items-center justify-center rounded-xl text-dim cursor-pointer bg-transparent border-0 flex-shrink-0"
        >
          <Video size={18} />
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="w-full py-3.5 rounded-xl bg-alt text-text font-semibold text-[14px] flex items-center justify-center gap-2 border border-line cursor-pointer hover:bg-bg transition-colors"
        >
          <Video size={18} /> Clips
        </button>
      )}
      <MatchClipsSheet match={match} open={open} onClose={() => setOpen(false)} canUpload={drive.canUpload} title={title} />
    </>
  )
}
