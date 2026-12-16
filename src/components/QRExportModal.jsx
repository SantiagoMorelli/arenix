import { useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { QrCode } from 'lucide-react'
import useFocusTrap from '../hooks/useFocusTrap'

/**
 * QRExportModal
 *
 * Props:
 *   payload        — object to encode in the QR
 *   onOpen         — called once when the modal opens; the parent uploads the
 *                    point log right away, before the other phone scans
 *   onClose        — called when the user dismisses without saving the log
 *   onDone         — called when the user taps "Done"; the parent uses this
 *                    hook to save the partial log to Supabase before closing.
 *                    Falls back to onClose if not provided.
 */
export default function QRExportModal({ payload, onOpen, onClose, onDone }) {
  const data = JSON.stringify(payload)

  // Upload the point log as soon as the QR shows, not only on Done: the phone
  // handing off may die before anyone taps Done.
  useEffect(() => {
    onOpen?.()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dialogRef  = useRef(null)
  const doneBtnRef = useRef(null)
  useFocusTrap(dialogRef, { onEscape: onClose, initialFocusRef: doneBtnRef })

  const handleDone = () => {
    if (onDone) {
      onDone(onClose)
    } else {
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-bg/95 flex flex-col items-center justify-center p-5 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-export-title"
        className="bg-surface rounded-[22px] p-5 max-w-[360px] w-full shadow-[0_8px_40px_rgba(0,0,0,0.5)]"
      >
        <QrCode size={28} className="text-accent mb-3" />
        <h2 id="qr-export-title" className="m-0 font-display font-normal text-[30px] leading-none text-text mb-2">Hand off this match</h2>
        <p className="m-0 text-[15px] text-dim mb-5 leading-relaxed">
          Scan this code with the other phone to carry on from the current score.
          The points so far are already saved.
        </p>
        <div className="bg-white p-4 rounded-[18px] flex items-center justify-center mb-5">
          <QRCodeSVG value={data} size={220} />
        </div>
        <button
          ref={doneBtnRef}
          type="button"
          onClick={handleDone}
          className="w-full h-12 bg-accent text-on-accent rounded-[14px] text-[16px] font-bold border-0 cursor-pointer active:opacity-90 hover:opacity-90"
        >
          Done
        </button>
      </div>
    </div>
  )
}
