import { X } from 'lucide-react'

/**
 * One player of the session roster as a list row (Marcador style): the
 * name, "Guest" as a small word, and the remove button for the admin.
 * (File name kept so imports don't move.)
 */
export default function PlayerChip({ player, onRemove, readonly, last = false, note }) {
  return (
    <div className={`flex items-center gap-3 min-h-12 py-1.5 ${last ? '' : 'border-b border-line'}`}>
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
          onClick={() => onRemove(player.id)}
          aria-label={`Remove ${player.name}`}
          className="w-9 h-9 -mr-2 flex items-center justify-center rounded-full text-dim hover:text-error bg-transparent border-0 cursor-pointer shrink-0"
        >
          <X size={18} />
        </button>
      )}
    </div>
  )
}
