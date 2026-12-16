import { X } from 'lucide-react'
import { LeagueBadge } from './HomeParts'

export default function JoinConfirmModal({ league, onClose, onConfirm, joining }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm md:items-center md:p-6">
      <div className="w-full max-w-[440px] bg-surface rounded-t-[24px] p-6 pb-8 md:rounded-[24px] md:pb-6 md:shadow-[0_12px_48px_rgba(0,0,0,0.35)] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-[22px] font-bold tracking-tight text-text">Join league</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-alt text-dim active:opacity-70 transition-opacity"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center gap-3 bg-alt rounded-[18px] px-4 py-3">
          <LeagueBadge league={league} />
          <div>
            <div className="text-[16px] font-semibold text-text">{league.name}</div>
            {league.city && <div className="text-[14px] text-dim mt-0.5">{league.city}</div>}
          </div>
        </div>

        <div className="text-[15px] text-dim leading-relaxed">
          You'll be added as a member and will be able to participate in tournaments.
        </div>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 h-12 rounded-[14px] text-[15px] font-semibold text-text bg-alt border-0 active:opacity-70 transition-opacity"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={joining}
            className="flex-1 h-12 rounded-[14px] bg-accent text-white font-semibold text-[16px] border-0 disabled:opacity-50 transition-opacity"
          >
            {joining ? 'Joining…' : 'Join league'}
          </button>
        </div>
      </div>
    </div>
  )
}
