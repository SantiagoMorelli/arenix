import { Sheet, BigButton } from '../mixto/MixtoParts'
import { describeTeamById } from '../../lib/teamDisplay'
import TeamName from '../TeamName'
import MatchClipsButton from './MatchClipsButton'
import { playersOfMatch } from '../../lib/clipPlayers'

/**
 * Sheet a scorer opens on an unplayed match: the two teams as a scoreboard,
 * then Play live (main), Enter score, and Clips for admins and camera
 * operators. "Enter score" turns the sheet into the final-score form.
 *
 * On a match being scored live (`live`) it is "Match in progress": the score
 * so far, Resume match (main), Clips, and a small Start over that's only
 * there while the match has no winner (it asks first). A match that ended
 * but wasn't saved only offers Resume, which opens its Save result screen.
 */
export default function StartMatchModal({
  match,
  tournament,
  leaguePlayers,
  showScoreForm,
  manualScore1,
  manualScore2,
  checkingScorer,
  savingScore,
  onPlayLive,
  live = false,
  liveProgress = null,
  liveLoading = false,
  onResume,
  onStartOver,
  onShowScoreForm,
  onScore1Change,
  onScore2Change,
  onSaveScore,
  onClose,
  drive = null,
}) {
  const d1 = describeTeamById(tournament.teams, match.team1, leaguePlayers)
  const d2 = describeTeamById(tournament.teams, match.team2, leaguePlayers)
  const n1 = parseInt(manualScore1, 10)
  const n2 = parseInt(manualScore2, 10)
  // A tie only counts as a mistake once a real score is typed (not 0–0).
  const tie = !isNaN(n1) && n1 === n2 && n1 > 0
  const lead = isNaN(n1) || isNaN(n2) || n1 === n2 ? 0 : n1 > n2 ? 1 : 2
  const cantSave = savingScore || !manualScore1 || !manualScore2 || parseInt(manualScore1) === parseInt(manualScore2)

  return (
    <Sheet open title={live ? 'Match in progress' : showScoreForm ? 'Final score' : 'Start match'} onClose={onClose}>
      {live ? (
        <div className="flex flex-col gap-2">
          <div className="bg-surface rounded-[18px] px-4 py-1 mb-2">
            {match.label && (
              <span className="block pt-2.5 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{match.label}</span>
            )}
            <TeamName info={d1} className="py-2.5 border-b border-line" titleClassName="text-[17px] font-semibold text-text" subtitleClassName="text-[14px] text-dim" />
            <TeamName info={d2} className="py-2.5" titleClassName="text-[17px] font-semibold text-text" subtitleClassName="text-[14px] text-dim" />
            <ProgressLine progress={liveProgress} loading={liveLoading} />
          </div>
          <BigButton onClick={onResume} disabled={checkingScorer}>
            {checkingScorer ? 'Opening…' : 'Resume match'}
          </BigButton>
          <MatchClipsButton
            match={match}
            drive={drive}
            title={`${d1.text} vs ${d2.text}`}
            tournament={tournament}
            leaguePlayers={leaguePlayers}
            players={playersOfMatch(tournament, leaguePlayers, match)}
          />
          {!liveLoading && liveProgress?.winner == null && (
            <button
              type="button"
              onClick={onStartOver}
              disabled={checkingScorer}
              className="h-11 mt-1 bg-transparent border-0 text-[15px] font-semibold text-error cursor-pointer disabled:opacity-50"
            >
              Start over
            </button>
          )}
        </div>
      ) : !showScoreForm ? (
        <div className="flex flex-col gap-2">
          <div className="bg-surface rounded-[18px] px-4 py-1 mb-2">
            {match.label && (
              <span className="block pt-2.5 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{match.label}</span>
            )}
            <TeamName info={d1} className="py-2.5 border-b border-line" titleClassName="text-[17px] font-semibold text-text" subtitleClassName="text-[14px] text-dim" />
            <TeamName info={d2} className="py-2.5" titleClassName="text-[17px] font-semibold text-text" subtitleClassName="text-[14px] text-dim" />
          </div>
          <BigButton onClick={onPlayLive} disabled={checkingScorer}>
            {checkingScorer ? 'Checking…' : 'Play live'}
          </BigButton>
          <BigButton variant="soft" onClick={() => onShowScoreForm(true)}>
            Enter score
          </BigButton>
          <MatchClipsButton
            match={match}
            drive={drive}
            title={`${d1.text} vs ${d2.text}`}
            tournament={tournament}
            leaguePlayers={leaguePlayers}
            players={playersOfMatch(tournament, leaguePlayers, match)}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex gap-3 items-end">
            <ScoreInput info={d1} value={manualScore1} onChange={onScore1Change} winning={lead === 1} />
            <div className="font-display text-[32px] text-dim pb-3 flex-shrink-0">–</div>
            <ScoreInput info={d2} value={manualScore2} onChange={onScore2Change} winning={lead === 2} />
          </div>
          {tie && (
            <div className="text-[14px] text-center text-error font-semibold">A match can’t end in a tie.</div>
          )}
          <div className="flex gap-2">
            <BigButton variant="soft" className="flex-1" onClick={() => onShowScoreForm(false)}>
              Back
            </BigButton>
            <BigButton className="flex-1" onClick={onSaveScore} disabled={cantSave}>
              {savingScore ? 'Saving…' : 'Save result'}
            </BigButton>
          </div>
        </div>
      )}
    </Sheet>
  )
}

/**
 * Where a live match stands, in one line under the teams: each finished set,
 * then the set being played ("Now 3–5"), or "Ended · not saved".
 */
function ProgressLine({ progress, loading }) {
  let text = null
  if (loading) text = 'Loading the score…'
  else if (progress) {
    const sets = (progress.sets || []).map(st => `${st.s1}–${st.s2}`)
    if (progress.winner != null) text = [...sets, 'Ended · not saved'].join(' · ')
    else if (progress.betweenSets) text = [...sets, 'Set break'].join(' · ')
    else text = [...sets, `Now ${progress.score1 ?? 0}–${progress.score2 ?? 0}`].join(' · ')
  }
  if (!text) return null
  return (
    <div className="py-2.5 border-t border-line text-[14px] font-semibold text-success flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-success dot-pulse shrink-0" />
      <span className="truncate">{text}</span>
    </div>
  )
}

/** One team's score box; the higher score shows in orange as it's typed. */
function ScoreInput({ info, value, onChange, winning = false }) {
  return (
    <label className="flex-1 min-w-0 flex flex-col">
      <TeamName
        info={info}
        align="center"
        className="mb-1.5"
        titleClassName="text-[15px] font-semibold text-text"
        showSubtitle={false}
      />
      <input
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={e => e.target.select()}
        placeholder="0"
        aria-label={`Score of ${info.text || info.title}`}
        className={`w-full h-20 text-center font-display text-[52px] leading-none ${winning ? 'text-accent' : 'text-text'} bg-surface rounded-[16px] border-2 border-transparent focus:border-accent focus:outline-none`}
      />
    </label>
  )
}
