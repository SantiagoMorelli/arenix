import { ChevronLeft } from 'lucide-react'
import { MarcadorMenu } from '../Marcador'
import { SessionStatus } from './RankingTables'
import { DESK } from '../../lib/desktop'

/** "Sat 21 Nov" from a yyyy-mm-dd date or a timestamp, read as a local day. */
function shortDate(val) {
  if (!val) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(val))
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(val)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/**
 * Session header in the Marcador style (like the tournament header): back
 * on the left, the ⋯ menu on the right with text-only items, then a small
 * "Free play · date" line and the session name in big Bebas with its status.
 * Editing the name and league lives in the menu.
 */
export default function SessionHeader({
  session, isAdmin, isFinished,
  onBack, onEditSession,
  onCopyLink, copied,
  onConfirmEnd, onConfirmDelete,
}) {
  const kicker = ['Free play', shortDate(session.date || session.created_at)].filter(Boolean).join(' · ')
  const items = [
    { label: 'Edit name and league', onClick: onEditSession, hidden: !isAdmin || isFinished },
    { label: copied ? 'Link copied' : 'Copy invite link', onClick: onCopyLink },
    { label: 'Finish session', onClick: onConfirmEnd, hidden: !isAdmin || isFinished },
    ...(isAdmin ? ['-', { label: 'Delete session', onClick: onConfirmDelete, danger: true }] : []),
  ]

  return (
    <div className="screen__top bg-bg text-text">
      <div className={`px-4 pt-1 pb-3 ${DESK}`}>
        <div className="flex items-center justify-between h-11">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center bg-transparent border-0 cursor-pointer text-text"
          >
            <ChevronLeft size={26} strokeWidth={2} />
          </button>
          <MarcadorMenu items={items} ariaLabel="Session menu" className="-mr-2" />
        </div>
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">{kicker}</div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="m-0 font-display font-normal text-[44px] leading-none text-text break-words min-w-0 lg:text-[52px]">
            {session.name || 'Free play'}
          </h1>
          <SessionStatus finished={isFinished} className="shrink-0" />
        </div>
      </div>
    </div>
  )
}
