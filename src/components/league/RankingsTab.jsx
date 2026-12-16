import { useMemo, useState } from 'react'
import {
  Flame, TrendingUp, Percent, Sigma, Trophy, Zap,
  ArrowUp, ArrowDown, ChevronRight, ChevronDown, ChevronUp,
} from 'lucide-react'
import SectionTitle from '../tournament/SectionTitle'
import { computeLeagueInsights, computeRankMovement } from '../../lib/leagueInsights'
import PlayerAvatar from '../PlayerAvatar'
import EloSparkline from './EloSparkline'
import PlayerStatsSheet from './PlayerStatsSheet'
import LeagueLeaders from './LeagueLeaders'
import LeagueRecords from './LeagueRecords'
import NextTournamentCard from './NextTournamentCard'
import HallOfFame from './HallOfFame'
import Rivalries from './Rivalries'
import RankMove from './RankMove'

// Podium medal disc tints by rank (1-indexed)
const MEDAL_BG = { 1: 'bg-accent', 2: 'bg-dim', 3: 'bg-[#b87333]' }

const HIGHLIGHT_ICONS = {
  hotHand:      Zap,
  onFire:       Flame,
  bestWinPct:   Percent,
  mostImproved: TrendingUp,
  pointDiff:    Sigma,
  mostTitles:   Trophy,
}

/**
 * Title trophies won by a player: one trophy per title up to 3, then a single
 * trophy with a ×N count so long win records stay compact on a 320px screen.
 */
function TitleTrophies({ count }) {
  if (!count) return null
  return (
    <span className="flex items-center gap-0.5 text-accent flex-shrink-0" title={`${count} title${count === 1 ? '' : 's'}`}>
      {count <= 3 ? (
        Array.from({ length: count }, (_, i) => <Trophy key={i} size={13} />)
      ) : (
        <>
          <Trophy size={13} />
          <span className="text-[12px] font-bold leading-none">×{count}</span>
        </>
      )}
    </span>
  )
}

/**
 * League ranking and stats. `view="ranking"` shows your position, the podium
 * and the leaderboard; `view="stats"` shows highlights, league leaders and
 * records. Tapping a player opens their stats sheet in both.
 */
export default function RankingsTab({ league, isGuest, currentUserId, view = 'ranking' }) {
  const [sheetPlayer, setSheetPlayer] = useState(null)
  const [showAllPlayers, setShowAllPlayers] = useState(false)

  const insights = useMemo(() => computeLeagueInsights(league), [league])

  const rankedPlayers = useMemo(() => {
    return [...(league.players || [])]
      .map(p => {
        const s = insights.streaks.get(p.id)
        return { ...p, wins: s?.wins ?? 0, losses: s?.losses ?? 0 }
      })
      .sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000))
  }, [league, insights])

  const myPlayer = rankedPlayers.find(p => p.userId && p.userId === currentUserId)
  const myRank   = myPlayer ? rankedPlayers.indexOf(myPlayer) + 1 : null
  const myCurve  = myPlayer ? (insights.timelines.byPlayer.get(myPlayer.id) || []).map(pt => pt.elo) : []
  const myMove   = myPlayer ? computeRankMovement(insights.timelines, myPlayer.id) : null
  const myStreak = myPlayer ? insights.streaks.get(myPlayer.id) : null

  const { champions, highlights } = insights

  // playerId → places moved since the last tournament, for the leaderboard arrows
  const moveOf = (pid) => computeRankMovement(insights.timelines, pid)
  const openPlayer = (pid) => {
    const p = rankedPlayers.find(pl => pl.id === pid)
    if (p) setSheetPlayer(p)
  }

  // playerId → tournaments won, for the trophy badges on the leaderboard
  const titlesByPlayer = useMemo(
    () => new Map((champions.titles || []).map(t => [t.playerId, t.titles])),
    [champions]
  )


  return (
    <>
      {/* ════ Next tournament ════ */}
      {view === 'ranking' && <NextTournamentCard league={league} />}

      {/* ════ Your position hero ════ */}
      {view === 'ranking' && myRank && (
        <div className="bg-surface rounded-[18px] mb-6 p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex-1">
              <div className="text-[13px] font-medium text-dim mb-1">Your position</div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-[44px] leading-none text-accent">#{myRank}</span>
                <span className="text-[15px] text-dim">of {rankedPlayers.length} · {myPlayer.elo ?? 1000} ELO</span>
              </div>
              {myMove && myMove.delta !== 0 ? (
                <div className={`flex items-center gap-1 mt-1.5 text-[13px] font-semibold ${myMove.delta > 0 ? 'text-success' : 'text-error'}`}>
                  {myMove.delta > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                  {myMove.delta > 0 ? 'Up' : 'Down'} {Math.abs(myMove.delta)} since last tournament
                </div>
              ) : myStreak?.last5?.length > 0 && (
                <div className="flex items-center gap-1 mt-2">
                  {myStreak.last5.map((r, i) => (
                    <span
                      key={i}
                      className={`w-2.5 h-2.5 rounded-full ${r === 'W' ? 'bg-success' : 'bg-error/60'}`}
                    />
                  ))}
                  <span className="text-[13px] text-dim ml-1">last {myStreak.last5.length}</span>
                </div>
              )}
            </div>
            {myCurve.length >= 2 && (
              <div className="w-20 h-[60px] flex-shrink-0">
                <EloSparkline points={myCurve} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════ Stat highlights strip ════ */}
      {view === 'stats' && highlights.length > 0 && (
        <>
          <SectionTitle>Highlights</SectionTitle>
          <div className="flex gap-2.5 overflow-x-auto -mx-4 px-4 pb-1 mb-6 [scrollbar-width:none] lg:mx-0 lg:px-0 lg:flex-wrap lg:overflow-visible">
            {highlights.map(tile => {
              const Icon = HIGHLIGHT_ICONS[tile.id] || Trophy
              return (
                <button
                  key={tile.id}
                  onClick={() => {
                    const p = rankedPlayers.find(pl => pl.id === tile.playerId)
                    if (p) setSheetPlayer(p)
                  }}
                  className="min-w-[140px] lg:min-w-[170px] lg:flex-1 bg-surface border-0 rounded-[18px] p-4 flex flex-col items-start gap-1 cursor-pointer hover:bg-alt active:opacity-80 transition-colors text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <Icon size={16} className="text-accent" />
                    <span className="text-[13px] font-medium text-dim">{tile.label}</span>
                  </div>
                  <div className="font-display text-[28px] leading-none text-accent mt-0.5">{tile.primary}</div>
                  <div className="text-[13px] text-dim leading-tight">
                    <span className="text-text font-medium">{tile.playerName}</span>
                    <span> · {tile.secondary}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </>
      )}

      {/* ════ Leaderboard ════ */}
      {view === 'ranking' && <>
      <SectionTitle aside="By ELO">Top players</SectionTitle>

      {rankedPlayers.length > 0 ? (
        <>
          {/* Top-3 podium (2nd – 1st – 3rd) */}
          <div className="flex items-end gap-2.5 mb-2.5">
            {[2, 1, 3].map(rank => {
              const player = rankedPlayers[rank - 1]
              if (!player) return <div key={rank} className="flex-1" />
              const isMe    = player.userId && player.userId === currentUserId
              const label   = player.displayName || player.name
              const streak  = insights.streaks.get(player.id)
              const first   = rank === 1
              const heights = { 1: 'h-14', 2: 'h-9', 3: 'h-7' }

              return (
                <button
                  key={player.id}
                  onClick={() => setSheetPlayer(player)}
                  className="flex-1 min-w-0 flex flex-col items-center bg-transparent border-0 p-0 cursor-pointer active:opacity-80 transition-opacity"
                >
                  <PlayerAvatar
                    player={player}
                    label={label}
                    className={`${first ? 'w-14 h-14 text-[20px]' : 'w-11 h-11 text-[16px]'} rounded-[12px] mb-1.5 ${isMe ? 'ring-2 ring-accent' : ''}`}
                  />
                  <div className="flex items-center gap-1 max-w-full px-1">
                    <span className={`text-[14px] truncate ${isMe ? 'font-bold text-accent' : 'font-semibold text-text'}`}>
                      {label}
                    </span>
                    {streak?.current >= 3 && <Flame size={11} className="text-accent flex-shrink-0" />}
                    <RankMove move={moveOf(player.id)} />
                  </div>
                  <span className={`font-display leading-none text-accent ${first ? 'text-[26px]' : 'text-[21px]'} mt-0.5`}>
                    {player.elo ?? 1000}
                  </span>
                  <span className="text-[13px] text-dim mb-1.5">{player.wins}W - {player.losses}L</span>
                  <div
                    className={`w-full ${heights[rank]} rounded-t-[14px] bg-surface flex items-start justify-center`}
                  >
                    <span className={`w-5 h-5 rounded-full ${MEDAL_BG[rank]} text-white text-[12px] font-bold flex items-center justify-center mt-1.5`}>
                      {rank}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Rank 4+ list (top 10 by default, expandable) */}
          {rankedPlayers.length > 3 && (
            <div className="bg-surface rounded-[18px] overflow-hidden mb-6">
              {rankedPlayers.slice(3, showAllPlayers ? undefined : 10).map((player, i, arr) => {
                const isMe   = player.userId && player.userId === currentUserId
                const label  = player.displayName || player.name
                const streak = insights.streaks.get(player.id)

                return (
                  <button
                    key={player.id}
                    onClick={() => setSheetPlayer(player)}
                    className={`w-full flex items-center px-4 py-3 cursor-pointer bg-transparent border-0 text-left active:opacity-80 transition-opacity ${i < arr.length - 1 ? 'border-b border-line' : ''} ${isMe ? 'bg-accent/10' : ''}`}
                  >
                    <span className="w-7 flex flex-col items-start flex-shrink-0">
                      <span className="font-display text-[20px] leading-none text-dim">{i + 4}</span>
                      <RankMove move={moveOf(player.id)} className="mt-0.5" />
                    </span>
                    <PlayerAvatar player={player} label={label} className="w-9 h-9 rounded-full text-[14px]" />
                    <div className="flex-1 min-w-0 ml-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[15px] truncate ${isMe ? 'font-bold text-text' : 'font-semibold text-text'}`}>
                          {label}
                        </span>
                        {isMe && <span className="text-[12px] font-bold text-accent flex-shrink-0">You</span>}
                        <TitleTrophies count={titlesByPlayer.get(player.id)} />
                        {streak?.current >= 3 && (
                          <span className="flex items-center gap-0.5 text-[12px] font-bold text-accent flex-shrink-0">
                            <Flame size={13} />{streak.current}
                          </span>
                        )}
                      </div>
                      <div className="text-[13px] text-dim mt-0.5">{player.wins}W - {player.losses}L</div>
                    </div>
                    <span className="font-display text-[22px] text-accent leading-none ml-2">{player.elo ?? 1000}</span>
                    <ChevronRight size={15} className="text-dim ml-1.5 flex-shrink-0" />
                  </button>
                )
              })}
              {rankedPlayers.length > 10 && (
                <button
                  onClick={() => setShowAllPlayers(v => !v)}
                  className="w-full flex items-center justify-center gap-1 py-3 border-0 border-t border-line bg-transparent text-accent text-[14px] font-semibold cursor-pointer active:opacity-80 transition-opacity"
                >
                  {showAllPlayers ? (
                    <>Show top 10 <ChevronUp size={14} /></>
                  ) : (
                    <>Show all {rankedPlayers.length} players <ChevronDown size={14} /></>
                  )}
                </button>
              )}
            </div>
          )}
          {rankedPlayers.length <= 3 && <div className="mb-6" />}
        </>
      ) : (
        <div className="text-[15px] text-dim text-center py-8 mb-4">No players yet</div>
      )}

      {/* ════ Champions ════ */}
      <HallOfFame
        league={league}
        champions={champions}
        upsets={insights.upsets}
        onSelectPlayer={openPlayer}
      />

      {/* ════ Rivalries ════ */}
      <Rivalries rivalries={insights.rivalries} myPlayerId={myPlayer?.id} onSelectPlayer={openPlayer} />
      </>}

      {view === 'stats' && <>
      {highlights.length === 0 && !insights.records && (
        <div className="text-[15px] text-dim text-center py-8">Stats show up once matches are played</div>
      )}
      {/* ════ League Leaders ════ */}
      <LeagueLeaders
        leaderStats={insights.leaderStats}
        leaguePlayers={league.players || []}
      />

      {/* ════ League Records ════ */}
      <LeagueRecords
        records={insights.records}
        league={league}
        onSelectPlayer={pid => {
          const p = rankedPlayers.find(pl => pl.id === pid)
          if (p) setSheetPlayer(p)
        }}
      />

      </>}

      <PlayerStatsSheet
        open={!!sheetPlayer}
        onClose={() => setSheetPlayer(null)}
        player={sheetPlayer}
        league={league}
        insights={insights}
        isGuest={isGuest}
      />
    </>
  )
}
