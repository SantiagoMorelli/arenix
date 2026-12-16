import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { ChevronLeft, AlertCircle } from 'lucide-react'
import useFocusTrap from '../hooks/useFocusTrap'

export default function QRImportModal({ onImport, onClose }) {
  const [error, setError] = useState(null)
  const scannerRef   = useRef(null)
  const dialogRef    = useRef(null)
  const cancelBtnRef = useRef(null)
  useFocusTrap(dialogRef, { onEscape: onClose, initialFocusRef: cancelBtnRef })

  useEffect(() => {
    const scanner = new Html5Qrcode('qr-import-reader', { verbose: false })
    scannerRef.current = scanner

    scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 240 } },
      (text) => {
        try {
          const parsed = JSON.parse(text)
          if (typeof parsed.score1 === 'undefined' || !Array.isArray(parsed.log)) {
            setError('Invalid QR code. Please scan an Arenix game export.')
            return
          }
          scanner.stop().catch(() => {})
          onImport(parsed)
        } catch {
          setError('Could not read this QR code. Please try again.')
        }
      },
      () => {}
    ).catch(() => {
      setError('Could not access camera. Please allow camera permission and try again.')
    })

    return () => { scanner.stop().catch(() => {}) }
  }, [])

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-import-title"
      className="fixed inset-0 z-50 bg-bg flex flex-col"
    >
      <div className="shrink-0 px-5 pt-[calc(env(safe-area-inset-top)+12px)] md:w-full md:max-w-[680px] md:mx-auto md:pt-[calc(env(safe-area-inset-top)+32px)]">
        <button
          ref={cancelBtnRef}
          type="button"
          onClick={onClose}
          className="h-11 -ml-2 pl-1 pr-3 flex items-center gap-0.5 text-[16px] font-semibold text-accent border-0 bg-transparent cursor-pointer hover:opacity-80"
        >
          <ChevronLeft size={22} />
          Cancel
        </button>
        <h1 id="qr-import-title" className="m-0 mt-1 font-display font-normal text-[40px] leading-none text-text">Scan QR code</h1>
      </div>

      <div className="flex-1 flex flex-col items-center justify-start pt-5 px-5 md:w-full md:max-w-[680px] md:mx-auto">
        <p className="text-[15px] text-dim mb-6 w-full leading-relaxed">
          Point the camera at the code on the scorer&apos;s phone to carry on the
          game. Its points are joined to this one when you save the result.
        </p>
        <div id="qr-import-reader" className="w-full max-w-[320px] rounded-[18px] overflow-hidden bg-surface md:max-w-[420px]" />
        {error && (
          <div role="alert" className="mt-5 w-full max-w-[320px] md:max-w-[420px] bg-surface rounded-[18px] px-4 py-3 flex flex-col gap-0.5">
            <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-error flex items-center gap-1.5">
              <AlertCircle size={16} className="shrink-0" /> Can&apos;t scan
            </span>
            <p className="m-0 text-[15px] text-text leading-snug">{error}</p>
          </div>
        )}
      </div>
    </div>
  )
}
