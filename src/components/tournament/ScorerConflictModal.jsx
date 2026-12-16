/**
 * Dialog when someone else already scores the match the scorer wants to play
 * live: go back (also a tap outside), or continue anyway (only the first
 * saved result counts).
 */
export default function ScorerConflictModal({ scorerName, onGoBack, onContinue }) {
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-black/60" onClick={onGoBack} />
      <div role="dialog" aria-label="Already being scored" className="relative bg-surface p-5 rounded-[22px] max-w-sm w-full shadow-[0_8px_40px_rgba(0,0,0,0.5)]">
        <h2 className="m-0 font-display font-normal text-[30px] leading-none text-text mb-2">Already being scored</h2>
        <div className="text-[15px] text-dim leading-relaxed mb-5">
          <span className="font-semibold text-text">{scorerName}</span> is scoring this match.
          If you both go on, only the first result saved counts.
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onGoBack}
            className="flex-1 h-12 bg-alt text-text text-[16px] font-bold rounded-[14px] border-0 cursor-pointer active:opacity-80"
          >
            Go back
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="flex-1 h-12 bg-accent text-on-accent text-[16px] font-bold rounded-[14px] border-0 cursor-pointer active:opacity-90"
          >
            Continue anyway
          </button>
        </div>
      </div>
    </div>
  )
}
