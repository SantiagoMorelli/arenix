import { describeTeam } from '../../lib/teamDisplay'

/**
 * Dialog before going back into a match in progress (Marcador style): Bebas
 * title, the two teams, one line on what happens, Cancel and Resume side by side.
 */
export default function ResumeMatchModal({ game, session, onConfirm, onCancel }) {
  const tName = (tid) => {
    const t = session.teams.find(x => x.id === tid)
    return t ? describeTeam({ ...t, players: t.playerIds || [] }, session.players).title : '?'
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <div role="dialog" aria-label="Resume match?" className="relative w-full max-w-sm bg-surface rounded-[22px] p-5 shadow-[0_8px_40px_rgba(0,0,0,0.5)]">
        <h2 className="m-0 font-display font-normal text-[30px] leading-none text-text mb-3">Resume match?</h2>
        <div className="flex flex-col gap-0.5 mb-2">
          <span className="text-[16px] font-semibold text-text truncate">{tName(game.team1Id)}</span>
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">vs</span>
          <span className="text-[16px] font-semibold text-text truncate">{tName(game.team2Id)}</span>
        </div>
        <div className="text-[15px] text-dim leading-relaxed mb-5">You go back to the match screen.</div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 h-12 rounded-[14px] bg-alt text-text text-[16px] font-bold border-0 cursor-pointer active:opacity-80"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
          >
            Resume
          </button>
        </div>
      </div>
    </div>
  )
}
