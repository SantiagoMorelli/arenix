import { Play, PencilLine, Loader2 } from 'lucide-react'
import { Sheet } from '../mixto/MixtoParts'
import { describeTeamById } from '../../lib/teamDisplay'
import TeamName from '../TeamName'
import MatchClipsButton from './MatchClipsButton'
import { playersOfMatch } from '../../lib/clipPlayers'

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
  onShowScoreForm,
  onScore1Change,
  onScore2Change,
  onSaveScore,
  onClose,
  drive = null,
}) {
  const d1 = describeTeamById(tournament.teams, match.team1, leaguePlayers)
  const d2 = describeTeamById(tournament.teams, match.team2, leaguePlayers)

  return (
    <Sheet open title={showScoreForm ? 'Final score' : 'Start match'} onClose={onClose}>
      {!showScoreForm ? (
        <div className="flex flex-col gap-2">
          <div className="bg-surface rounded-[18px] px-4 py-3 mb-2">
            <TeamName info={d1} titleClassName="text-[17px] font-bold text-accent" subtitleClassName="text-[14px] text-dim" />
            <div className="text-[13px] font-semibold text-dim my-1.5">vs</div>
            <TeamName info={d2} titleClassName="text-[17px] font-bold text-free" subtitleClassName="text-[14px] text-dim" />
          </div>
          <button
            onClick={onPlayLive}
            disabled={checkingScorer}
            className="w-full h-14 rounded-[16px] bg-accent text-white font-bold text-[17px] flex items-center justify-center gap-2 border-0 cursor-pointer active:opacity-90 transition-opacity disabled:opacity-60"
          >
            {checkingScorer ? <Loader2 size={18} className="animate-spin" /> : <Play size={20} fill="currentColor" />}
            {checkingScorer ? 'Checking…' : 'Play live'}
          </button>
          <button
            onClick={onShowScoreForm}
            className="w-full h-12 rounded-[14px] bg-surface text-text font-semibold text-[16px] flex items-center justify-center gap-2 border-0 cursor-pointer active:bg-alt transition-colors"
          >
            <PencilLine size={18} /> Enter score
          </button>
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
            <ScoreInput info={d1} tone="text-accent" value={manualScore1} onChange={onScore1Change} />
            <div className="font-display text-[32px] text-dim pb-3 flex-shrink-0">–</div>
            <ScoreInput info={d2} tone="text-free" value={manualScore2} onChange={onScore2Change} />
          </div>
          <div className="text-[14px] text-center">
            {(manualScore1 !== '' && manualScore1 === manualScore2)
              ? <span className="text-error font-semibold">Matches cannot end in a tie.</span>
              : <span className="text-dim">Enter the final score.</span>}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onShowScoreForm(false)}
              className="flex-1 h-12 rounded-[14px] bg-surface text-text font-semibold text-[16px] border-0 cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={onSaveScore}
              disabled={savingScore || !manualScore1 || !manualScore2 || parseInt(manualScore1) === parseInt(manualScore2)}
              className="flex-1 h-12 rounded-[14px] bg-accent text-white font-bold text-[16px] border-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {savingScore ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving…
                </>
              ) : 'Save result'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function ScoreInput({ info, tone, value, onChange }) {
  return (
    <label className="flex-1 min-w-0 flex flex-col">
      <TeamName
        info={info}
        align="center"
        className="mb-1.5"
        titleClassName={`text-[15px] font-bold ${tone}`}
      />
      <input
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="0"
        className="w-full h-16 text-center font-display text-[40px] leading-none text-text bg-surface rounded-[16px] border border-transparent focus:border-accent focus:outline-none"
      />
    </label>
  )
}
