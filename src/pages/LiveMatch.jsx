import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useLeague, refreshLeagueNow } from '../hooks/useLeague'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { useLiveGame, SAVE_KEY, loadSaved } from '../hooks/useLiveGame'
import { saveMatchResult as supabaseSaveMatchResult, advanceKnockoutAfterMatch, completeTournament, releaseMatchScorer, saveTeamServeOrder, saveMatchSetsProgress, claimMatchScorer, releaseUnusedClaim } from '../services/tournamentService'
import { useMatchLogBackup } from '../hooks/useMatchLogBackup'
import { useAuth } from '../contexts/AuthContext'
import { getDeviceId } from '../lib/deviceId'
import { createNotificationsForLeagueMembers } from '../services/notificationService'
import LiveScoreboard from '../components/LiveScoreboard'
import SplashScreen from '../components/SplashScreen'
const QRImportModal = lazy(() => import('../components/QRImportModal'))
import { useToast } from '../contexts/ToastContext'
import LiveMatchSetup from '../components/LiveMatchSetup'
import { ResumePrompt, GuardScreen } from '../components/live/LiveSetupParts'
import { ConfirmModal } from '../components/ui-new'
import { classifySavedGame } from '../lib/savedGame'
import { teamText } from '../lib/teamDisplay'
import { TeamNumbersProvider } from '../contexts/TeamNumbersContext'
import { useDarkScreen } from '../hooks/useDarkScreen'

// The scoring screens read this phone's "Show team numbers" too.
export default function LiveMatch() {
  // Keyed by match: going to another match (e.g. "Go to that match") starts
  // the live game state over instead of carrying this one's.
  const { mid } = useParams()
  // The whole referee flow is dark (Match setup, prompts, scoreboard, set
  // break, finished screen), like the scoreboard: here, outside the keyed
  // screen, so it doesn't flash light between steps or matches.
  useDarkScreen()
  return (
    <TeamNumbersProvider>
      <LiveMatchScreen key={mid} />
    </TeamNumbersProvider>
  )
}

function LiveMatchScreen() {
  const navigate = useNavigate()
  const { id, tid, mid } = useParams()
  const location = useLocation()
  const { showError, showSuccess } = useToast()
  const { profile, session } = useAuth()

  // No quiet refresh on return here: the match in progress lives on this screen.
  // eslint-disable-next-line no-unused-vars
  const { league, loading: leagueLoading, refetch } = useLeague(id, { refreshOnReturn: false })
  const { canScore, isAdmin, loading: roleLoading }  = useLeagueRole(id)
  const tournament = league?.tournaments?.find(t => t.id === tid) || null

  // ── Derive the sub-tab to return to (group or knockout) ───────────────────
  // Prefer what was passed in via location.state; fall back to scanning the
  // tournament data (handles page-refresh / direct deep-link cases).
  const getReturnSubTab = () => {
    if (location.state?.subTab) return location.state.subTab
    if (!tournament) return undefined
    const g = tournament.groups?.find(gr => gr.matches?.some(m => m.id === mid))
    if (g) return `g_${g.id}`
    const inKnockout = tournament.knockout?.rounds?.some(r => r.matches?.some(m => m.id === mid))
    return inKnockout ? 'knockout' : undefined
  }

  // Get all matches flat to pass to the hook
  const allMatches = [
    ...(tournament?.groups || []).flatMap(g => g.matches),
    ...(tournament?.knockout?.rounds || []).flatMap(r => r.matches),
    ...(tournament?.matches || [])
  ]

  const live = useLiveGame({
    teams: tournament?.teams || [],
    players: league?.players || [],
    informalMode: false,
    tournamentMatches: allMatches,
    // Delay preload until tournament data is available so the useLiveGame
    // effect fires with a populated tournamentMatches array (it only re-runs
    // when preloadMatchId changes, so null → mid triggers correct population).
    preloadMatchId: tournament ? mid : null,
    setsPerMatch: tournament?.setsPerMatch || 1,
    tournament,
    league,
  })

  const [showQRImport, setShowQRImport] = useState(false)

  // Leaving before the first point (setup back, Leave match at 0-0, the back
  // gesture, Back from a prompt): the match isn't in progress, so drop this
  // phone's claim and its empty save, and it stops showing as Live. Skipped
  // while this match's own save waits on the Resume prompt (not loaded yet).
  const noPointsRef = useRef(true)
  const userIdRef = useRef(null)
  const flushRef = useRef(null) // logBackup.flush, set once logBackup exists
  useEffect(() => {
    // A save of this match waiting on the prompt counts as points; another
    // match's save (or a mixed-up one) doesn't.
    const ownSaveWaiting = live.showRestore
      && classifySavedGame(loadSaved(), mid, allMatches).kind === 'this'
    userIdRef.current = session?.user?.id ?? null
    noPointsRef.current = !ownSaveWaiting
      && live.winner == null
      && (live.score1 || 0) === 0
      && (live.score2 || 0) === 0
      && (live.sets?.length || 0) === 0
  })
  useEffect(() => () => {
    if (!noPointsRef.current) {
      // Leaving with points (Leave match, the back gesture): back up the
      // point log now instead of dropping the backup still waiting its few
      // seconds, so another phone can resume from the latest point.
      flushRef.current?.()
      return
    }
    const saved = loadSaved()
    if (saved && saved.matchId === mid) {
      try { localStorage.removeItem(SAVE_KEY) } catch { /* ignored */ }
    }
    // The tournament page is already fetching while this write runs, so its
    // copy can still show the match as Live: fetch the league again once the
    // claim is dropped.
    const userId = userIdRef.current
    releaseUnusedClaim(mid, getDeviceId())
      .then(() => refreshLeagueNow(userId, id))
      .catch(() => { /* stays claimed; harmless */ })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [isSaving, setIsSaving] = useState(false)

  // Keeps the point log backed up on the server while scoring, and joins the
  // earlier part of the match when this phone took over by QR.
  // Another phone took the match over with "Resume here": this phone stops.
  const [movedTo, setMovedTo] = useState(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const logBackup = useMatchLogBackup({
    matchId: mid, log: live.log, active: live.gameStarted && !movedTo,
    deviceId: getDeviceId(),
    onMoved: (name) => setMovedTo({ name: name || 'Someone' }),
  })
  useEffect(() => { flushRef.current = logBackup.flush })

  // Each finished set goes to the match on the server right away (best of 3),
  // so it isn't lost with the phone. Not shown anywhere until the result is
  // saved.
  const lastSetsKey = useRef(null)
  useEffect(() => {
    if (!live.gameStarted || movedTo || !mid) return
    const key = JSON.stringify(live.sets || [])
    if (lastSetsKey.current === null && key === '[]') { lastSetsKey.current = key; return }
    if (key === lastSetsKey.current) return
    lastSetsKey.current = key
    saveMatchSetsProgress(mid, live.sets).catch(() => { /* next change retries */ })
  }, [live.sets, live.gameStarted, movedTo, mid])

  // Opened with "Resume here": the rebuilt match is waiting in the saved
  // game, so open it straight away once the teams are loaded.
  const resumedOnce = useRef(false)
  useEffect(() => {
    if (resumedOnce.current || !location.state?.resume) return
    if (!live.showRestore || !live.team1Id) return
    // Only this match's own save; anything else gets the prompt below.
    if (classifySavedGame(loadSaved(), mid, allMatches).kind !== 'this') return
    resumedOnce.current = true
    live.restoreGame()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, live.showRestore, live.team1Id])

  // ── Abort: End match confirmed with no points scored ─────────────────────
  // confirmEnd cancels the match and bumps cancelledCount; "Keep scoring"
  // only closes the confirm, so it never lands here.
  const lastCancelled = useRef(live.cancelledCount)
  useEffect(() => {
    if (live.cancelledCount === lastCancelled.current) return
    lastCancelled.current = live.cancelledCount
    // Full reset: clears gameStarted, scores, and the localStorage snapshot.
    live.reset()
    logBackup.clear()
    // Release the scorer claim so another user can pick up the match.
    releaseMatchScorer(mid).catch(() => {/* fire-and-forget */})
    showSuccess('Match cancelled')
    navigate(`/league/${id}/tournament/${tid}`, {
      state: { tab: 'matches', subTab: getReturnSubTab() },
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.cancelledCount])

  const getQRPayload = () => {
    const s = loadSaved()
    return {
      team1Id: live.team1Id,
      team2Id: live.team2Id,
      gameStarted: true,
      score1: live.score1,
      score2: live.score2,
      serveIndex: live.serveIndex,
      side: live.side,
      points: live.points,
      sets: live.sets,
      winner: live.winner,
      pointsToWin: live.pointsToWin,
      betweenSets: live.betweenSets,
      pauseServeTeam: live.pauseServeTeam,
      setsOverride: live.setsOverride,
      t1FirstServer: s?.t1FirstServer ?? 0,
      t2FirstServer: s?.t2FirstServer ?? 0,
      t1InitialSide: s?.t1InitialSide ?? live.t1InitialSide,
      t1ServeOrder: live.t1ServeOrder,
      t2ServeOrder: live.t2ServeOrder,
      // matchId lets the importer device fetch the exporter's partial log
      // from Supabase after the match ends and merge it into the full log.
      matchId: mid,
      log: [],
      history: [],
    }
  }

  // The hand-off QR just opened: upload the point log now, before the other
  // phone scans, so it is on the server even if this phone dies right after.
  const handleQRExportOpen = () => { logBackup.flush() }

  // Called when the exporter taps "Done" on the QR modal: one more upload in
  // case anything changed since the QR opened.
  const handleQRExportDone = (onClose) => {
    logBackup.flush()
    onClose()
  }

  const handleQRImport = (parsedState) => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...parsedState, matchId: mid }))
      live.restoreGame()
      // The match is on this phone now (the other phone's backups stop).
      claimMatchScorer(mid, profile?.id, getDeviceId()).catch(() => {})
      // From here this phone's log only has its own points; the earlier part
      // is read from the server when backing up and when saving the result.
      logBackup.startImport()
    // eslint-disable-next-line no-empty
    } catch {}
    setShowQRImport(false)
  }

  // Start game automatically if preloaded correctly
  // REMOVED AUTO START - We want the Setup Screen to show.
  // useEffect(() => {
  //   if (live.team1Id && live.team2Id && !live.gameStarted && !live.showRestore) {
  //     live.startGame()
  //   }
  // }, [live])

  // Handle Match Ending logic (now manual via GameStats)
  const handleSaveResult = async (matchId, s1_sets, s2_sets, winnerTeamId, log, sets) => {
    if (isSaving) return
    setIsSaving(true)

    const isOneSet = live.setsPerMatch === 1

    const finalScore1 = isOneSet ? (live.sets[0]?.s1 ?? live.score1) : s1_sets
    const finalScore2 = isOneSet ? (live.sets[0]?.s2 ?? live.score2) : s2_sets

    // If this phone took over by QR, put the earlier part of the match (read
    // fresh from the server, or the last good copy when offline) in front.
    let mergedLog = log
    try {
      mergedLog = await logBackup.finalLog(log || [])
    } catch {
      // Non-fatal: save with this phone's log only.
    }

    try {
      await supabaseSaveMatchResult(matchId, finalScore1, finalScore2, winnerTeamId, mergedLog, sets)

      if (tournament?.knockout) {
        const isFinal = tournament.knockout.rounds.some(
          r => r.id === 'final' && r.matches.some(m => m.id === matchId)
        )

        if (isFinal) {
          // Bracket advancement and tournament completion must be awaited for the
          // final so the status is committed before we navigate back to the podium.
          await advanceKnockoutAfterMatch(matchId, winnerTeamId, tournament.knockout)
          const match = tournament.knockout.rounds.find(r => r.id === 'final').matches.find(m => m.id === matchId)
          const runnerUpId = match.team1 === winnerTeamId ? match.team2 : match.team1
          await completeTournament(tid, winnerTeamId, runnerUpId)
          createNotificationsForLeagueMembers(
            id,
            'tournament_finished',
            '🏆 Tournament finished!',
            `${tournament.name} has ended`,
            { leagueId: id, tournamentId: tid },
          ).catch(err => console.error('Failed to send tournament-finished notifications:', err))
        } else {
          // For non-final matches, bracket advancement is fire-and-forget.
          advanceKnockoutAfterMatch(matchId, winnerTeamId, tournament.knockout)
            .catch(err => console.error('Background bracket advancement failed:', err))
        }
      }
    } catch (err) {
      console.error('Failed to save match result:', err)
      showError(err, 'Failed to save match result')
      setIsSaving(false)
      return
    }

    try { localStorage.removeItem(SAVE_KEY) } catch { /* ignored */ }
    logBackup.clear()
    navigate(`/league/${id}/tournament/${tid}`, {
      state: { tab: 'matches', subTab: getReturnSubTab() },
    })
  }

  // Show spinner while league or role data is loading
  if (leagueLoading || roleLoading) {
    return <SplashScreen message="Getting the match ready…" />
  }

  // Redirect viewers away from the live match screen (admins are always allowed)
  if (canScore === false && isAdmin === false) {
    return (
      <GuardScreen
        title="Access denied"
        text="Only scorers and admins can record match scores."
        backLabel="Back to tournament"
        onBack={() => navigate(`/league/${id}/tournament/${tid}`, {
          state: { tab: 'matches', subTab: getReturnSubTab() },
        })}
      />
    )
  }

  if (!tournament) {
    return <GuardScreen title="Match not found" />
  }

  // ── Modals / Overlays ──

  if (showQRImport) {
    return (
      <Suspense fallback={null}>
        <QRImportModal onImport={handleQRImport} onClose={() => setShowQRImport(false)} />
      </Suspense>
    )
  }

  if (movedTo) {
    return (
      <GuardScreen
        title="Match moved to another phone"
        text={`${movedTo.name} is scoring it now, so this phone stopped.`}
        backLabel="Back to tournament"
        onBack={() => {
          live.reset()
          logBackup.clear()
          navigate(`/league/${id}/tournament/${tid}`, {
            replace: true,
            state: { tab: 'matches', subTab: getReturnSubTab() },
          })
        }}
      />
    )
  }

  // "Resume here" opens the rebuilt match by itself (no resume prompt).
  const savedKind = live.showRestore ? classifySavedGame(loadSaved(), mid, allMatches) : { kind: 'none' }

  if (live.showRestore && savedKind.kind === 'this' && location.state?.resume) {
    return <SplashScreen message="Opening the match…" />
  }

  if (live.showRestore) {
    const saved = loadSaved()
    const ended = saved?.winner != null
    const nameOf = pid => league?.players?.find(p => p.id === pid)?.name || '?'
    const savedScore = saved
      ? [...(saved.sets || []).map(st => `${st.s1}–${st.s2}`), ended ? null : `${saved.score1 ?? 0}–${saved.score2 ?? 0}`].filter(Boolean).join(' · ')
      : ''
    const backToTournament = () => navigate(`/league/${id}/tournament/${tid}`, {
      replace: true, state: { tab: 'matches', subTab: getReturnSubTab() },
    })
    let prompt
    if (savedKind.kind === 'this') {
      prompt = (
        <ResumePrompt
          message={ended
            ? 'A match ended on this phone and its result isn’t saved yet.'
            : 'You have an unfinished live match saved.'}
          onResume={live.restoreGame}
          onScanQR={() => setShowQRImport(true)}
          onDiscard={() => setConfirmDiscard(true)}
        />
      )
    } else if (savedKind.kind === 'other') {
      // Another match is open on this phone: never load it into this one.
      const o = savedKind.match
      const names = `${teamText(tournament.teams || [], o.team1, [], { nameOf })} vs ${teamText(tournament.teams || [], o.team2, [], { nameOf })}`
      prompt = (
        <ResumePrompt
          title="Another match is open"
          message={`${names}${savedScore ? ` · ${savedScore}` : ''}${ended ? ' · ended, not saved' : ''}. Go back to it, or discard it to start this match.`}
          resumeLabel="Go to that match"
          onResume={() => navigate(`/league/${id}/tournament/${tid}/match/${o.id}`, {
            replace: true, state: { tab: 'matches', resume: true },
          })}
          discardLabel="Discard it"
          onDiscard={() => setConfirmDiscard(true)}
          onBack={backToTournament}
        />
      )
    } else {
      // The saved game doesn't line up with any open match here (an old or
      // mixed-up save): it can only be discarded. Backed-up points stay on
      // the server and can be resumed from Matches.
      prompt = (
        <ResumePrompt
          title="Saved match doesn’t fit"
          message="This phone kept a match that doesn’t match any open match here. Discard it to start this one. Points already backed up stay on the server."
          discardLabel="Discard it"
          onDiscard={() => setConfirmDiscard(true)}
          onBack={backToTournament}
        />
      )
    }
    return (
      <>
        {prompt}
        <ConfirmModal
          open={confirmDiscard}
          title="Discard the match?"
          message={ended
            ? 'It ended but the result isn’t saved. Discarding erases it from this phone.'
            : 'The score saved on this phone is erased. This can’t be undone.'}
          confirmLabel="Discard"
          onConfirm={() => { setConfirmDiscard(false); live.discardSaved(); logBackup.clear() }}
          onCancel={() => setConfirmDiscard(false)}
        />
      </>
    )
  }

  if (!live.gameStarted) {
    return (
      <LiveMatchSetup
        live={live}
        tournament={tournament}
        onBack={() => navigate(`/league/${id}/tournament/${tid}`, { state: { tab: 'matches', subTab: getReturnSubTab() } })}
        onScanQR={() => setShowQRImport(true)}
        onPersistServeOrder={(teamId, order) => { saveTeamServeOrder(teamId, order).catch(() => {}) }}
      />
    )
  }

  // ── In-game (delegates to shared LiveScoreboard) ──────────────────────────
  return (
    <LiveScoreboard
      live={live}
      teams={tournament.teams || []}
      players={league.players || []}
      setsPerMatch={tournament.setsPerMatch || 1}
      activeMatchId={mid}
      accent="accent"
      onSaveResult={handleSaveResult}
      isSaving={isSaving}
      enableQR
      enableBattery
      allowExtend
      onPersistServeOrder={(teamId, order) => { saveTeamServeOrder(teamId, order).catch(() => {}) }}
      getQRPayload={getQRPayload}
      onQRExportOpen={handleQRExportOpen}
      onQRExportDone={handleQRExportDone}
      onLeave={() => navigate(`/league/${id}/tournament/${tid}`, {
        replace: true,
        state: { tab: 'matches', subTab: getReturnSubTab() },
      })}
    />
  )
}


