import { ChevronDown } from 'lucide-react'
import { MarcadorTitle, MarcadorLabel, MarcadorEmpty } from '../Marcador'
import { BigButton } from '../mixto/MixtoParts'
import { FreePlayMatchList } from './RankingTables'
import { describeTeam } from '../../lib/teamDisplay'

const SETS_OPTIONS = [
  { id: 1, label: '1 set' },
  { id: 3, label: 'Best of 3' },
]

/** A team picker: kicker label and a 48px select on the card. */
function TeamSelect({ label, value, onChange, teams, otherId, nameOf }) {
  return (
    <label className="flex flex-col gap-1.5">
      <MarcadorLabel className="text-dim">{label}</MarcadorLabel>
      <span className="relative">
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full h-12 bg-alt rounded-[14px] pl-4 pr-10 text-[16px] font-semibold text-text border border-transparent outline-none focus:border-accent appearance-none cursor-pointer"
        >
          <option value="">Pick a team</option>
          {teams.map(t => (
            <option key={t.id} value={t.id} disabled={t.id === otherId}>{nameOf(t)}</option>
          ))}
        </select>
        <ChevronDown size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-dim pointer-events-none" />
      </span>
    </label>
  )
}

/**
 * Matches tab: what's on now comes first — the match in progress ("Live",
 * both teams, "Resume" straight back in; never the live score), or the
 * new-match card (two teams, length, Start; with fewer than two teams, a
 * "New team" button right there) — then the results as two-line
 * scoreboards, newest first. Tap a result for its stats.
 */
export default function MatchesTab({
  session, isFinished, isAdmin, pendingGame,
  team1Id, setTeam1Id, team2Id, setTeam2Id,
  setsPerMatch, setSetsPerMatch,
  startingMatch, startError, onStartMatch, onResumeMatch,
  onMatchClick, myTeamId, onMakeTeams,
}) {
  const asTeam = t => ({ ...t, players: t.playerIds || [] })
  const info = tid => describeTeam(asTeam(session.teams.find(t => t.id === tid) || { id: tid, name: '?' }), session.players)
  const nameOf = t => describeTeam(asTeam(t), session.players).text
  const playedCount = session.games.filter(g => g.played).length
  const canRun = isAdmin && !isFinished

  return (
    <div className="px-4 lg:px-0 lg:col-start-1 lg:row-start-1 lg:row-span-2">
      {/* ── On now ── */}
      {pendingGame && (
        <section className="mb-6">
          <div className="bg-surface rounded-[18px] px-4 pt-3.5 pb-4 flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.08em] uppercase text-success">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              Live
            </span>
            <span className="text-[16px] font-semibold text-text truncate">{info(pendingGame.team1Id).title}</span>
            <span className="text-[16px] font-semibold text-text truncate">{info(pendingGame.team2Id).title}</span>
            {canRun && (
              <BigButton className="mt-3" onClick={() => onResumeMatch(pendingGame)}>Resume match</BigButton>
            )}
          </div>
        </section>
      )}

      {canRun && !pendingGame && (
        <section className="mb-6">
          <MarcadorTitle>New match</MarcadorTitle>
          {session.teams.length < 2 ? (
            <MarcadorEmpty
              title="Two teams needed"
              text={session.teams.length === 1 ? 'One more team and you can start.' : 'Make two teams to start a match.'}
              action={onMakeTeams && (
                <button
                  type="button"
                  onClick={onMakeTeams}
                  className="h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
                >
                  New team
                </button>
              )}
            />
          ) : (
            <div className="bg-surface rounded-[18px] p-4 flex flex-col gap-4">
              <TeamSelect label="Team A" value={team1Id} onChange={setTeam1Id} teams={session.teams} otherId={team2Id} nameOf={nameOf} />
              <TeamSelect label="Team B" value={team2Id} onChange={setTeam2Id} teams={session.teams} otherId={team1Id} nameOf={nameOf} />
              <div className="flex flex-col gap-1.5">
                <MarcadorLabel className="text-dim">Length</MarcadorLabel>
                <div className="flex gap-2">
                  {SETS_OPTIONS.map(o => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setSetsPerMatch(o.id)}
                      aria-pressed={setsPerMatch === o.id}
                      className={`h-11 px-5 rounded-full border-0 text-[15px] font-semibold cursor-pointer transition-colors ${
                        setsPerMatch === o.id ? 'bg-accent text-on-accent' : 'bg-alt text-dim'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              <BigButton
                onClick={onStartMatch}
                disabled={!team1Id || !team2Id || team1Id === team2Id || startingMatch}
              >
                {startingMatch ? 'Starting…' : 'Start match'}
              </BigButton>
              {(!team1Id || !team2Id) && !startingMatch && (
                <span className="-mt-2 text-[13px] text-dim text-center">Pick both teams to start</span>
              )}
              {startError && (
                <div className="text-[14px] text-error break-words">
                  <MarcadorLabel className="text-error">Couldn&apos;t start</MarcadorLabel>
                  {startError}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── Results ── */}
      <section className="mb-6">
        <MarcadorTitle aside={playedCount ? `${playedCount} played` : null}>Results</MarcadorTitle>
        <FreePlayMatchList
          session={session}
          myTeamId={myTeamId}
          onMatchClick={onMatchClick}
          className="md:grid md:grid-cols-2 lg:flex"
        />
      </section>
    </div>
  )
}
