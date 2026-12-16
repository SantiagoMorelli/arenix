import { Play, PencilLine, Loader2 } from 'lucide-react'
import { Sheet } from '../mixto/MixtoParts'
import { teamName, isDefaultTeamName } from '../../lib/tournament'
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
  const getNames = id => {
    const t = tournament.teams.find(x => x.id === id)
    return (t?.players || []).map(pid => {
      const p = leaguePlayers.find(x => x.id === pid)
      return p ? (p.displayName || p.nickname || p.name) : 'Unknown'
    }).join(' & ')
  }

  const n1 = getNames(match.team1)
  const n2 = getNames(match.team2)
  const t1 = teamName(tournament.teams, match.team1)
  const t2 = teamName(tournament.teams, match.team2)

  return (
    <Sheet open title={showScoreForm ? 'Final score' : 'Start match'} onClose={onClose}>
      {!showScoreForm ? (
        <div className="flex flex-col gap-2">
          <div className="bg-surface rounded-[18px] px-4 py-3 mb-2">
            {/* Players first; a team name the admin chose stays under them. */}
            <TeamLine name={n1 || t1} players={n1 && !isDefaultTeamName(t1) ? t1 : ''} tone="text-accent" />
            <div className="text-[13px] font-semibold text-dim my-1.5">vs</div>
            <TeamLine name={n2 || t2} players={n2 && !isDefaultTeamName(t2) ? t2 : ''} tone="text-free" />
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
            title={`${t1} vs ${t2}`}
            tournamentId={tournament.id}
            players={playersOfMatch(tournament, leaguePlayers, match)}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex gap-3 items-end">
            <ScoreInput name={t1} players={n1} tone="text-accent" value={manualScore1} onChange={onScore1Change} />
            <div className="font-display text-[32px] text-dim pb-3 flex-shrink-0">–</div>
            <ScoreInput name={t2} players={n2} tone="text-free" value={manualScore2} onChange={onScore2Change} />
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

function TeamLine({ name, players, tone }) {
  return (
    <div className="min-w-0">
      <div className={`text-[17px] font-bold truncate ${tone}`}>{name}</div>
      {players && <div className="text-[14px] text-dim truncate">{players}</div>}
    </div>
  )
}

function ScoreInput({ name, players, tone, value, onChange }) {
  return (
    <label className="flex-1 min-w-0 flex flex-col">
      <span className={`text-[15px] font-bold text-center truncate ${tone}`}>{name}</span>
      {players && <span className="text-[13px] text-dim text-center truncate mb-1.5">{players}</span>}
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
