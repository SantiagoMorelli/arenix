import { useMemo, useState } from 'react'
import { MarcadorTitle } from '../Marcador'
import { BigButton } from '../mixto/MixtoParts'
import TeamCard from './TeamCard'
import { TeamsRankingTable } from './RankingTables'
import { calcOverallStandings } from '../../lib/standings'

// Tie-break as before: the old default.
const TB_OPTIONS = { tieBreakerMode: 'id', seedMap: {}, drawMap: {} }

/**
 * Teams tab: the team standings first (W / L in big numbers, the full table
 * with points one tap away), then, for the admin of an active session, the
 * teams to edit and "New team". The table already names every team's
 * players, so nobody else gets a second list.
 */
export default function TeamsTab({ session, isFinished, isAdmin, onNewTeam, onEditTeam, onDeleteTeam, myTeamId }) {
  const [full, setFull] = useState(false)
  const matches = useMemo(() => (session.games || [])
    .filter(g => g.played)
    .map(g => ({
      team1:  g.team1Id,
      team2:  g.team2Id,
      score1: g.setsPerMatch > 1
        ? (g.sets || []).filter(s => s.winner === 1).length
        : (g.score1 ?? 0),
      score2: g.setsPerMatch > 1
        ? (g.sets || []).filter(s => s.winner === 2).length
        : (g.score2 ?? 0),
      played: true,
    })),
  [session.games])

  const teamRows = useMemo(
    () => calcOverallStandings(session.teams || [], matches, session.players || [], TB_OPTIONS),
    [session.teams, matches, session.players]
  )

  const manage = isAdmin && !isFinished
  // Before the first match the admin's table is all zeros repeating the team
  // list under it, so only the list shows.
  const showStandings = !(manage && matches.length === 0)

  return (
    <div className="px-4 lg:px-0 lg:col-start-2 lg:row-start-2">
      {showStandings && (
        <section className="mb-6">
          <MarcadorTitle
            aside={teamRows.length > 0 && (
              <button
                type="button"
                onClick={() => setFull(v => !v)}
                aria-pressed={full}
                className="min-h-11 -my-3 -mr-2 px-2 bg-transparent border-0 text-[14px] font-semibold text-accent cursor-pointer"
              >
                {full ? 'Short table' : 'Full table'}
              </button>
            )}
          >
            Team standings
          </MarcadorTitle>
          <TeamsRankingTable rows={teamRows} session={session} myTeamId={myTeamId} full={full} />
        </section>
      )}

      {manage && (
        <section className="mb-6">
          <MarcadorTitle aside={session.teams.length || null}>Teams</MarcadorTitle>
          {session.teams.length > 0 && (
            <div className="bg-surface rounded-[18px] px-4 mb-3">
              {session.teams.map((team, i) => (
                <TeamCard
                  key={team.id}
                  team={team}
                  players={session.players}
                  onEdit={() => onEditTeam(team)}
                  onDelete={() => onDeleteTeam(team.id)}
                  last={i === session.teams.length - 1}
                />
              ))}
            </div>
          )}
          {session.teams.length === 0 && (
            <p className="m-0 mb-3 text-[15px] text-dim">No teams yet. Make two to start playing.</p>
          )}
          <BigButton onClick={onNewTeam}>New team</BigButton>
        </section>
      )}
    </div>
  )
}
