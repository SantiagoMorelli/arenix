/**
 * FreePlayJoin — public read-only view of a Free Play session.
 *
 * Handles two URL shapes:
 *   /free-play/join/:code  — new invite_code-based URL
 *   /free-play/:id/join    — legacy UUID-based URL (backwards compat)
 *
 * Any visitor (authenticated or not) can view; no interactive controls.
 */
import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { getFreePlayByInviteCode, getFreePlay } from '../services/freePlayService'
import { calcOverallStandings, calcPlayerStandings } from '../lib/standings'
import { useAuth } from '../contexts/AuthContext'
import { AppBadge } from '../components/ui-new'
import ScreenSkeleton from '../components/ScreenSkeleton'
import { useIsDesktop } from '../hooks/useMediaQuery'

// Large screens. The header has its own px-4, so its inner block only needs the
// column width (DESK minus that padding). Rows that sit directly in the .screen
// flex column (notice, tab bar) take explicit widths so they line up with it.
const DESK_INNER = 'md:mx-auto md:max-w-[728px] lg:max-w-[1168px] lg:px-4'
const DESK_ROW   = 'md:mx-auto md:w-full md:max-w-[728px] lg:w-[calc(100%-4rem)] lg:max-w-[1136px]'

// ─── Icons ────────────────────────────────────────────────────────────────────
const Svg = ({ children, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
)
const BackIcon   = () => <Svg><polyline points="15 18 9 12 15 6" /></Svg>
const LockIcon   = () => <Svg size={14}><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></Svg>
const EyeIcon    = () => <Svg size={14}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></Svg>

// ─── Standings tables (reused from FreePlaySession, local copy) ───────────────
function TeamsRankingTable({ rows }) {
  return (
    <div className="bg-surface rounded-[18px] overflow-hidden">
      <div className="flex items-center px-3.5 py-2 border-b border-line bg-alt">
        <span className="w-[20px] text-[12px] font-bold text-dim">#</span>
        <span className="flex-1 text-[12px] font-bold text-dim">TEAM</span>
        <span className="w-6 text-center text-[12px] font-bold text-dim">W</span>
        <span className="w-6 text-center text-[12px] font-bold text-dim">L</span>
        <span className="w-7 text-center text-[12px] font-bold text-dim">PTS</span>
      </div>
      {rows.length === 0 ? (
        <div className="text-center text-[15px] text-dim py-4">No results yet</div>
      ) : rows.map((row, i) => (
        <div
          key={row.id}
          className={`flex items-center px-3.5 py-2.5 ${i < rows.length - 1 ? 'border-b border-line' : ''} ${i === 0 ? 'bg-free/15' : ''}`}
        >
          <span className={`w-[20px] text-[15px] font-bold ${i === 0 ? 'text-free' : 'text-dim'}`}>{i + 1}</span>
          <div className="flex-1 overflow-hidden pr-2">
            <div className="text-[15px] font-semibold text-text truncate">{row.name}</div>
            {row.playerNames && <div className="text-[12px] text-dim truncate">{row.playerNames}</div>}
          </div>
          <span className="w-6 text-center text-[15px] font-semibold text-success flex-shrink-0">{row.wins}</span>
          <span className="w-6 text-center text-[15px] font-semibold text-error flex-shrink-0">{row.losses}</span>
          <span className="w-7 text-center text-[15px] font-bold text-free flex-shrink-0">{row.pts}</span>
        </div>
      ))}
    </div>
  )
}

function PlayersRankingTable({ rows }) {
  return (
    <div className="bg-surface rounded-[18px] overflow-hidden">
      <div className="flex items-center px-3.5 py-2 border-b border-line bg-alt">
        <span className="w-[30px] text-[12px] font-bold text-dim text-center">#</span>
        <span className="flex-1 text-[12px] font-bold text-dim">PLAYER</span>
        <span className="w-10 text-center text-[12px] font-bold text-dim">W</span>
        <span className="w-10 text-center text-[12px] font-bold text-dim">L</span>
        <span className="w-12 text-center text-[12px] font-bold text-dim">PTS</span>
      </div>
      {rows.length === 0 ? (
        <div className="text-center text-[15px] text-dim py-4">No results yet</div>
      ) : rows.map((row, i) => (
        <div
          key={row.id}
          className={`flex items-center px-3.5 py-2.5 ${i < rows.length - 1 ? 'border-b border-line' : ''} ${i === 0 ? 'bg-free/15' : ''}`}
        >
          <span className={`w-[30px] text-[15px] font-bold text-center ${i === 0 ? 'text-free' : 'text-dim'}`}>{i + 1}</span>
          <div className="flex-1 overflow-hidden pr-2">
            <div className="text-[15px] font-semibold text-text truncate">{row.name}</div>
          </div>
          <span className="w-10 text-center text-[15px] font-semibold text-success flex-shrink-0">{row.wins}</span>
          <span className="w-10 text-center text-[15px] font-semibold text-error flex-shrink-0">{row.losses}</span>
          <span className="w-12 text-center text-[15px] font-bold text-free flex-shrink-0">{row.pts}</span>
        </div>
      ))}
    </div>
  )
}

// ─── Tab bar ──────────────────────────────────────────────────────────────────
const TABS = ['matches', 'players', 'teams']

function TabBar({ active, onChange }) {
  return (
    <div className="flex gap-1 px-4 mb-4 md:mx-auto md:w-full md:max-w-[760px] lg:hidden">
      {TABS.map(t => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`flex-1 py-2 rounded-xl text-[14px] font-bold capitalize transition-all border-0 cursor-pointer
            ${active === t ? 'bg-free text-white' : 'bg-surface text-dim hover:text-text'}`}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function FreePlayJoin() {
  // Route params — one of these will be defined depending on which URL pattern matched
  const { code, id } = useParams()
  const navigate     = useNavigate()
  const location     = useLocation()
  const { session: authSession } = useAuth()

  const [fpSession, setFpSession] = useState(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)
  const [activeTab, setActiveTab] = useState('matches')
  // Laptop: all three sections at once (matches | standings), no tab bar.
  const isDesktop = useIsDesktop()

  useEffect(() => {
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show the loading state before fetching the session
    setLoading(true)
    setError(null)

    const load = async () => {
      try {
        let data
        if (code) {
          data = await getFreePlayByInviteCode(code)
        } else if (id) {
          // Legacy /free-play/:id/join — fetch directly by id
          data = await getFreePlay(id)
        }
        if (!cancelled) setFpSession(data)
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Session not found')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [code, id])

  // ── Standings ──────────────────────────────────────────────────────────────
  const matches = useMemo(() => (fpSession?.games || [])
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
  [fpSession])

  const teamRanking   = useMemo(
    () => fpSession ? calcOverallStandings(fpSession.teams || [], matches, fpSession.players || []) : [],
    [fpSession, matches],
  )
  const playerRanking = useMemo(
    () => fpSession ? calcPlayerStandings(fpSession.teams || [], matches, fpSession.players || []) : [],
    [fpSession, matches],
  )

  // ── Is the viewer the admin? ───────────────────────────────────────────────
  const viewerId = authSession?.user?.id
  const isAdmin  = fpSession && viewerId && fpSession.created_by === viewerId

  // ── Loading / error ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <ScreenSkeleton variant="tournament" />
    )
  }

  if (error || !fpSession) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-3 px-6">
        <div className="text-[22px] font-bold text-center">Session not found</div>
        <div className="text-[15px] text-dim text-center">This invite link may have expired or the session doesn&apos;t exist.</div>
        {authSession && (
          <button onClick={() => navigate('/free-play')} className="text-[15px] text-free font-semibold bg-transparent border-0 cursor-pointer">
            ← Back to free play
          </button>
        )}
      </div>
    )
  }

  const isFinished   = fpSession.status === 'finished'
  const playedGames  = fpSession.games.filter(g => g.played)
  const teamName     = (tid) => fpSession.teams.find(t => t.id === tid)?.name || '?'

  return (
    <div className="screen bg-bg text-text">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="screen__top px-4 pt-1.5 pb-3">
        <div className={DESK_INNER}>
        {authSession ? (
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center bg-transparent border-0 rounded-full text-text cursor-pointer"
          >
            <BackIcon />
          </button>
        ) : (
          <div className="h-10" />
        )}

        <div className="flex items-end justify-between gap-3 mt-1">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-[14px] text-dim mb-0.5">
              <span className={`w-2 h-2 rounded-full ${isFinished ? 'bg-dim' : 'bg-free'}`} />
              Free play · {isFinished ? 'Finished' : 'Live'} · <EyeIcon /> View only
            </div>
            <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight truncate lg:text-[34px]">
              {fpSession.name || 'Free play'}
            </h1>
          </div>

          {/* Admin: link to full session */}
          {isAdmin && (
            <button
              onClick={() => navigate(`/free-play/${fpSession.id}`)}
              className="shrink-0 h-9 px-4 rounded-full bg-free text-white text-[14px] font-semibold border-0 cursor-pointer"
            >
              Manage
            </button>
          )}
        </div>
        </div>
      </div>

      {/* ── View-only notice bar ────────────────────────────────────────── */}
      <div className={`mx-4 mb-3 flex items-center gap-2 bg-alt rounded-[18px] px-3.5 py-2.5 ${DESK_ROW}`}>
        <span className="text-dim shrink-0"><LockIcon /></span>
        <span className="text-[14px] text-dim">
          You&apos;re viewing a shared session — read only.
          {!authSession && (
            <> <Link to={`/login?next=${encodeURIComponent(location.pathname)}`} className="text-free font-semibold">Log in</Link> to see your sessions.</>
          )}
        </span>
      </div>

      {/* ── Tab bar ─────────────────────────────────────────────────────── */}
      <TabBar active={activeTab} onChange={setActiveTab} />

      {/* ── Body ────────────────────────────────────────────────────────── */}
      <div className="screen__body pb-10 px-4">
        <div className={`${DESK_INNER} lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-6 xl:gap-x-8 lg:gap-y-8 lg:items-start lg:pt-1`}>

        {/* ── MATCHES tab ─────────────────────────────────────────────── */}
        {(isDesktop || activeTab === 'matches') && (
          <div className="flex flex-col gap-2 lg:col-start-1 lg:row-start-1 lg:row-span-2">
            <div className="text-[13px] font-bold text-dim mb-2">
              Past Matches ({playedGames.length})
            </div>
            {playedGames.length === 0 ? (
              <div className="text-[15px] text-dim">No matches played yet.</div>
            ) : (
              fpSession.games
                .filter(g => g.played)
                .map((g, i) => {
                  const t1 = teamName(g.team1Id)
                  const t2 = teamName(g.team2Id)
                  const useSets = (g.setsPerMatch || 1) > 1
                  const s1 = useSets ? (g.sets || []).filter(s => s.winner === 1).length : (g.score1 ?? 0)
                  const s2 = useSets ? (g.sets || []).filter(s => s.winner === 2).length : (g.score2 ?? 0)
                  return (
                    <div key={g.id} className="bg-surface rounded-xl px-3.5 py-3">
                      <div className="text-[12px] font-bold text-dim mb-1.5">
                        Match {i + 1}
                      </div>
                      <div className="flex items-center">
                        <div className="flex-1 min-w-0">
                          <div className={`text-[15px] truncate ${g.winnerId === g.team1Id ? 'font-bold text-free' : 'font-medium text-dim'}`}>
                            {t1}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 px-3 shrink-0">
                          <span className={`text-[16px] font-bold ${g.winnerId === g.team1Id ? 'text-free' : 'text-text'}`}>{s1}</span>
                          <span className="text-[12px] text-dim">–</span>
                          <span className={`text-[16px] font-bold ${g.winnerId === g.team2Id ? 'text-free' : 'text-text'}`}>{s2}</span>
                        </div>
                        <div className="flex-1 min-w-0 text-right">
                          <div className={`text-[15px] truncate ${g.winnerId === g.team2Id ? 'font-bold text-free' : 'font-medium text-dim'}`}>
                            {t2}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })
            )}

            {/* In-progress match notice */}
            {fpSession.games.some(g => !g.played) && (
              <div className="mt-2 flex items-center gap-2 bg-free/10 rounded-xl px-3.5 py-3">
                <span className="text-[18px]">🏐</span>
                <div>
                  <div className="text-[15px] font-bold text-free">Match in progress</div>
                  <div className="text-[13px] text-dim">A match is currently being played.</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── PLAYERS tab ─────────────────────────────────────────────── */}
        {(isDesktop || activeTab === 'players') && (
          <div className="flex flex-col gap-4 lg:col-start-2 lg:row-start-1">
            <div className="text-[13px] font-bold text-dim">
              Player Standings
            </div>
            {fpSession.players.length === 0 ? (
              <div className="text-[15px] text-dim">No players in this session.</div>
            ) : (
              <PlayersRankingTable rows={playerRanking} />
            )}

            <div className="text-[13px] font-bold text-dim mt-4">
              Roster ({fpSession.players.length})
            </div>
            {fpSession.players.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {fpSession.players.map(p => (
                  <div key={p.id} className="flex items-center gap-1.5 bg-surface rounded-full pl-3 pr-3 py-1.5 shrink-0">
                    <span className="text-[15px] font-semibold text-text leading-none">{p.name}</span>
                    {p.isGuest && <AppBadge text="Guest" variant="dim" />}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TEAMS tab ─────────────────────────────────────────────── */}
        {(isDesktop || activeTab === 'teams') && (
          <div className="flex flex-col gap-4 lg:col-start-2 lg:row-start-2">
            <div className="text-[13px] font-bold text-dim">
              Team Standings
            </div>
            {fpSession.teams.length === 0 ? (
              <div className="text-[15px] text-dim">No teams yet.</div>
            ) : (
              <TeamsRankingTable rows={teamRanking} />
            )}

            <div className="text-[13px] font-bold text-dim mt-4">
              Teams Roster ({fpSession.teams.length})
            </div>
            {fpSession.teams.length > 0 && (
              <div className="flex flex-col gap-2 md:grid md:grid-cols-2 lg:flex xl:grid">
                {fpSession.teams.map(t => {
                  const tPlayers = t.playerIds.map(pid => fpSession.players.find(p => p.id === pid)).filter(Boolean)
                  return (
                    <div key={t.id} className="bg-surface rounded-[18px] p-3">
                      <div className="text-[15px] font-bold text-text mb-1.5">{t.name}</div>
                      <div className="flex flex-wrap gap-1">
                        {tPlayers.length === 0 ? (
                          <span className="text-[13px] text-dim">No players</span>
                        ) : (
                          tPlayers.map(p => (
                            <span key={p.id} className="text-[12px] font-semibold bg-bg rounded-full px-2 py-0.5 text-dim">
                              {p.name}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        </div>
      </div>
    </div>
  )
}
