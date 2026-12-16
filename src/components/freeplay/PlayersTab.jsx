import { useMemo } from 'react'
import { MarcadorTitle } from '../Marcador'
import { BigButton } from '../mixto/MixtoParts'
import PlayerChip from './PlayerChip'
import { PlayersRankingTable } from './RankingTables'
import { calcPlayerStandings } from '../../lib/standings'

/**
 * Players tab: the player standings first (wins and losses in big numbers,
 * the viewer's row highlighted). The admin of an active session gets the
 * roster to manage under it, with "Add player" and the invite link; everyone
 * else only sees who isn't on a team yet, since the rest are in the table.
 * Before the first match the admin's table would be all zeros naming the
 * same people as the roster, so only the roster shows.
 */
export default function PlayersTab({ session, isFinished, isAdmin, onOpenAdd, onRemovePlayer, onCopyLink, copied, removingId, myPlayerId }) {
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

  const playerRows = useMemo(
    () => calcPlayerStandings(session.teams || [], matches, session.players || []),
    [session.teams, matches, session.players]
  )

  const onTeam = new Set((session.teams || []).flatMap(t => t.playerIds || []))
  const noTeam = session.players.filter(p => !onTeam.has(p.id))
  const manage = isAdmin && !isFinished
  const played = matches.length
  const showStandings = !(manage && played === 0)

  const copyLink = (
    <button
      type="button"
      onClick={onCopyLink}
      className="h-11 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer active:opacity-70"
    >
      {copied ? 'Link copied' : 'Copy invite link'}
    </button>
  )

  return (
    <div className="px-4 lg:px-0 lg:col-start-2 lg:row-start-1">
      {showStandings && (
        <section className="mb-6">
          <MarcadorTitle aside={played ? `After ${played} ${played === 1 ? 'match' : 'matches'}` : 'No matches yet'}>
            Player standings
          </MarcadorTitle>
          <PlayersRankingTable rows={playerRows} myPlayerId={myPlayerId} />
        </section>
      )}

      {manage ? (
        <section className="mb-6">
          <MarcadorTitle aside={session.players.length ? `${session.players.length} in` : null}>Players</MarcadorTitle>
          {session.players.length > 0 && (
            <div className="bg-surface rounded-[18px] px-4 mb-3">
              {session.players.map((p, i) => (
                <PlayerChip
                  key={p.id}
                  player={p}
                  note={onTeam.has(p.id) ? null : 'Not on a team yet'}
                  readonly={removingId === p.id}
                  onRemove={onRemovePlayer}
                  confirmRemove
                  last={i === session.players.length - 1}
                />
              ))}
            </div>
          )}
          {session.players.length === 0 && (
            <p className="m-0 mb-3 text-[15px] text-dim">Nobody yet. Add players, or share the invite link so they can follow the scores.</p>
          )}
          <BigButton onClick={onOpenAdd}>Add player</BigButton>
          <div className="mt-1 flex justify-center">{copyLink}</div>
        </section>
      ) : (
        <>
          {noTeam.length > 0 && (
            <section className="mb-6">
              <MarcadorTitle aside={noTeam.length}>Not on a team</MarcadorTitle>
              <div className="bg-surface rounded-[18px] px-4">
                {noTeam.map((p, i) => (
                  <PlayerChip key={p.id} player={p} readonly last={i === noTeam.length - 1} />
                ))}
              </div>
            </section>
          )}
          {!isFinished && copyLink}
        </>
      )}
    </div>
  )
}
