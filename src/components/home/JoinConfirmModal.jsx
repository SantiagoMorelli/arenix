/**
 * Join a public league: a Marcador dialog. The question is the title, one
 * plain line says what joining means, Cancel and Join side by side. A tap
 * outside closes it (unless the join is already on its way).
 */
export default function JoinConfirmModal({ league, onClose, onConfirm, joining }) {
  const players = league.playerCount > 0
    ? `${league.playerCount} ${league.playerCount === 1 ? 'player' : 'players'}`
    : null
  const where = [league.city, players].filter(Boolean).join(' · ')
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
      <div className="absolute inset-0 bg-black/60" onClick={joining ? undefined : onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-league-title"
        className="relative w-full max-w-sm bg-surface rounded-[22px] shadow-[0_8px_40px_rgba(0,0,0,0.5)] p-5"
      >
        {where && (
          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1 truncate">{where}</div>
        )}
        <h2 id="join-league-title" className="m-0 font-display font-normal text-[30px] leading-none text-text mb-2 break-words">
          Join {league.name}?
        </h2>
        <p className="m-0 text-[15px] text-dim leading-relaxed mb-5">
          You&apos;ll join as a player.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-12 rounded-[14px] text-[16px] font-bold text-text bg-alt border-0 cursor-pointer active:opacity-70"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={joining}
            className="flex-1 h-12 rounded-[14px] bg-accent text-on-accent font-bold text-[16px] border-0 cursor-pointer disabled:opacity-50"
          >
            {joining ? 'Joining…' : 'Join'}
          </button>
        </div>
      </div>
    </div>
  )
}
