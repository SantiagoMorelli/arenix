import { useRef, useState } from 'react'
import { useToast } from '../../contexts/ToastContext'
import { AppSheet } from '../ui-new'
import { Row } from '../mixto/MixtoParts'
import { LeagueAvatar } from '../home/HomeParts'
import { setLeagueLogo, clearLeagueLogo, logoNotReady } from '../../lib/leagueLogo'

const NOT_READY = 'League images are not switched on yet.'

/**
 * "Image" row of the League card in Settings, with its sheet: the league's
 * circle as it shows on Home, "Choose image" (photo library or files) and
 * "Remove image". The picture is cropped to a square on the phone; the
 * circle crops it round wherever the league shows.
 */
export default function LeagueLogoSetting({ league, refetch }) {
  const { showError, showSuccess } = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(null) // 'upload' | 'remove'
  const fileRef = useRef(null)
  const hasLogo = !!league?.logoUrl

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
      await setLeagueLogo(league.id, file, league.logoUrl)
      await refetch()
      showSuccess('Image saved')
      setOpen(false)
    } catch (err) {
      console.error('[league image]', err)
      showError(null, logoNotReady(err) ? NOT_READY : 'Could not save the image. Try again.')
    } finally {
      setBusy(null)
    }
  }

  async function onRemove() {
    setBusy('remove')
    try {
      await clearLeagueLogo(league.id, league.logoUrl)
      await refetch()
      showSuccess('Image removed')
      setOpen(false)
    } catch (err) {
      console.error('[league image]', err)
      showError(null, logoNotReady(err) ? NOT_READY : 'Could not remove the image. Try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Row
        label="Image"
        sublabel={hasLogo ? 'Shown next to the league name' : 'Not set · the circle shows the first letter'}
        onClick={() => setOpen(true)}
        trailing={<LeagueAvatar league={league} size={36} />}
      />

      <AppSheet open={open} onClose={() => !busy && setOpen(false)} title="League image">
        <div className="flex flex-col items-center gap-3 pb-2">
          <LeagueAvatar league={league} size={112} />
          <p className="m-0 text-[14px] text-dim text-center max-w-[300px]">
            A logo or a team photo. It shows in a circle next to the league name, so a simple picture works best.
          </p>
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
        <div className="flex flex-col gap-2 mt-4">
          <button
            type="button"
            disabled={!!busy}
            onClick={() => fileRef.current?.click()}
            className="w-full h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer disabled:opacity-50"
          >
            {busy === 'upload' ? 'Saving…' : hasLogo ? 'Choose another image' : 'Choose image'}
          </button>
          {hasLogo && (
            <button
              type="button"
              disabled={!!busy}
              onClick={onRemove}
              className="w-full h-12 rounded-[14px] bg-alt text-error text-[16px] font-bold border-0 cursor-pointer disabled:opacity-50"
            >
              {busy === 'remove' ? 'Removing…' : 'Remove image'}
            </button>
          )}
        </div>
      </AppSheet>
    </>
  )
}
