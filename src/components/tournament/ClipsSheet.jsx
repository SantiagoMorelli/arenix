import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { AppSheet, AppButton } from '../ui-new'
import { fetchMatchClips, fetchTournamentMoments, fetchTournamentClips, tagClip } from '../../services/driveService'
import { addFiles, clearDone, registerOpenSheet, targetKeyOf } from '../../lib/clipUploadQueue'
import { clipType } from '../../lib/clipTypes'
import { useClipUploads } from '../../hooks/useClipUploads'
import ClipUploadRows, { InterviewBadge } from './ClipUploadRows'
import ClipTagPicker from './ClipTagPicker'
import FilmCounters from './FilmCounters'
import FilmGuideSheet from './FilmGuideSheet'
import { filmCounters, playersWithoutClips } from '../../lib/filmingGoals'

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
    <div className={`py-3 ${last ? '' : 'border-b border-line'}`}>
      <button
        type="button"
        onClick={() => tappable && setEditing(v => !v)}
        className={`w-full flex items-center gap-3 text-left bg-transparent border-0 p-0 ${tappable ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <span className="flex-1 min-w-0 flex flex-col">
          <span className="truncate text-[15px] font-semibold text-text">{clip.original_name || clip.file_name}</span>
          {summary
            ? <span className="truncate text-[13px] font-semibold text-accent">{summary}</span>
            : tappable && <span className="text-[13px] text-dim">Tap to tag</span>}
        </span>
        {clip.kind === 'interview' && <InterviewBadge />}
        <span className="text-[13px] text-dim flex-shrink-0">{clip.status === 'uploading' ? 'Uploading' : sizeLabel(clip.size_bytes)}</span>
      </button>
      {editing && (
        <div className="mt-3 flex flex-col gap-3">
          <ClipTagPicker scope={scope} players={players} value={tags} onChange={setTags} />
          {error && <div className="text-[13px] text-error">{error}</div>}
          <div className="flex gap-2">
            <AppButton variant="outline" className="!bg-surface" onClick={() => setEditing(false)}>Cancel</AppButton>
            <AppButton onClick={save} disabled={saving}>
              {saving ? 'Saving…' : 'Save tags'}
            </AppButton>
          </div>
        </div>
      )}
    </div>
  )
}

/** Small uppercase heading inside the sheet, with an optional note on the right. */
function Kicker({ children, aside }) {
  return (
    <div className="flex items-baseline justify-between gap-3 mt-2 -mb-1">
      <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{children}</span>
      {aside && <span className="text-[12px] font-semibold text-dim">{aside}</span>}
    </div>
  )
}

/** Expandable line inside the sheet: words on the left, chevron on the right. */
function ExpandLine({ open, onToggle, children, content }) {
  return (
    <div className="bg-alt rounded-[18px] px-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full min-h-12 flex items-center gap-3 bg-transparent border-0 p-0 cursor-pointer text-left"
      >
        <span className="flex-1 min-w-0 text-[15px] font-semibold text-text truncate">{children}</span>
        <ChevronDown size={18} className={`text-dim flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-4">{content}</div>}
    </div>
  )
}

/**
 * Clips sheet, for one match or for the whole tournament ("Tournament
 * moments": arrival, venue, crowd, drone, podium, interviews of the day).
 *   target:        { match } or { tournament }
 *   tournament:    for the "What to film" counters (goals grow with it)
 *   leaguePlayers: names for the counters
 *   match:         the match object when target is a match
 *   players:       [{ id, name }] offered as tags (the match's or the tournament's)
 *   countersReady: false keeps the counters loading (tournament moments wait
 *                  for the point logs, which name the MVP)
 *   label:         names the target in the app-wide uploads list (default: title)
 */
export default function ClipsSheet({ open, onClose, title, label, target, tournament = null, leaguePlayers = [], match = null, players = [], canUpload, countersReady = true }) {
  const uploadLabel = label || title
  const scope = target.match ? 'match' : 'tournament'
  const targetKey = targetKeyOf(target)
  const [clips, setClips] = useState(null) // null = not loaded yet
  const [tags, setTags] = useState(NO_TAGS)
  const [showTags, setShowTags] = useState(false)
  const [allClips, setAllClips] = useState(null) // every ready clip of the tournament, for the counters
  const [guide, setGuide] = useState(null) // counter whose guide card is open
  const [showMissing, setShowMissing] = useState(false)
  const uploads = useClipUploads().filter(u => u.targetKey === targetKey)
  const inputRef = useRef(null)
  const kindRef = useRef('clip') // which button opened the file picker
  const doneCount = uploads.filter(u => u.status === 'done').length
  const names = new Map(players.map(p => [p.id, p.name]))
  const playerName = (id) => names.get(id) || 'Player'

  const tournamentId = tournament?.id
  const load = useCallback(() => {
    const read = target.match ? fetchMatchClips(target.match) : fetchTournamentMoments(target.tournament)
    const all = tournamentId
      ? fetchTournamentClips(tournamentId).then(setAllClips).catch(() => setAllClips([]))
      : null
    return Promise.all([read.then(setClips).catch(() => setClips([])), all])
  }, [target.match, target.tournament, tournamentId])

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
    addFiles(target, fileList, kind, uploadLabel, batchTags)
    setTags(NO_TAGS)
    setShowTags(false)
  }

  // Uploads keep running in the app-wide queue after the sheet closes.
  const close = () => { clearDone(targetKey); onClose() }

  // Clips being uploaded from this phone show in the queue, not twice.
  const queued = new Set(uploads.map(u => u.clipId).filter(Boolean))
  const saved = clips?.filter(c => !(c.status === 'uploading' && queued.has(c.id))) ?? null
  const pending = tagSummary(tags, playerName)
  // countersReady: false while the tournament's point logs (for the MVP) load
  const counters = tournament && allClips && countersReady
    ? filmCounters({ tournament, leaguePlayers, clips: allClips, match: scope === 'match' ? match : null })
    : null
  // a guide card shows the counter as it is now, so it moves after uploads
  const openCounter = guide && counters ? counters.find(c => c.id === guide) : null
  const missing = scope === 'tournament' && tournament && allClips
    ? playersWithoutClips({ tournament, leaguePlayers, clips: allClips })
    : []

  return (
    <AppSheet open={open} onClose={close} title={title}>
      <div className="flex flex-col gap-3">
        {/* What to film first: the counters, each opens its guide */}
        {tournament && canUpload && (
          <FilmCounters counters={counters} onOpen={(c) => setGuide(c.id)} />
        )}

        {missing.length > 0 && (
          <ExpandLine
            open={showMissing}
            onToggle={() => setShowMissing(v => !v)}
            content={
              <div className="text-[14px] text-dim">
                {missing.map(p => p.name).join(', ')}. Film a reaction of them in their next match.
              </div>
            }
          >
            {missing.length} player{missing.length === 1 ? ' has' : 's have'} no clip yet
          </ExpandLine>
        )}

        {/* Uploads from this phone */}
        {uploads.length > 0 && <Kicker>Uploading</Kicker>}
        <ClipUploadRows uploads={uploads} />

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

            <Kicker>{tournament ? 'Or add any file' : 'Add files'}</Kicker>
            <ExpandLine
              open={showTags}
              onToggle={() => setShowTags(v => !v)}
              content={<ClipTagPicker scope={scope} players={players} value={tags} onChange={setTags} />}
            >
              {pending
                ? <>Tag next upload: <span className="text-accent">{pending}</span></>
                : <>Tag next upload <span className="text-dim font-medium">· optional</span></>}
            </ExpandLine>

            <div className="flex gap-2">
              <AppButton onClick={() => pick('clip')}>
                {scope === 'match' ? 'Add clips' : 'Add moments'}
              </AppButton>
              <AppButton variant="outline" onClick={() => pick('interview')}>
                Add interview
              </AppButton>
            </div>
            <div className="text-[13px] text-dim">
              You can pick several. Uploads go on after you close this, while Sandnet stays open.
            </div>
          </>
        )}

        {/* What is already saved */}
        <Kicker aside={saved?.length ? `${saved.length} file${saved.length === 1 ? '' : 's'}` : null}>Saved</Kicker>
        {saved === null ? (
          <div className="bg-alt rounded-[18px] px-4" aria-label="Loading">
            {[0, 1].map(i => (
              <div key={i} className={`py-3 flex flex-col gap-1.5 ${i === 0 ? 'border-b border-line' : ''}`}>
                <div className="h-4 w-3/5 rounded bg-line animate-pulse" />
                <div className="h-3 w-2/5 rounded bg-line animate-pulse" />
              </div>
            ))}
          </div>
        ) : saved.length === 0 ? (
          <div className="bg-alt rounded-[18px] px-4 py-4 text-[15px] text-dim">
            {scope === 'match' ? 'No clips or interviews for this match yet.' : 'No tournament moments yet.'}
          </div>
        ) : (
          <div className="bg-alt rounded-[18px] px-4">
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
      <FilmGuideSheet
        open={!!openCounter}
        counter={openCounter}
        target={target}
        label={uploadLabel}
        onClose={() => setGuide(null)}
        onStarted={() => setGuide(null)}
      />
    </AppSheet>
  )
}
