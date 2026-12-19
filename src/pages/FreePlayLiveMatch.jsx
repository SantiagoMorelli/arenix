import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useFreePlay } from '../hooks/useFreePlay'
import { useLiveGame, FP_SAVE_KEY } from '../hooks/useLiveGame'
import LiveScoreboard from '../components/LiveScoreboard'
import SplashScreen from '../components/SplashScreen'
import { saveFreePlayGame, saveFreePlayTeamServeOrder } from '../services/freePlayService'
import { useToast } from '../contexts/ToastContext'
import {
  SetupShell, TeamsLine, SetupSection, ServeOrderCard, ChoicePair, ServeIcon,
  RotateRow, StartButton, ResumePrompt, GuardScreen,
} from '../components/live/LiveSetupParts'

const t = (key) => {
  const dict = {
    ptAce: 'Ace', ptAceDesc: 'Direct point from serve',
    ptSpike: 'Spike', ptSpikeDesc: 'Point from attack',
    ptBlock: 'Block', ptBlockDesc: 'Point from block',
    ptTip: 'Tip/Drop', ptTipDesc: 'Point from soft play',
    ptError: 'Error', ptErrorDesc: 'Opponent error',
  }
  return dict[key] || key
}


// ─── Setup screen ─────────────────────────────────────────────────────────────
function MatchSetup({ live, teams, team1Id, team2Id, onBack }) {
  const tName = (tid) => teams.find(t => t.id === tid)?.name || '?'
  const t1Name = tName(team1Id)
  const t2Name = tName(team2Id)

  const handleMoveUp1 = (idx) => live.setT1ServeOrder(o => {
    const n = [...o]; [n[idx - 1], n[idx]] = [n[idx], n[idx - 1]]; return n
  })
  const handleMoveUp2 = (idx) => live.setT2ServeOrder(o => {
    const n = [...o]; [n[idx - 1], n[idx]] = [n[idx], n[idx - 1]]; return n
  })
  const handleSwap1 = () => live.setT1ServeOrder(o => [...o.slice(1), o[0]])
  const handleSwap2 = () => live.setT2ServeOrder(o => [...o.slice(1), o[0]])

  const handleSetSide = (sideStr) => {
    // The serving team's side is what the user picks.
    // t1InitialSide always tracks Team 1's side for the scoring engine.
    if (live.firstServingTeam === 2) {
      // Serving team is Team 2 — sideStr is Team 2's side, Team 1 gets the opposite.
      const t1Side = sideStr === 'left' ? 'right' : 'left'
      live.setT1InitialSide(t1Side)
      live.setSide({ t1: t1Side, t2: sideStr })
    } else {
      // Serving team is Team 1 (or default) — sideStr is Team 1's side directly.
      live.setT1InitialSide(sideStr)
      live.setSide({ t1: sideStr, t2: sideStr === 'left' ? 'right' : 'left' })
    }
  }

  // Derive which side the serving team is on (for button highlight)
  const servingTeamSide = live.firstServingTeam === 2
    ? (live.t1InitialSide === 'left' ? 'right' : live.t1InitialSide === 'right' ? 'left' : null)
    : live.t1InitialSide

  const canStart = live.t1ServeOrder?.length > 0 && live.t2ServeOrder?.length > 0
    && live.firstServingTeam != null && live.t1InitialSide != null

  const servingName = live.firstServingTeam === 1 ? t1Name : t2Name
  const startMatch = () => {
    live.setPointsToWin(21)
    live.startGame()
    // Silently persist serve orders as team defaults for next time
    saveFreePlayTeamServeOrder(team1Id, live.t1ServeOrder).catch(() => {})
    saveFreePlayTeamServeOrder(team2Id, live.t2ServeOrder).catch(() => {})
  }

  return (
    <SetupShell
      onBack={onBack}
      title="Match setup"
      subtitle={<TeamsLine t1Name={t1Name} t2Name={t2Name} />}
      bottom={<StartButton onClick={startMatch} disabled={!canStart} tone="free" />}
    >
      <SetupSection step={1} tone="free" title="Serving order" hint="Tap the arrow to move a player up.">
        <div className="flex flex-col gap-2 md:flex-row md:gap-3">
          <ServeOrderCard
            tone="free"
            teamNum={1}
            teamName={t1Name}
            order={live.t1ServeOrder}
            playerName={live.playerName}
            onMoveUp={handleMoveUp1}
            onSwap={handleSwap1}
          />
          <ServeOrderCard
            tone="free"
            teamNum={2}
            teamName={t2Name}
            order={live.t2ServeOrder}
            playerName={live.playerName}
            onMoveUp={handleMoveUp2}
            onSwap={handleSwap2}
          />
        </div>
      </SetupSection>

      <SetupSection step={2} title="Who serves first?" tone="free" done={live.firstServingTeam != null}>
        <ChoicePair
          tone="free"
          stack
          selected={live.firstServingTeam}
          onSelect={(n) => { live.setFirstServingTeam(n); live.setT1InitialSide(null) }}
          options={[
            { key: 1, teamNum: 1, label: t1Name, icon: <ServeIcon /> },
            { key: 2, teamNum: 2, label: t2Name, icon: <ServeIcon /> },
          ]}
        />
      </SetupSection>

      {/* Sides — only shown after a serving team is chosen */}
      {live.firstServingTeam != null && (
        <SetupSection step={3} tone="free" title={`${servingName} starts on the…`} done={live.t1InitialSide != null}>
          <ChoicePair
            tone="free"
            selected={servingTeamSide}
            onSelect={handleSetSide}
            options={[
              { key: 'left', teamNum: live.firstServingTeam, label: 'Left side' },
              { key: 'right', teamNum: live.firstServingTeam, label: 'Right side' },
            ]}
          />
        </SetupSection>
      )}

      {/* Rotate on first point (teams of 3 or more) */}
      {(live.t1ServeOrder?.length >= 3 || live.t2ServeOrder?.length >= 3) && (
        <RotateRow tone="free" on={live.rotateOnFirstPoint} onChange={live.setRotateOnFirstPoint} />
      )}
    </SetupShell>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function FreePlayLiveMatch() {
  const navigate      = useNavigate()
  const { id }        = useParams()
  const location      = useLocation()
  const { showError, showSuccess } = useToast()
  const gameId        = location.state?.gameId

  const setsPerMatch  = location.state?.setsPerMatch  ?? 1
  const stateTeam1Id  = location.state?.team1Id  || ''
  const stateTeam2Id  = location.state?.team2Id  || ''

  const { session, loading, isAdmin } = useFreePlay(id)
  const [isSaving, setIsSaving] = useState(false)

  // Shape data for useLiveGame
  const teams   = (session?.teams   || []).map(t => ({ id: t.id, name: t.name, players: t.playerIds }))
  const players = session?.players  || []

  const live = useLiveGame({
    teams,
    players,
    informalMode:      false,
    tournamentMatches: [],
    preloadMatchId:    null,
    t,
    setsPerMatch,
    saveKey:           FP_SAVE_KEY,
  })

  // Set team IDs immediately from route state (no DB round-trip needed)
  const teamIdsSet = useRef(false)
  useEffect(() => {
    if (teamIdsSet.current || !stateTeam1Id || !stateTeam2Id) return
    teamIdsSet.current = true
    live.setTeam1Id(stateTeam1Id)
    live.setTeam2Id(stateTeam2Id)
    if (gameId) live.setActiveTourMatchId(gameId)
  }, [stateTeam1Id, stateTeam2Id])

  // Load serve orders once session (and therefore team rosters) arrives
  const serveOrderSet = useRef(false)
  useEffect(() => {
    if (!session || serveOrderSet.current) return
    serveOrderSet.current = true
    const t1 = session.teams.find(t => t.id === stateTeam1Id)
    const t2 = session.teams.find(t => t.id === stateTeam2Id)
    // Prefer saved default serve order; fall back to roster insertion order
    if (t1) live.setT1ServeOrder(t1.serveOrder?.length ? t1.serveOrder : (t1.playerIds || []))
    if (t2) live.setT2ServeOrder(t2.serveOrder?.length ? t2.serveOrder : (t2.playerIds || []))
  }, [session])

  // ── Abort: End match confirmed with no points scored ─────────────────────
  // confirmEnd cancels the match and bumps cancelledCount; "Keep scoring"
  // only closes the confirm, so it never lands here.
  const lastCancelled = useRef(live.cancelledCount)
  useEffect(() => {
    if (live.cancelledCount === lastCancelled.current) return
    lastCancelled.current = live.cancelledCount
    live.reset()
    showSuccess('Match cancelled')
    navigate(`/free-play/${id}`)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.cancelledCount])

  // ── Save handler (called by GameStats inside LiveScoreboard) ─────────────
  // GameStats invokes onSaveResult(matchId, s1_sets, s2_sets, winnerTeamId, log, sets).
  // We compute raw-score for 1-set matches and set-score for best-of-N.
  const handleSaveResult = async (matchId, s1_sets, s2_sets, winnerTeamId, log, sets) => {
    if (isSaving) return
    setIsSaving(true)
    const isOneSet = live.setsPerMatch === 1
    const score1 = isOneSet ? (sets[0]?.s1 ?? live.score1) : s1_sets
    const score2 = isOneSet ? (sets[0]?.s2 ?? live.score2) : s2_sets
    try {
      await saveFreePlayGame(id, {
        id:      matchId || gameId,
        team1:   live.team1Id,
        team2:   live.team2Id,
        score1,
        score2,
        winner:  winnerTeamId,
        played:  true,
        log,
        sets,
      })
      try { localStorage.removeItem(FP_SAVE_KEY) } catch { /* ignored */ }
      navigate(`/free-play/${id}`)
    } catch (err) {
      console.error('Failed to save free play result:', err)
      showError(err, 'Failed to save match result')
      setIsSaving(false)
    }
  }

  // ── Guards ───────────────────────────────────────────────────────────────
  if (loading) {
    return <SplashScreen message="Getting the match ready…" />
  }

  // Non-admin visitors cannot score matches — redirect to session view
  if (session && !isAdmin) {
    return (
      <GuardScreen
        title="View only"
        text="Only the session admin can score matches."
        backLabel="Back to session"
        tone="free"
        onBack={() => navigate(`/free-play/${id}`)}
      />
    )
  }


  if (!gameId || !session) {
    return (
      <GuardScreen
        title="Match not found"
        backLabel="Back to session"
        tone="free"
        onBack={() => navigate(`/free-play/${id}`)}
      />
    )
  }

  // ── Restore prompt (unfinished saved match in localStorage) ──────────────
  if (live.showRestore) {
    return (
      <ResumePrompt
        tone="free"
        message="You have an unfinished free play match saved."
        onResume={live.restoreGame}
        onDiscard={live.discardSaved}
      />
    )
  }

  // ── Setup screen (not yet started) ───────────────────────────────────────
  if (!live.gameStarted) {
    return (
      <MatchSetup
        live={live}
        teams={teams}
        team1Id={stateTeam1Id}
        team2Id={stateTeam2Id}
        onBack={() => navigate(`/free-play/${id}`)}
      />
    )
  }

  // ── In-game (shared scoreboard) ──────────────────────────────────────────
  return (
    <LiveScoreboard
      live={live}
      teams={teams}
      players={players}
      setsPerMatch={setsPerMatch}
      activeMatchId={gameId}
      accent="free"
      onSaveResult={handleSaveResult}
      isSaving={isSaving}
      onLeave={() => navigate(`/free-play/${id}`, { replace: true })}
    />
  )
}
