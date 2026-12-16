import { useRef, useState } from 'react'
import { Camera, Check, Clock, ImageOff, Upload, Video } from 'lucide-react'
import { AppSheet, AppButton } from '../ui-new'
import { addFiles } from '../../lib/clipUploadQueue'
import { FILM_GUIDES, imageFor } from '../../lib/filmingGoals'

function Chip({ on, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`h-8 px-3 rounded-full text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
        on ? 'bg-accent text-white' : 'bg-alt text-text'
      }`}
    >
      {children}
    </button>
  )
}

function ExampleImage({ guideId, label }) {
  const [broken, setBroken] = useState(false)
  if (broken) {
    return (
      <div className="w-full aspect-video rounded-[16px] bg-alt flex flex-col items-center justify-center gap-1.5 text-dim">
        <ImageOff size={22} />
        <span className="text-[13px]">Example image coming soon</span>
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

function Fact({ title, children }) {
  return (
    <div>
      <div className="text-[12px] font-bold text-dim">{title}</div>
      <div className="text-[15px] text-text mt-0.5">{children}</div>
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
    <AppSheet open={open} onClose={close} title={guide.label} icon={<Video size={18} className="text-accent" />}>
      <input ref={cameraRef} type="file" accept="video/*" capture="environment" className="hidden"
        onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
      <input ref={galleryRef} type="file" accept="video/*,image/*" multiple className="hidden"
        onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />

      <div className="flex flex-col gap-3.5">
        <ExampleImage guideId={counter.guide} label={guide.label} />

        <div className="flex items-center gap-2">
          <span className={`text-[15px] font-bold ${done ? 'text-success' : 'text-text'}`}>
            {Math.min(counter.have, counter.goal)} of {counter.goal} filmed
          </span>
          <span className="ml-auto flex items-center gap-1 text-[13px] font-semibold text-dim">
            <Clock size={14} /> {guide.seconds}
          </span>
        </div>

        <Fact title="What">{guide.what}</Fact>
        <Fact title="Where to stand">{guide.where}</Fact>
        <Fact title="Tip">{guide.tip}</Fact>

        {guide.choose && (
          <div>
            <div className="text-[12px] font-bold text-dim mb-1.5">
              {guide.optional ? 'Which one? (optional)' : 'Which one?'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {guide.choose.map(t => (
                <Chip key={t.id} on={type === t.id} onClick={() => setPicked(type === t.id && guide.optional ? '' : t.id)}>
                  {t.label}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {rows ? (
          <div className="bg-alt rounded-[18px] overflow-hidden">
            {rows.map((r, i) => (
              <div key={r.key} className={`flex items-center gap-2 px-3 py-2 ${i < rows.length - 1 ? 'border-b border-line' : ''}`}>
                <span className={`flex-1 min-w-0 truncate text-[15px] ${r.done ? 'text-dim' : 'text-text font-semibold'}`}>{r.label}</span>
                {r.done && <Check size={17} className="text-success flex-shrink-0" strokeWidth={3} />}
                <button
                  type="button"
                  onClick={() => film(r.players, true)}
                  aria-label={`Upload for ${r.label} from the gallery`}
                  className="w-9 h-9 rounded-full bg-surface text-dim flex items-center justify-center border-0 cursor-pointer flex-shrink-0"
                >
                  <Upload size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => film(r.players, false)}
                  className={`h-9 px-3 rounded-full text-[14px] font-bold flex items-center gap-1.5 border-0 cursor-pointer flex-shrink-0 ${
                    r.done ? 'bg-surface text-text' : 'bg-accent text-white'
                  }`}
                >
                  <Camera size={15} /> Film
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <AppButton onClick={() => film([], false)}>
              <Camera size={18} /> Film this
            </AppButton>
            <AppButton variant="outline" onClick={() => film([], true)}>
              <Upload size={16} /> Upload from gallery
            </AppButton>
          </div>
        )}

        <div className="text-[13px] text-dim text-center">
          Film horizontally. The clip is tagged for you and the counter goes up when the upload finishes.
        </div>
      </div>
    </AppSheet>
  )
}
