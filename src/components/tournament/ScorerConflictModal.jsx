/**
 * Dialog when another phone is already scoring the match the scorer wants to
 * play live. With a match that can be rebuilt from its log (`progress`), it
 * shows how the match stands and offers "Resume here": this phone takes the
 * match over where it is, and the other phone stops scoring. A match started
 * before resume existed (`legacy`) keeps the old choice, "Continue anyway"
 * (only the first result saved counts). With no points yet, "Score here"
 * simply takes the match. Go back (also a tap outside) leaves it.
 */
export default function ScorerConflictModal({
  scorerName, progress = null, legacy = false, t1Name, t2Name,
  onGoBack, onResume, onContinue, resuming = false,
}) {
  const ago = progress?.updatedAt ? agoText(progress.updatedAt) : null
  const sets = progress?.sets || []
  const setsOf = (n) => sets.filter(s => s.winner === n).length
  const multi = (progress?.setsPerMatch || 1) > 1
  const status = !progress ? null
    : progress.winner ? 'Match finished · result not saved yet'
    : progress.betweenSets ? `Break before set ${progress.betweenSets.nextSetNum}`
    : `Set ${progress.currentSetNum}`
  const hasPoints = !!progress && (progress.points > 0 || sets.length > 0 || !!progress.winner)

  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-black/60" onClick={onGoBack} />
      <div role="dialog" aria-label="Match in progress" className="relative bg-surface p-5 rounded-[22px] max-w-sm w-full shadow-[0_8px_40px_rgba(0,0,0,0.5)]">
        <h2 className="m-0 font-display font-normal text-[30px] leading-none text-text mb-2">
          {legacy ? 'Already being scored' : 'Match in progress'}
        </h2>
        <div className="text-[15px] text-dim leading-relaxed">
          <span className="font-semibold text-text">{scorerName}</span> is scoring it on another phone.
          {legacy && ' If you both go on, only the first result saved counts.'}
        </div>

        {hasPoints && (
          <div className="bg-bg rounded-[16px] px-3.5 py-3 mt-4">
            {[1, 2].map(n => (
              <div key={n} className="flex items-center gap-2.5 min-h-10">
                <span className={`flex-1 min-w-0 truncate text-[15px] font-bold ${n === 1 ? 'text-accent' : 'text-free'}`}>{n === 1 ? t1Name : t2Name}</span>
                {multi && <span className="text-[13px] text-dim whitespace-nowrap">{setsOf(n)} {setsOf(n) === 1 ? 'set' : 'sets'}</span>}
                {!progress.betweenSets && !progress.winner && (
                  <span className="font-display text-[34px] leading-none text-text w-10 text-right">{n === 1 ? progress.score1 : progress.score2}</span>
                )}
              </div>
            ))}
            <div className="text-[13px] text-dim mt-1.5">
              {status}{ago ? ` · updated ${ago}` : ''}
            </div>
          </div>
        )}

        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={onGoBack}
            className="flex-1 h-12 bg-alt text-text text-[16px] font-bold rounded-[14px] border-0 cursor-pointer active:opacity-80"
          >
            Go back
          </button>
          {legacy ? (
            <button
              type="button"
              onClick={onContinue}
              className="flex-1 h-12 bg-accent text-on-accent text-[16px] font-bold rounded-[14px] border-0 cursor-pointer active:opacity-90"
            >
              Continue anyway
            </button>
          ) : (
            <button
              type="button"
              onClick={hasPoints ? onResume : onContinue}
              disabled={resuming}
              className="flex-1 h-12 bg-accent text-on-accent text-[16px] font-bold rounded-[14px] border-0 cursor-pointer active:opacity-90 disabled:opacity-60"
            >
              {resuming ? 'Opening…' : hasPoints ? 'Resume here' : 'Score here'}
            </button>
          )}
        </div>
        {!legacy && (
          <p className="m-0 mt-3.5 text-[13px] text-dim text-center leading-snug">
            The other phone stops scoring. No signal? Pass it by QR from that phone.
          </p>
        )}
      </div>
    </div>
  )
}

function agoText(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (s < 60) return `${s} s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  return `${Math.round(m / 60)} h ago`
}
