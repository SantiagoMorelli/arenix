/**
 * FreePlayJoin — public read-only view of a Free Play session.
 *
 * Handles two URL shapes:
 *   /free-play/join/:code  — new invite_code-based URL
 *   /free-play/:id/join    — legacy UUID-based URL (backwards compat)
 *
 * Any visitor (authenticated or not) can view; no interactive controls.
 * Marcador style: results as two-line scoreboards, standings with big
 * numbers, the viewer's own team and row highlighted.
 */
import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { getFreePlayByInviteCode, getFreePlay } from '../services/freePlayService'
import { calcOverallStandings, calcPlayerStandings } from '../lib/standings'
import { useAuth } from '../contexts/AuthContext'
import ScreenSkeleton from '../components/ScreenSkeleton'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import { MarcadorTitle } from '../components/Marcador'
import { TeamsRankingTable, PlayersRankingTable, FreePlayMatchList, SessionStatus } from '../components/freeplay/RankingTables'
import { useIsDesktop } from '../hooks/useMediaQuery'

// Large screens. The header has its own px-4, so its inner block only needs the
// column width (DESK minus that padding). Rows that sit directly in the .screen
// flex column (tab bar) take explicit widths so they line up with it.
const DESK_INNER = 'md:mx-auto md:max-w-[728px] lg:max-w-[1168px] lg:px-4'
const DESK_ROW   = 'md:mx-auto md:w-full md:max-w-[728px] lg:w-[calc(100%-4rem)] lg:max-w-[1136px]'

const TABS = [
  { id: 'matches', label: 'Matches' },
  { id: 'players', label: 'Players' },
  { id: 'teams',   label: 'Teams' },
]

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
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2 px-6 text-center">
        <div className="font-display text-[34px] leading-none">Session not found</div>
        <div className="text-[15px] text-dim max-w-[300px]">This invite link may have expired or the session doesn&apos;t exist.</div>
        {authSession && (
          <button type="button" onClick={() => navigate('/free-play')} className="mt-2 h-11 text-[15px] text-accent font-semibold bg-transparent border-0 cursor-pointer">
            Back to free play
          </button>
        )}
      </div>
    )
  }

  const isFinished = fpSession.status === 'finished'
  const liveNow    = fpSession.games.some(g => !g.played)

  // The viewer's own player and team, when their account is linked to one.
  const myPlayerId = viewerId ? fpSession.players.find(p => p.userId && p.userId === viewerId)?.id ?? null : null
  const myTeamId   = myPlayerId ? fpSession.teams.find(t => (t.playerIds || []).includes(myPlayerId))?.id ?? null : null
  const onTeam     = new Set(fpSession.teams.flatMap(t => t.playerIds || []))
  const noTeam     = fpSession.players.filter(p => !onTeam.has(p.id))
  const playedCount = matches.length

  return (
    <div className="screen bg-bg text-text">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="screen__top px-4 pt-1 pb-3">
        <div className={DESK_INNER}>
          <div className="flex items-center justify-between h-11">
            {authSession ? (
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Back"
                className="w-10 h-10 -ml-2 flex items-center justify-center bg-transparent border-0 text-text cursor-pointer"
              >
                <ChevronLeft size={26} strokeWidth={2} />
              </button>
            ) : <span />}

            {/* Admin: link to full session */}
            {isAdmin && (
              <button
                onClick={() => navigate(`/free-play/${fpSession.id}`)}
                type="button"
                className="shrink-0 h-11 px-5 rounded-full bg-accent text-on-accent text-[15px] font-semibold border-0 cursor-pointer active:opacity-80"
              >
                Manage
              </button>
            )}
          </div>

          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">Free play · View only</div>
          <div className="flex items-center justify-between gap-3">
            <h1 className="m-0 font-display font-normal text-[44px] leading-none text-text break-words min-w-0 lg:text-[52px]">
              {fpSession.name || 'Free play'}
            </h1>
            <SessionStatus finished={isFinished} className="shrink-0" />
          </div>
          {!authSession && (
            <p className="m-0 mt-2 text-[14px] text-dim">
              <Link to={`/login?next=${encodeURIComponent(location.pathname)}`} className="text-accent font-semibold">Log in</Link> to see your own sessions.
            </p>
          )}
        </div>
      </div>

      {/* ── Tab bar ─────────────────────────────────────────────────────── */}
      <SegmentedTabs
        items={TABS}
        active={activeTab}
        onChange={setActiveTab}
        className={`mx-4 mb-4 shrink-0 lg:hidden ${DESK_ROW}`}
      />

      {/* ── Body ────────────────────────────────────────────────────────── */}
      <div className="screen__body pb-10 px-4">
        <div className={`${DESK_INNER} lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-6 xl:gap-x-8 lg:gap-y-8 lg:items-start lg:pt-1`}>

        {/* ── MATCHES ─────────────────────────────────────────────────── */}
        {(isDesktop || activeTab === 'matches') && (
          <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2">
            {liveNow && (
              <div className="mb-6 bg-surface rounded-[18px] px-4 py-3.5 flex flex-col gap-0.5">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.08em] uppercase text-success">
                  <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                  Live
                </span>
                <span className="text-[16px] font-semibold text-text">A match is being played now</span>
              </div>
            )}
            <section className="mb-6">
              <MarcadorTitle aside={playedCount ? `${playedCount} played` : null}>Results</MarcadorTitle>
              <FreePlayMatchList session={fpSession} myTeamId={myTeamId} className="md:grid md:grid-cols-2 lg:flex" />
            </section>
          </div>
        )}

        {/* ── PLAYERS ─────────────────────────────────────────────────── */}
        {(isDesktop || activeTab === 'players') && (
          <div className="lg:col-start-2 lg:row-start-1">
            <section className="mb-6">
              <MarcadorTitle aside={`${fpSession.players.length} ${fpSession.players.length === 1 ? 'player' : 'players'}`}>Player standings</MarcadorTitle>
              {fpSession.players.length === 0 ? (
                <div className="bg-surface rounded-[18px] px-4 py-5 text-[15px] text-dim text-center">No players in this session</div>
              ) : (
                <PlayersRankingTable rows={playerRanking} myPlayerId={myPlayerId} />
              )}
              {noTeam.length > 0 && (
                <p className="m-0 mt-2 text-[14px] text-dim">
                  Not on a team yet: <span className="font-semibold text-text">{noTeam.map(p => p.name).join(', ')}</span>
                </p>
              )}
            </section>
          </div>
        )}

        {/* ── TEAMS ───────────────────────────────────────────────────── */}
        {(isDesktop || activeTab === 'teams') && (
          <div className="lg:col-start-2 lg:row-start-2">
            <section className="mb-6">
              <MarcadorTitle aside={`${fpSession.teams.length} ${fpSession.teams.length === 1 ? 'team' : 'teams'}`}>Team standings</MarcadorTitle>
              <TeamsRankingTable rows={teamRanking} session={fpSession} myTeamId={myTeamId} />
            </section>
          </div>
        )}

        </div>
      </div>
    </div>
  )
}
