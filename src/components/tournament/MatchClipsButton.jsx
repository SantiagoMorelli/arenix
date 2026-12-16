import { useCallback, useEffect, useRef, useState } from 'react'
import { Video, Upload, Mic } from 'lucide-react'
import { AppSheet, AppButton } from '../ui-new'
import { fetchMatchClips } from '../../services/driveService'
import { addFiles, clearDone, registerOpenSheet } from '../../lib/clipUploadQueue'
import { useClipUploads } from '../../hooks/useClipUploads'
import ClipUploadRows, { InterviewBadge } from './ClipUploadRows'

function sizeLabel(bytes) {
  if (!bytes) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(mb < 10 ? 1 : 0)} MB`
}

function MatchClipsSheet({ match, open, onClose, canUpload, title }) {
  const [clips, setClips] = useState(null) // null = not loaded yet
  const uploads = useClipUploads().filter(u => u.matchId === match.id)
  const inputRef = useRef(null)
  const kindRef = useRef('clip') // which button opened the file picker
  const doneCount = uploads.filter(u => u.status === 'done').length

  const load = useCallback(() => {
    return fetchMatchClips(match.id).then(setClips).catch(() => setClips([]))
  }, [match.id])

  useEffect(() => { if (open) load() }, [open, load])
  // refresh the saved list each time an upload of this match finishes
  useEffect(() => { if (open && doneCount) load() }, [open, doneCount, load])
  useEffect(() => (open ? registerOpenSheet() : undefined), [open])

  function pick(kind) {
    kindRef.current = kind
    inputRef.current?.click()
  }

  // Uploads keep running in the app-wide queue after the sheet closes.
  const close = () => { clearDone(match.id); onClose() }

  // Clips being uploaded from this phone show in the queue, not twice.
  const queued = new Set(uploads.map(u => u.clipId).filter(Boolean))
  const saved = clips?.filter(c => !(c.status === 'uploading' && queued.has(c.id))) ?? null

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
              onChange={(e) => { addFiles(match.id, e.target.files, kindRef.current, title); e.target.value = '' }}
            />
            <div className="flex gap-2">
              <AppButton onClick={() => pick('clip')}>
                <Upload size={16} className="mr-2" /> Add clips
              </AppButton>
              <AppButton variant="outline" onClick={() => pick('interview')}>
                <Mic size={16} className="mr-2" /> Add interview
              </AppButton>
            </div>
            <div className="text-[13px] text-dim text-center -mt-1">
              Pick several at once if you like. Clips go to the tournament&apos;s clips folder in Google Drive, post-match interviews to its entrevistas folder. Uploads keep going if you close this, as long as Arenix stays open.
            </div>
          </>
        )}

        <ClipUploadRows uploads={uploads} />

        <div className="text-[13px] font-bold text-dim mt-1">
          {saved?.length ? `${saved.length} file${saved.length === 1 ? '' : 's'}` : 'Files'}
        </div>
        {saved === null ? (
          <div className="text-[15px] text-dim py-2 text-center">Loading…</div>
        ) : saved.length === 0 ? (
          <div className="text-[15px] text-dim py-2 text-center">No clips or interviews for this match yet.</div>
        ) : (
          <div className="bg-alt rounded-[18px] overflow-hidden">
            {saved.map((c, i) => (
              <div key={c.id} className={`px-3 py-2 flex items-center gap-2 text-[14px] ${i < saved.length - 1 ? 'border-b border-line' : ''}`}>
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
          className="w-10 h-10 flex items-center justify-center rounded-full text-text cursor-pointer bg-transparent border-0 flex-shrink-0"
        >
          <Video size={21} />
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="w-full h-12 rounded-[14px] bg-surface text-text font-semibold text-[16px] flex items-center justify-center gap-2 border-0 cursor-pointer hover:bg-alt transition-colors"
        >
          <Video size={18} /> Clips
        </button>
      )}
      <MatchClipsSheet match={match} open={open} onClose={() => setOpen(false)} canUpload={drive.canUpload} title={title} />
    </>
  )
}
