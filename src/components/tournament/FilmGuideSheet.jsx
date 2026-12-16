import { useRef, useState } from 'react'
import { AppSheet, AppButton } from '../ui-new'
import { addFiles } from '../../lib/clipUploadQueue'
import { FILM_GUIDES, imageFor } from '../../lib/filmingGoals'
import { TagChip } from './ClipTagPicker'

function ExampleImage({ guideId, label }) {
  const [broken, setBroken] = useState(false)
  if (broken) {
    return (
      <div className="w-full aspect-video rounded-[16px] bg-alt flex items-center justify-center text-[14px] text-dim">
        Example image coming soon
      </div>
    )
  }
  return (
    <img
      src={imageFor(guideId)}
      alt={`Example: ${label}`}
      loading="lazy"
      onError={() => setBroken(true)}
      className="w-full aspect-video object-cover rounded-[16px] bg-alt"
    />
  )
}

/** One line of the how-to list: small label, then the sentence. */
function Fact({ title, children, last }) {
  return (
    <div className={`py-3 ${last ? '' : 'border-b border-line'}`}>
      <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{title}</span>
      <span className="block text-[15px] text-text mt-0.5">{children}</span>
    </div>
  )
}

/**
 * The guide card behind a "What to film" counter: what to film, how long,
 * where to stand, a tip and an example image, then "Film this", which opens
 * the camera (or the gallery) and uploads with the type and players already
 * tagged. Counters with rows (players, teams) film per row.
 *   counter: from filmCounters()
 *   target:  { match } or { tournament }, where the upload goes
 *   label:   names the match or tournament in the uploads list
 *   onStarted(): called once a file is queued (the clips sheet shows progress)
 */
export default function FilmGuideSheet({ open, counter, target, label, onClose, onStarted }) {
  const guide = counter ? FILM_GUIDES[counter.guide] : null
  const [picked, setPicked] = useState(null) // chosen type, for plays and reactions
  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const pendingRef = useRef([]) // players to tag on the next file

  if (!open || !guide) return null

  const defaultType = guide.choose && !guide.optional ? guide.choose[0].id : null
  const type = guide.clipType || (picked !== null ? picked : defaultType) || null

  function film(players, fromGallery) {
    pendingRef.current = players || []
    ;(fromGallery ? galleryRef : cameraRef).current?.click()
  }

  function onFiles(fileList) {
    if (!fileList?.length) return
    const tags = guide.kind === 'interview'
      ? { clipType: null, players: pendingRef.current }
      : { clipType: type, players: pendingRef.current }
    addFiles(target, fileList, guide.kind, label, tags)
    setPicked(null)
    onStarted?.()
  }

  const close = () => { setPicked(null); onClose() }
  const rows = counter.rows || null
  const done = counter.goal > 0 && counter.have >= counter.goal

  return (
    <AppSheet open={open} onClose={close} title={guide.label}>
      <input ref={cameraRef} type="file" accept="video/*" capture="environment" className="hidden"
        onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
      <input ref={galleryRef} type="file" accept="video/*,image/*" multiple className="hidden"
        onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />

      <div className="flex flex-col gap-4">
        <ExampleImage guideId={counter.guide} label={guide.label} />

        {/* How many so far and how long each one is */}
        <div className="flex items-end gap-3">
          <span className="flex items-baseline gap-1.5">
            <span className={`font-display text-[40px] leading-none ${done ? 'text-success' : 'text-text'}`}>{Math.min(counter.have, counter.goal)}</span>
            <span className="font-display text-[24px] leading-none text-dim">of {counter.goal}</span>
            <span className={`ml-1 text-[12px] font-semibold tracking-[0.08em] uppercase ${done ? 'text-success' : 'text-dim'}`}>{done ? 'Done' : 'Filmed'}</span>
          </span>
          <span className="ml-auto flex flex-col items-end">
            <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Each</span>
            <span className="font-display text-[24px] leading-none text-text">{guide.seconds}</span>
          </span>
        </div>

        <div className="bg-alt rounded-[18px] px-4">
          <Fact title="What">{guide.what}</Fact>
          <Fact title="Where to stand">{guide.where}</Fact>
          <Fact title="Tip" last>{guide.tip}</Fact>
        </div>

        {guide.choose && (
          <div>
            <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-2">
              {guide.optional ? 'Which one? · optional' : 'Which one?'}
            </span>
            <div className="flex flex-wrap gap-2">
              {guide.choose.map(t => (
                <TagChip
                  key={t.id}
                  off="bg-alt text-dim"
                  on={type === t.id}
                  onClick={() => setPicked(type === t.id && guide.optional ? '' : t.id)}
                >
                  {t.label}
                </TagChip>
              ))}
            </div>
          </div>
        )}

        {rows ? (
          <div className="bg-alt rounded-[18px] px-4">
            {rows.map((r, i) => (
              <div key={r.key} className={`flex items-center gap-2 min-h-14 py-2 ${i < rows.length - 1 ? 'border-b border-line' : ''}`}>
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className={`truncate text-[15px] ${r.done ? 'text-dim font-medium' : 'text-text font-semibold'}`}>{r.label}</span>
                  {r.done && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-success">Done</span>}
                </span>
                <button
                  type="button"
                  onClick={() => film(r.players, true)}
                  aria-label={`Upload for ${r.label} from the gallery`}
                  className="h-11 px-2 bg-transparent border-0 text-[14px] font-semibold text-dim cursor-pointer flex-shrink-0"
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => film(r.players, false)}
                  className={`h-9 px-4 rounded-full text-[14px] font-semibold border-0 cursor-pointer flex-shrink-0 ${
                    r.done ? 'bg-surface text-text' : 'bg-accent text-on-accent'
                  }`}
                >
                  Film
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex gap-2">
            <AppButton onClick={() => film([], false)}>Film this</AppButton>
            <AppButton variant="outline" onClick={() => film([], true)}>From gallery</AppButton>
          </div>
        )}

        <div className="text-[13px] text-dim">
          Film horizontally. The clip is tagged for you and the counter goes up when the upload finishes.
        </div>
      </div>
    </AppSheet>
  )
}
