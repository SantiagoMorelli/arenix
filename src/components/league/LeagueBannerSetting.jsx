import { useRef, useState } from 'react'
import { useToast } from '../../contexts/ToastContext'
import { AppSheet } from '../ui-new'
import { Row } from '../mixto/MixtoParts'
import { setLeagueBanner, clearLeagueBanner, setLeagueBannerStyle, logoNotReady } from '../../lib/leagueLogo'

const NOT_READY = 'League banners are not switched on yet.'

// How the header behaves with a banner when you scroll.
const STYLES = [
  { id: 'pinned',  label: 'Logo and name', hint: 'Logo and name stay at the top' },
  { id: 'compact', label: 'Name only',     hint: 'Name shows next to the back arrow' },
]

/** The banner as a small wide picture (or an empty frame when there is none). */
function BannerThumb({ url, className = '' }) {
  return (
    <span className={`block overflow-hidden rounded-[10px] bg-alt ${className}`} style={{ boxShadow: 'inset 0 0 0 1px var(--c-line)' }}>
      {url && <img src={url} alt="" aria-hidden="true" className="w-full h-full object-cover" />}
    </span>
  )
}

/**
 * "Banner" row of the League card in Settings, with its sheet: a preview,
 * "Choose banner" (photo library or files) and "Remove banner". The picture
 * shows across the top of the league screen and scrolls away; without one
 * the league keeps its usual header.
 */
export default function LeagueBannerSetting({ league, refetch }) {
  const { showError, showSuccess } = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(null) // 'upload' | 'remove' | 'style'
  const fileRef = useRef(null)
  const url = league?.bannerUrl || null

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showError(null, 'Pick a picture (JPG, PNG or similar).')
      return
    }
    setBusy('upload')
    try {
      await setLeagueBanner(league.id, file, url)
      await refetch()
      showSuccess('Banner saved')
      setOpen(false)
    } catch (err) {
      console.error('[league banner]', err)
      showError(null, logoNotReady(err) ? NOT_READY : 'Could not save the banner. Try again.')
    } finally {
      setBusy(null)
    }
  }

  async function onStyle(style) {
    if (style === (league?.bannerStyle || 'pinned')) return
    setBusy('style')
    try {
      await setLeagueBannerStyle(league.id, style)
      await refetch()
      showSuccess('Saved')
    } catch (err) {
      console.error('[league banner style]', err)
      showError(null, logoNotReady(err) ? NOT_READY : 'Could not save. Try again.')
    } finally {
      setBusy(null)
    }
  }

  async function onRemove() {
    setBusy('remove')
    try {
      await clearLeagueBanner(league.id, url)
      await refetch()
      showSuccess('Banner removed')
      setOpen(false)
    } catch (err) {
      console.error('[league banner]', err)
      showError(null, logoNotReady(err) ? NOT_READY : 'Could not remove the banner. Try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Row
        label="Banner"
        sublabel={url ? 'Shown across the top of the league' : 'Not set · the league shows its usual header'}
        onClick={() => setOpen(true)}
        trailing={<BannerThumb url={url} className="w-[64px] h-[24px]" />}
      />

      <AppSheet open={open} onClose={() => !busy && setOpen(false)} title="League banner">
        <div className="flex flex-col items-center gap-3 pb-2">
          <BannerThumb url={url} className="w-full aspect-[5/2]" />
          <p className="m-0 text-[14px] text-dim text-center max-w-[320px]">
            A wide photo, like the beach or the group. It shows across the top of the league and moves away as you scroll. Phones show the middle of it.
          </p>
        </div>
        {url && (
          <div className="mt-2">
            <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-2">When you scroll</div>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map(st => {
                const on = (league?.bannerStyle || 'pinned') === st.id
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!!busy}
                    onClick={() => onStyle(st.id)}
                    aria-pressed={on}
                    className={`text-left rounded-[14px] px-3 py-2.5 border-0 cursor-pointer disabled:opacity-50 ${on ? 'bg-accent text-on-accent' : 'bg-alt text-text'}`}
                  >
                    <span className="block text-[15px] font-bold">{st.label}</span>
                    <span className={`block text-[12px] ${on ? 'opacity-90' : 'text-dim'}`}>{st.hint}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
        <div className="flex flex-col gap-2 mt-4">
          <button
            type="button"
            disabled={!!busy}
            onClick={() => fileRef.current?.click()}
            className="w-full h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer disabled:opacity-50"
          >
            {busy === 'upload' ? 'Saving…' : url ? 'Choose another banner' : 'Choose banner'}
          </button>
          {url && (
            <button
              type="button"
              disabled={!!busy}
              onClick={onRemove}
              className="w-full h-12 rounded-[14px] bg-alt text-error text-[16px] font-bold border-0 cursor-pointer disabled:opacity-50"
            >
              {busy === 'remove' ? 'Removing…' : 'Remove banner'}
            </button>
          )}
        </div>
      </AppSheet>
    </>
  )
}
