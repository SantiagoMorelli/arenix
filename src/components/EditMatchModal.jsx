import { useRef, useState } from 'react'
import { SAVE_KEY } from '../hooks/useLiveGame'
import { reopenMatch, quickEditMatchScores } from '../services/tournamentService'
import useFocusTrap from '../hooks/useFocusTrap'
import { X, Loader2 } from 'lucide-react'
import { isRefereeCorrection } from '../hooks/liveGame/serveRotation'
import { teamText } from '../lib/teamDisplay'

function reconstructGameState(match, tournament) {
  const log  = match.log  || []
  const sets = match.sets || []

  // Find last set-separator (entries without a 'team' field)
  let lastSepIdx = -1
  for (let i = log.length - 1; i >= 0; i--) {
    // A referee's correction (serve change, side switch) is not a set separator.
    if (!log[i].team && !isRefereeCorrection(log[i])) { lastSepIdx = i; break }
  }

  const currentEntries = log.slice(lastSepIdx + 1).filter(e => e.team)
  let score1 = 0, score2 = 0, points = 0
  if (currentEntries.length > 0) {
    const last = currentEntries[currentEntries.length - 1]
    score1 = last.t1
    score2 = last.t2
    points = currentEntries.length
  }

  // All entries in match.sets are "completed" sets. Strip the last one so we
  // resume scoring within it — score1/score2 from the log are already that
  // last set's running totals, not a new set's scores.
  const completedSets  = sets.length > 0 ? sets.slice(0, -1) : []
  const setsPerMatch   = tournament?.setsPerMatch || 1
  // Use completedSets.length so the tiebreak threshold (15 pts) triggers correctly
  const pointsToWin    = completedSets.length === setsPerMatch - 1 ? 15 : 21
  const team1          = tournament?.teams?.find(t => t.id === match.team1)
  const team2          = tournament?.teams?.find(t => t.id === match.team2)
  const t1ServeOrder   = team1?.players || []
  const t2ServeOrder   = team2?.players || []

  return {
    team1Id: match.team1,
    team2Id: match.team2,
    gameStarted: true,
    score1,
    score2,
    sets: completedSets,
    log,
    winner: null,
    t1FirstServer: 0,
    t2FirstServer: 0,
    t1InitialSide: 'left',
    serveIndex: 0,
    side: { t1: 'left', t2: 'right' },
    points,
    pointsToWin,
    t1ServeOrder,
    t2ServeOrder,
    history: [],
  }
}

/**
 * EditMatchModal
 *
 * The backend operations are injected so the same modal serves both league
 * matches and device-only local tournaments. Defaults point at Supabase, so
 * existing call sites need no changes.
 *
 * @param {function} [quickEdit]   (matchId, sets, score1, score2, winnerId, tournament) => Promise
 * @param {function} [reopen]      (matchId, tournament) => Promise
 * @param {string}   [saveKey]     localStorage key the reopened game restores from
 * @param {function} [buildMatchPath] (matchId) => route to the live match screen
 */
export default function EditMatchModal({
  match, tournament, teams, players = [], leagueId, tournamentId, onSave, onClose, navigate,
  quickEdit = quickEditMatchScores,
  reopen = reopenMatch,
  saveKey = SAVE_KEY,
  buildMatchPath,
}) {
  const hasSets = match.sets && match.sets.length > 0

  // Build editable sets array: [{ s1, s2 }]
  const initialSets = hasSets
    ? match.sets.map(s => ({ s1: s.s1, s2: s.s2 }))
    : [{ s1: match.score1, s2: match.score2 }]

  const [editSets, setEditSets]   = useState(initialSets)
  const [saving,   setSaving]     = useState(false)
  const [reopening, setReopening] = useState(false)
  const [error,    setError]      = useState(null)

  const dialogRef  = useRef(null)
  const saveBtnRef = useRef(null)
  useFocusTrap(dialogRef, { onEscape: onClose, initialFocusRef: saveBtnRef })

  const adjust = (setIdx, team, delta) => {
    setEditSets(prev => prev.map((s, i) => {
      if (i !== setIdx) return s
      const val = team === 1 ? Math.max(0, s.s1 + delta) : Math.max(0, s.s2 + delta)
      return team === 1 ? { ...s, s1: val } : { ...s, s2: val }
    }))
  }

  // Compute derived winner info
  const computedSets = editSets.map(s => ({
    ...s,
    winner: s.s1 > s.s2 ? 1 : s.s2 > s.s1 ? 2 : null,
  }))

  const t1SetsWon  = computedSets.filter(s => s.winner === 1).length
  const t2SetsWon  = computedSets.filter(s => s.winner === 2).length
  const matchWinner = t1SetsWon > t2SetsWon
    ? match.team1
    : t2SetsWon > t1SetsWon
    ? match.team2
    : null
  const isTie      = computedSets.some(s => s.winner === null)
  const canSave    = !!matchWinner && !isTie && !saving

  const isSingleSet = (tournament?.setsPerMatch ?? 1) === 1
  const newScore1   = hasSets && !isSingleSet ? t1SetsWon : editSets[0]?.s1 ?? 0
  const newScore2   = hasSets && !isSingleSet ? t2SetsWon : editSets[0]?.s2 ?? 0

  const t1Name = teamText(teams, match.team1, players)
  const t2Name = teamText(teams, match.team2, players)

  const handleSave = async () => {
    if (!canSave) return
    setSaving(true)
    setError(null)
    try {
      const newSets = hasSets
        ? computedSets.map(s => ({ s1: s.s1, s2: s.s2, winner: s.winner }))
        : null
      await quickEdit(match.id, newSets, newScore1, newScore2, matchWinner, tournament)
      onSave()
    } catch {
      setError('Failed to save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleReopen = async () => {
    setReopening(true)
    setError(null)
    try {
      await reopen(match.id, tournament)
      const gameState = reconstructGameState(match, tournament)
      try { localStorage.setItem(saveKey, JSON.stringify(gameState)) } catch { /* storage full or blocked: the live screen rebuilds from the server */ }
      navigate(
        buildMatchPath
          ? buildMatchPath(match.id)
          : `/league/${leagueId}/tournament/${tournamentId}/match/${match.id}`
      )
    } catch {
      setError('Failed to reopen match. Please try again.')
      setReopening(false)
    }
  }

  // One team line inside a set: name on the left, − score + on the right.
  // Steppers are 44px so they are easy to hit; the score is a Bebas number.
  const teamLine = (setIdx, team, name, value, won, last) => (
    <div className={`flex items-center gap-3 min-h-[60px] ${last ? '' : 'border-b border-line'}`}>
      <span className={`flex-1 min-w-0 truncate text-[16px] ${won ? 'font-bold text-text' : 'font-semibold text-dim'}`}>
        {name}
      </span>
      <button
        type="button"
        onClick={() => adjust(setIdx, team, -1)}
        aria-label={`One point less for ${name}`}
        className="w-11 h-11 shrink-0 flex items-center justify-center bg-alt rounded-full text-[22px] font-bold text-text active:opacity-70 cursor-pointer border-0"
      >
        −
      </button>
      <span className={`w-12 shrink-0 text-center font-display text-[36px] leading-none ${won ? 'text-accent' : 'text-text'}`}>{value}</span>
      <button
        type="button"
        onClick={() => adjust(setIdx, team, +1)}
        aria-label={`One point more for ${name}`}
        className="w-11 h-11 shrink-0 flex items-center justify-center bg-alt rounded-full text-[22px] font-bold text-accent active:opacity-70 cursor-pointer border-0"
      >
        +
      </button>
    </div>
  )

  const multi = hasSets && editSets.length > 1

  return (
    <div className="absolute inset-0 z-[110] flex items-end justify-center md:items-center md:p-6">
      <div className="absolute inset-0 bg-black/40" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-match-title"
        className="relative z-10 w-full max-w-[560px] max-h-[90dvh] overflow-y-auto bg-bg rounded-t-[24px] px-5 pt-3 pb-8 shadow-[0_-8px_40px_rgba(0,0,0,0.3)] md:rounded-[24px] md:px-6 md:pt-6 md:pb-6"
      >
        <div className="w-10 h-1 rounded-full bg-line mx-auto mb-3 md:hidden" />

        {/* Header: Bebas title + round close */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 id="edit-match-title" className="m-0 font-display font-normal text-[30px] leading-none text-text">Edit result</h2>
            <div className="text-[14px] text-dim mt-1 truncate">{t1Name} vs {t2Name}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 -mt-1 -mr-1 shrink-0 rounded-full bg-surface flex items-center justify-center border-0 cursor-pointer text-dim hover:text-text"
          >
            <X size={20} />
          </button>
        </div>

        {/* One card per set: kicker (set, or Tied), then the two teams; the
            team taking the set is bold with its score in orange */}
        <div className="flex flex-col gap-3">
          {editSets.map((s, i) => {
            const setWinner = s.s1 > s.s2 ? 1 : s.s2 > s.s1 ? 2 : null
            return (
              <div key={i} className="bg-surface rounded-[18px] px-4 pt-3 pb-1">
                {multi && (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Set {i + 1}</span>
                    {!setWinner && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-error">Tied</span>}
                  </div>
                )}
                {teamLine(i, 1, t1Name, s.s1, setWinner === 1, false)}
                {teamLine(i, 2, t2Name, s.s2, setWinner === 2, true)}
              </div>
            )
          })}
        </div>

        {/* The result this will save, in words */}
        <div className="mt-4 px-1">
          {matchWinner && !isTie ? (
            <>
              <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">New result</span>
              <span className="block text-[16px] font-semibold text-text mt-0.5">
                {matchWinner === match.team1 ? t1Name : t2Name} win {Math.max(newScore1, newScore2)}–{Math.min(newScore1, newScore2)}
              </span>
            </>
          ) : (
            <span className="block text-[15px] font-semibold text-error">Scores are tied. Change one to pick a winner.</span>
          )}
        </div>

        {error && (
          <div className="mt-3 px-1 text-[15px] text-error font-semibold">{error}</div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2 mt-5">
          <button
            ref={saveBtnRef}
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className="w-full h-12 rounded-[14px] bg-accent text-on-accent font-bold text-[16px] border-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving…
              </>
            ) : 'Save changes'}
          </button>

          <button
            type="button"
            onClick={handleReopen}
            disabled={reopening}
            className="w-full h-12 rounded-[14px] bg-surface text-text font-semibold text-[16px] border-0 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {reopening ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Opening…
              </>
            ) : 'Reopen live scoring'}
          </button>
          <div className="text-[13px] text-dim text-center leading-snug">
            Reopen to carry on scoring from the saved points.
          </div>
        </div>
      </div>
    </div>
  )
}
