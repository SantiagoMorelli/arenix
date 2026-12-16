import { useNavigate } from 'react-router-dom'
import { Trophy, Plus, ChevronRight, Crown } from 'lucide-react'
import SectionTitle from '../tournament/SectionTitle'
import { getTournamentPodium } from '../../lib/leagueInsights'

function formatDate(val) {
  if (!val) return ''
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-')
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }
  const d = new Date(val)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function isLive(t) {
  return t.status !== 'completed' && ['group', 'knockout', 'freeplay'].includes(t.phase)
}

function getTournamentPlayerCount(t) {
  return new Set((t.teams || []).flatMap(team => team.players || [])).size
}

function tournamentMeta(t) {
  const modeLabel  = t.teamSize ? `${t.teamSize} vs ${t.teamSize}` : 'Custom'
  const teamsCount = (t.teams || []).length
  return `${modeLabel} • ${teamsCount} teams • ${getTournamentPlayerCount(t)} players`
}

/**
 * Tournaments tab — status-grouped sections: live tournaments first in green,
 * then upcoming (setup phase), then completed with a champion strip.
 * `hideLive` leaves out the live section when the screen already shows it.
 */
export default function TournamentsTab({ league, isAdmin, isGuest, hideLive = false }) {
  const navigate    = useNavigate()
  const tournaments = [...(league.tournaments || [])].reverse()
  const canCreate   = isAdmin && !isGuest

  const live      = tournaments.filter(isLive)
  const upcoming  = tournaments.filter(t => t.status !== 'completed' && !isLive(t))
  const completed = tournaments.filter(t => t.status === 'completed')

  const goTo = (t) => navigate(`/league/${league.id}/tournament/${t.id}`)

  return (
    <>
      {canCreate && (
        <button
          onClick={() => navigate(`/league/${league.id}/tournament/new`)}
          className="w-full h-11 mb-5 rounded-full bg-accent text-white text-[15px] font-semibold border-0 cursor-pointer flex items-center justify-center gap-1.5 active:opacity-80 transition-opacity"
        >
          <Plus size={18} /> New tournament
        </button>
      )}

      {tournaments.length === 0 && (
        <div className="text-[15px] text-dim text-center py-8">
          No tournaments yet{canCreate && ' — '}
          {canCreate && (
            <button
              onClick={() => navigate(`/league/${league.id}/tournament/new`)}
              className="text-accent font-semibold bg-transparent border-0 cursor-pointer p-0"
            >
              create one
            </button>
          )}
        </div>
      )}

      {/* ════ Live now ════ */}
      {!hideLive && live.length > 0 && (
        <>
          <SectionTitle>Live now</SectionTitle>
          <div className="flex flex-col gap-2.5 mb-6">
            {live.map(t => (
              <div
                key={t.id}
                onClick={() => goTo(t)}
                className="bg-success/10 rounded-[18px] px-4 py-3 flex items-center gap-3 cursor-pointer active:opacity-80 transition-opacity"
              >
                <div className="w-10 h-10 rounded-full bg-success/15 flex items-center justify-center flex-shrink-0 text-success">
                  <Trophy size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[16px] font-semibold text-text leading-tight line-clamp-2 break-words">{t.name}</div>
                  <div className="text-[13px] text-dim">{tournamentMeta(t)}</div>
                </div>
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success bg-success/15 px-2.5 py-1 rounded-full flex-shrink-0">
                  <span className="dot-pulse w-[6px] h-[6px] rounded-full bg-success" />
                  Live
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ════ Upcoming ════ */}
      {upcoming.length > 0 && (
        <>
          <SectionTitle>Upcoming</SectionTitle>
          <div className="flex flex-col gap-2.5 mb-6">
            {upcoming.map(t => (
              <div
                key={t.id}
                onClick={() => goTo(t)}
                className="bg-surface rounded-[18px] px-4 py-3 flex items-center gap-3 cursor-pointer hover:bg-alt active:opacity-80 transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0 text-accent">
                  <Trophy size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[16px] font-semibold text-text leading-tight line-clamp-2 break-words">{t.name}</div>
                  <div className="text-[13px] text-dim">{tournamentMeta(t)}</div>
                </div>
                <span className="text-[12px] font-semibold text-accent bg-accent/10 px-2.5 py-1 rounded-full flex-shrink-0">
                  Setup
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ════ Completed ════ */}
      {completed.length > 0 && (
        <>
          <SectionTitle>Completed</SectionTitle>
          <div className="flex flex-col gap-2.5 mb-6">
            {completed.map(t => {
              const podium    = getTournamentPodium(t, league?.players || [])
              const dateLabel = formatDate(t.date)
              return (
                <div
                  key={t.id}
                  onClick={() => goTo(t)}
                  className="bg-surface rounded-[18px] px-4 py-3 flex flex-col gap-2.5 cursor-pointer hover:bg-alt active:opacity-80 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-alt flex items-center justify-center flex-shrink-0 text-dim">
                      <Trophy size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[16px] font-semibold text-text leading-tight line-clamp-2 break-words">{t.name}</div>
                      <div className="text-[13px] text-dim">{tournamentMeta(t)}</div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {dateLabel && <span className="text-[13px] text-dim">{dateLabel}</span>}
                      <ChevronRight size={16} className="text-dim" />
                    </div>
                  </div>
                  {podium?.first && (
                    <div className="pt-2.5 border-t border-line flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-accent/15 text-accent flex items-center justify-center flex-shrink-0">
                        <Crown size={14} />
                      </span>
                      <span className="text-[13px] font-medium text-dim flex-shrink-0">
                        Champion
                      </span>
                      <span className="min-w-0 text-[15px] font-semibold text-text leading-snug line-clamp-2 break-words">
                        {podium.first}
                      </span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
