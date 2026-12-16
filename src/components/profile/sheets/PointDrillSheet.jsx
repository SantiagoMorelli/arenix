import { useMemo, useState } from 'react'
import { AppSheet } from '../../ui-new'
import { MarcadorFigure, MarcadorPills, MarcadorLabel } from '../../Marcador'
import { getMatchDuration, getLongestRally, formatDuration } from '../../../lib/utils'
import { describeTeam } from '../../../lib/teamDisplay'

const POINT_LABEL = {
  ace: 'Ace', spike: 'Spike', block: 'Block', tip: 'Tip', error: 'Error',
}

const FILTERS = [
  { id: 'all',     label: 'All'        },
  { id: 'mine',    label: 'My points'  },
  { id: 'serves',  label: 'My serves'  },
  { id: 'errors',  label: 'My errors'  },
]

function nameFor(pid, leaguePlayers) {
  if (!pid) return ''
  const p = leaguePlayers?.find(pp => pp.id === pid)
  if (!p) return '?'
  return p.nickname || p.name?.split(' ')[0] || '?'
}

/**
 * One match point by point: score, duration and longest rally as three big
 * numbers (sets under them), filter pills, then one row per point, newest
 * first, grouped under a small "Set n" label — the running score, what
 * happened and who did it. Points you took part in are highlighted like
 * your own row elsewhere; only errors are coloured (red).
 */
export default function PointDrillSheet({
  open,
  onClose,
  annotated,
  rawTournament,
  leaguePlayers,
}) {
  const [filter, setFilter] = useState('all')

  const match = annotated?.match
  const playerId = annotated?.pid
  const log = useMemo(() => match?.log || [], [match])
  const duration = match ? formatDuration(getMatchDuration(log) || 0) : null
  const rally = match ? formatDuration(getLongestRally(log) || 0) : null

  const filtered = useMemo(() => {
    return log.filter(e => {
      if (!e.team) return false
      if (filter === 'mine')   return e.scoringPlayerId === playerId
      if (filter === 'serves') return e.serverPlayerId === playerId
      if (filter === 'errors') return e.errorPlayerId === playerId
      return true
    })
  }, [log, filter, playerId])

  const opp = annotated ? rawTournament?.teams?.find(t => t.id === annotated.opposingTeamId) : null
  const oppName = annotated?.opponentName
    || (opp ? describeTeam(opp, rawTournament?.players || leaguePlayers || []).text : null)
    || 'Opponent'
  const sets = (match?.sets || []).map(s => `${s.s1}-${s.s2}`).join(' / ')

  return (
    <AppSheet open={open} onClose={onClose} title={`vs ${oppName}`}>
      {match ? (
        <>
          {/* Match summary */}
          <div className="pb-4 mb-3 border-b border-line">
            <div className="flex gap-3">
              <MarcadorFigure value={`${match.score1}–${match.score2}`} label="Score" />
              <MarcadorFigure value={duration || '-'} label="Duration" />
              <MarcadorFigure value={rally || '-'} label="Longest rally" />
            </div>
            {sets && <div className="text-[14px] text-dim mt-2.5">Sets {sets}</div>}
          </div>

          <MarcadorPills items={FILTERS} active={filter} onChange={setFilter} className="mb-2" />

          {filtered.length === 0 ? (
            <div className="text-center text-[15px] text-dim py-6">No points match this filter.</div>
          ) : (
            <div>
              {[...filtered].reverse().map((e, i, arr) => {
                const playerActed = e.scoringPlayerId === playerId
                  || e.errorPlayerId === playerId
                  || e.serverPlayerId === playerId
                const teamLabel = e.team === annotated.playerTeamNum ? 'My team' : 'Opponent'
                const actorPid = e.pointType === 'error' ? e.errorPlayerId : e.scoringPlayerId
                const setNum = e.setNum || 1
                const newSet = i === 0 || (arr[i - 1].setNum || 1) !== setNum
                const lastOfSet = i === arr.length - 1 || (arr[i + 1].setNum || 1) !== setNum
                return (
                  <div key={i}>
                    {newSet && (
                      <MarcadorLabel className={`text-dim pb-1 ${i === 0 ? 'pt-1' : 'pt-4'}`}>Set {setNum}</MarcadorLabel>
                    )}
                    <div
                      className={`flex items-center gap-3 min-h-12 px-2 ${playerActed ? 'bg-alt rounded-[12px]' : ''} ${lastOfSet ? '' : 'border-b border-line'}`}
                    >
                      <span className="w-14 shrink-0 font-display text-[22px] leading-none text-text">
                        {e.t1}-{e.t2}
                      </span>
                      <span className="flex-1 min-w-0 py-2">
                        <span className="block text-[15px] truncate">
                          <span className={`font-semibold ${e.pointType === 'error' ? 'text-error' : 'text-text'}`}>
                            {POINT_LABEL[e.pointType] || e.pointType}
                          </span>
                          <span className={playerActed ? 'font-bold text-accent' : 'font-medium text-dim'}>
                            {' · '}{nameFor(actorPid, leaguePlayers) || teamLabel}
                          </span>
                        </span>
                        {e.serverPlayerId && (
                          <span className="block text-[13px] text-dim truncate">
                            Serve: {nameFor(e.serverPlayerId, leaguePlayers)}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <div className="text-center text-[15px] text-dim py-8">No match selected.</div>
      )}
    </AppSheet>
  )
}
