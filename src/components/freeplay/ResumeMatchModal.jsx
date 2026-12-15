import { RotateCcw } from 'lucide-react'

export default function ResumeMatchModal({ game, session, onConfirm, onCancel }) {
  const tName = (tid) => session.teams.find(t => t.id === tid)?.name || '?'

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-5">
      <div className="bg-surface rounded-[24px] max-w-[340px] w-full p-5 shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
        <div className="w-11 h-11 rounded-full bg-free/15 text-free flex items-center justify-center mb-3">
          <RotateCcw size={22} />
        </div>
        <div className="text-[22px] font-bold text-text mb-1.5">Resume match?</div>
        <div className="text-[15px] font-semibold text-text mb-1">
          {tName(game.team1Id)} vs {tName(game.team2Id)}
        </div>
        <div className="text-[14px] text-dim mb-6">You&apos;ll be taken to the match setup screen.</div>
        <button
          onClick={onConfirm}
          className="w-full h-14 bg-free text-white text-[16px] font-bold rounded-[16px] mb-2.5 border-0 cursor-pointer active:opacity-90"
        >
          Resume match
        </button>
        <button
          onClick={onCancel}
          className="w-full h-12 bg-transparent text-text text-[16px] font-semibold rounded-[16px] border-0 cursor-pointer active:opacity-70"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
