import { useCallback, useEffect, useRef, useState } from 'react'
import { Video, Upload, Mic, Tag, Lightbulb, ChevronDown, Loader2 } from 'lucide-react'
import { AppSheet, AppButton } from '../ui-new'
import { fetchMatchClips, fetchTournamentMoments, tagClip } from '../../services/driveService'
import { addFiles, clearDone, registerOpenSheet, targetKeyOf } from '../../lib/clipUploadQueue'
import { clipType } from '../../lib/clipTypes'
import { useClipUploads } from '../../hooks/useClipUploads'
import ClipUploadRows, { InterviewBadge } from './ClipUploadRows'
import ClipTagPicker from './ClipTagPicker'
import ClipGuideSheet from './ClipGuideSheet'

const NO_TAGS = { clipType: null, players: [] }

function sizeLabel(bytes) {
  if (!bytes) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(mb < 10 ? 1 : 0)} MB`
}

function tagSummary(tags, playerName) {
  const parts = []
  if (tags.clipType) parts.push(clipType(tags.clipType)?.label || tags.clipType)
  for (const id of tags.players || []) parts.push(playerName(id))
  return parts.join(' · ')
}

/** One saved clip; tap to see and change its tags. */
function SavedClipRow({ clip, last, scope, players, playerName, canTag, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [tags, setTags] = useState({ clipType: clip.clip_type || null, players: clip.players || [] })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const summary = tagSummary({ clipType: clip.clip_type, players: clip.players }, playerName)

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await tagClip(clip.id, tags)
      setEditing(false)
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const tappable = canTag && clip.kind !== 'interview'
  return (
    <div className={`px-3 py-2 ${last ? '' : 'border-b border-line'}`}>
      <button
        type="button"
        onClick={() => tappable && setEditing(v => !v)}
        className={`w-full flex items-center gap-2 text-[14px] text-left bg-transparent border-0 p-0 ${tappable ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <span className="flex-1 min-w-0">
          <span className="block truncate text-text">{clip.original_name || clip.file_name}</span>
          {summary
            ? <span className="block truncate text-[13px] text-accent">{summary}</span>
            : tappable && <span className="block text-[13px] text-dim">Tap to tag</span>}
        </span>
        {clip.kind === 'interview' && <InterviewBadge />}
        <span className="text-dim flex-shrink-0">{clip.status === 'uploading' ? 'Uploading' : sizeLabel(clip.size_bytes)}</span>
      </button>
      {editing && (
        <div className="mt-2.5 flex flex-col gap-2.5">
          <ClipTagPicker scope={scope} players={players} value={tags} onChange={setTags} />
          {error && <div className="text-[13px] text-error">{error}</div>}
          <div className="flex gap-2">
            <AppButton variant="outline" onClick={() => setEditing(false)}>Cancel</AppButton>
            <AppButton onClick={save} disabled={saving}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : 'Save tags'}
            </AppButton>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Clips sheet, for one match or for the whole tournament ("Tournament
 * moments": arrival, venue, crowd, drone, podium, interviews of the day).
 *   target:       { match } or { tournament }
 *   tournamentId: for the "What to film" counters
 *   players:      [{ id, name }] offered as tags (the match's or the tournament's)
 */
export default function ClipsSheet({ open, onClose, title, target, tournamentId, players = [], canUpload }) {
  const scope = target.match ? 'match' : 'tournament'
  const targetKey = targetKeyOf(target)
  const [clips, setClips] = useState(null) // null = not loaded yet
  const [tags, setTags] = useState(NO_TAGS)
  const [showTags, setShowTags] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const uploads = useClipUploads().filter(u => u.targetKey === targetKey)
  const inputRef = useRef(null)
  const kindRef = useRef('clip') // which button opened the file picker
  const doneCount = uploads.filter(u => u.status === 'done').length
  const names = new Map(players.map(p => [p.id, p.name]))
  const playerName = (id) => names.get(id) || 'Player'

  const load = useCallback(() => {
    const read = target.match ? fetchMatchClips(target.match) : fetchTournamentMoments(target.tournament)
    return read.then(setClips).catch(() => setClips([]))
  }, [target.match, target.tournament])

  useEffect(() => { if (open) load() }, [open, load])
  // refresh the saved list each time an upload here finishes
  useEffect(() => { if (open && doneCount) load() }, [open, doneCount, load])
  useEffect(() => (open ? registerOpenSheet() : undefined), [open])

  function pick(kind) {
    kindRef.current = kind
    inputRef.current?.click()
  }

  function onFiles(fileList) {
    const kind = kindRef.current
    // tags go with this batch only; interviews carry players but no type
    const batchTags = kind === 'interview' ? { clipType: null, players: tags.players } : tags
    addFiles(target, fileList, kind, title, batchTags)
    setTags(NO_TAGS)
    setShowTags(false)
  }

  // Uploads keep running in the app-wide queue after the sheet closes.
  const close = () => { clearDone(targetKey); onClose() }

  // Clips being uploaded from this phone show in the queue, not twice.
  const queued = new Set(uploads.map(u => u.clipId).filter(Boolean))
  const saved = clips?.filter(c => !(c.status === 'uploading' && queued.has(c.id))) ?? null
  const pending = tagSummary(tags, playerName)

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
              onChange={(e) => { onFiles(e.target.files); e.target.value = '' }}
            />

            <div className="bg-alt rounded-[18px] px-3 py-2.5">
              <button
                type="button"
                onClick={() => setShowTags(v => !v)}
                className="w-full flex items-center gap-2 bg-transparent border-0 p-0 cursor-pointer text-left"
              >
                <Tag size={15} className="text-accent flex-shrink-0" />
                <span className="flex-1 min-w-0 text-[14px] font-semibold text-text truncate">
                  {pending ? `Next upload: ${pending}` : 'Tag the next upload (optional)'}
                </span>
                <ChevronDown size={16} className={`text-dim flex-shrink-0 transition-transform ${showTags ? 'rotate-180' : ''}`} />
              </button>
              {showTags && (
                <div className="mt-2.5">
                  <ClipTagPicker scope={scope} players={players} value={tags} onChange={setTags} />
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <AppButton onClick={() => pick('clip')}>
                <Upload size={16} className="mr-2" /> {scope === 'match' ? 'Add clips' : 'Add moments'}
              </AppButton>
              <AppButton variant="outline" onClick={() => pick('interview')}>
                <Mic size={16} className="mr-2" /> Add interview
              </AppButton>
            </div>
            <div className="text-[13px] text-dim text-center -mt-1">
              Pick several at once if you like. Uploads keep going if you close this, as long as Arenix stays open.
            </div>
          </>
        )}

        {tournamentId && (
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="self-center h-9 px-4 rounded-full bg-alt text-text text-[14px] font-semibold flex items-center gap-1.5 border-0 cursor-pointer"
          >
            <Lightbulb size={15} className="text-accent" /> What to film
          </button>
        )}

        <ClipUploadRows uploads={uploads} />

        <div className="text-[13px] font-bold text-dim mt-1">
          {saved?.length ? `${saved.length} file${saved.length === 1 ? '' : 's'}` : 'Files'}
        </div>
        {saved === null ? (
          <div className="text-[15px] text-dim py-2 text-center">Loading…</div>
        ) : saved.length === 0 ? (
          <div className="text-[15px] text-dim py-2 text-center">
            {scope === 'match' ? 'No clips or interviews for this match yet.' : 'No tournament moments yet.'}
          </div>
        ) : (
          <div className="bg-alt rounded-[18px] overflow-hidden">
            {saved.map((c, i) => (
              <SavedClipRow
                key={`${c.id}:${c.clip_type}:${(c.players || []).join()}`}
                clip={c}
                last={i === saved.length - 1}
                scope={scope}
                players={players}
                playerName={playerName}
                canTag={canUpload}
                onSaved={load}
              />
            ))}
          </div>
        )}
      </div>
      <ClipGuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} tournamentId={tournamentId} />
    </AppSheet>
  )
}
