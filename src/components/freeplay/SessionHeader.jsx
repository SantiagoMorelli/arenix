import { useState } from 'react'
import { Link2, Pencil, MoreHorizontal, ChevronLeft, Flag, Trash2 } from 'lucide-react'
import { DESK } from '../../lib/desktop'

function SessionMenu({ isAdmin, isFinished, onCopyLink, copied, onConfirmEnd, onConfirmDelete }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Session menu"
        className="w-10 h-10 flex items-center justify-center bg-transparent border-0 rounded-full text-text cursor-pointer hover:bg-alt/60"
      >
        <MoreHorizontal size={22} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 z-50 bg-surface rounded-[18px] shadow-[0_8px_32px_rgba(0,0,0,0.25)] overflow-hidden min-w-[220px]">
            <button
              onClick={() => { setOpen(false); onCopyLink() }}
              className="w-full px-4 py-3.5 text-left text-[15px] font-medium text-text flex items-center gap-3 active:bg-alt border-0 bg-transparent cursor-pointer hover:bg-alt/60"
            >
              <span className="text-free"><Link2 size={18} strokeWidth={2} /></span>
              {copied ? 'Copied' : 'Copy invite link'}
            </button>
            {isAdmin && !isFinished && (
              <button
                onClick={() => { setOpen(false); onConfirmEnd() }}
                className="w-full px-4 py-3.5 text-left text-[15px] font-medium text-error flex items-center gap-3 active:bg-alt border-0 bg-transparent cursor-pointer border-t border-line hover:bg-alt/60"
              >
                <Flag size={18} />
                Finish session
              </button>
            )}
            {isAdmin && (
              <button
                onClick={() => { setOpen(false); onConfirmDelete() }}
                className="w-full px-4 py-3.5 text-left text-[15px] font-medium text-error flex items-center gap-3 active:bg-alt border-0 bg-transparent cursor-pointer border-t border-line hover:bg-alt/60"
              >
                <Trash2 size={18} />
                Delete session
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default function SessionHeader({
  session, isAdmin, isFinished,
  onBack, onEditSession,
  onCopyLink, copied,
  onConfirmEnd, onConfirmDelete,
}) {
  return (
    <div className="screen__top bg-bg text-text">
      <div className={`flex items-center gap-1 px-2 py-1.5 ${DESK}`}>
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text"
        >
          <ChevronLeft size={24} />
        </button>
        <div className="flex-1" />
        <SessionMenu
          isAdmin={isAdmin}
          isFinished={isFinished}
          onCopyLink={onCopyLink}
          copied={copied}
          onConfirmEnd={onConfirmEnd}
          onConfirmDelete={onConfirmDelete}
        />
      </div>
      <div className={`px-4 pt-1 pb-4 ${DESK}`}>
        <div className="text-[14px] text-dim mb-0.5 flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${isFinished ? 'bg-dim' : 'bg-free'}`} />
          Free play · {isFinished ? 'Finished' : 'Active'}
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text truncate lg:text-[34px]">
            {session.name || 'Free play'}
          </h1>
          {isAdmin && !isFinished && (
            <button
              type="button"
              onClick={onEditSession}
              aria-label="Edit session"
              className="w-9 h-9 flex items-center justify-center rounded-full text-dim bg-transparent border-0 cursor-pointer shrink-0 hover:bg-alt/60 hover:text-text"
            >
              <Pencil size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
