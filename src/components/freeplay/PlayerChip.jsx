import { useState } from 'react'
import { X } from 'lucide-react'
import { ConfirmModal } from '../ui-new'

/**
 * One player of the session roster as a list row (Marcador style): the
 * name, "Guest" as a small word, and the remove button for the admin.
 * With `confirmRemove` the remove asks first (a saved session); without it
 * (the wizard's staged list) it removes straight away.
 * (File name kept so imports don't move.)
 */
export default function PlayerChip({ player, onRemove, readonly, last = false, note, confirmRemove = false }) {
  const [asking, setAsking] = useState(false)
  const remove = () => (confirmRemove ? setAsking(true) : onRemove(player.id))
  return (
    <div className={`flex items-center gap-3 min-h-12 py-1 ${last ? '' : 'border-b border-line'}`}>
      <span className="flex-1 min-w-0 flex flex-col">
        <span className="text-[16px] font-semibold text-text truncate">{player.name}</span>
        {note && <span className="text-[13px] text-dim truncate">{note}</span>}
      </span>
      {player.isGuest && (
        <span className="shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Guest</span>
      )}
      {!readonly && (
        <button
          type="button"
          onClick={remove}
          aria-label={`Remove ${player.name}`}
          className="w-11 h-11 -mr-2.5 flex items-center justify-center rounded-full text-dim hover:text-error bg-transparent border-0 cursor-pointer shrink-0"
        >
          <X size={18} />
        </button>
      )}
      {confirmRemove && (
        <ConfirmModal
          open={asking}
          title="Remove player?"
          message={`${player.name} leaves the session and any team they're on.`}
          confirmLabel="Remove"
          onConfirm={() => { setAsking(false); onRemove(player.id) }}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  )
}
