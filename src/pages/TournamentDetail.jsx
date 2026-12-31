import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useLeague } from '../hooks/useLeague'
import { usePageMeta } from '../hooks/usePageMeta'
import { tournamentMeta } from '../lib/seo'
import { useLeagueWithLogs } from '../hooks/useLeagueLogs'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { useAuth } from '../contexts/AuthContext'
import {
  saveMatchResult as supabaseSaveMatchResult,
  saveKnockoutRounds,
  updateTournamentPhase,
  advanceKnockoutAfterMatch,
  ensureTournamentCompleted,
  renameTeam,
  fetchMatchScorer,
  fetchMatchLog,
  claimMatchScorer,
  resetMatchProgress,
  deleteTournament,
  updateTieBreakerConfig,
  processTournamentElo
} from '../services/tournamentService'
import { buildKnockout, buildFinalOnly, calcOverallStandings, findUnresolvedTies } from '../lib/tournament'
import { resolveScoringLevel } from '../lib/scoring'
import FinalStats from '../components/tournament/FinalStats'
import { ConfirmModal, AppSheet } from '../components/ui-new'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import { useToast } from '../contexts/ToastContext'
import { TeamNumbersProvider } from '../contexts/TeamNumbersContext'
import TournamentHeader from '../components/tournament/TournamentHeader'
import StandingsTab from '../components/tournament/StandingsTab'
import StatsTab from '../components/tournament/StatsTab'
import MatchStatsOverlay from '../components/tournament/MatchStatsOverlay'
import StartMatchModal from '../components/tournament/StartMatchModal'
import ScorerConflictModal from '../components/tournament/ScorerConflictModal'
import { rebuildLiveState, hasUnrebuildablePoints, toSavedGame } from '../lib/liveResume'
import { getDeviceId } from '../lib/deviceId'
import { SAVE_KEY, loadSaved } from '../hooks/useLiveGame'
import { teamText } from '../lib/teamDisplay'
import CloseTournamentCard from '../components/tournament/CloseTournamentCard'
import MyPerformancePrompt from '../components/tournament/MyPerformancePrompt'
import FindMePrompt from '../components/league/FindMePrompt'
import { myPerformancePlayer } from '../lib/myPerformance'
import AdvanceStageCard from '../components/tournament/AdvanceStageCard'
import UnsavedPointsCard from '../components/tournament/UnsavedPointsCard'
import TournamentMomentsCard from '../components/tournament/TournamentMomentsCard'
import { useDriveSettings } from '../hooks/useDriveSettings'
import { ensureTournamentFolders } from '../services/driveService'
import ScreenSkeleton from '../components/ScreenSkeleton'
import MarcadorGroups from '../components/tournament/MarcadorGroups'
import MarcadorMatches from '../components/tournament/MarcadorMatches'
import TieBreakerControls from '../components/standings/TieBreakerControls'
import { MarcadorLabel, MarcadorEmpty } from '../components/Marcador'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { getAllMatches, isMatchLive } from '../lib/tournament'
import { savedGameFits } from '../lib/savedGame'
import StatsLoading from '../components/StatsLoading'

// Page column on laptops. The tab components carry their own px-4, so the
// column only adds lg:px-4 to line up with the header (lg:px-8).
const DESK_COLUMN = 'w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-4'

const DEFAULT_TB = { tieBreakerMode: 'id', seedMap: {}, drawMap: {} }

export default function TournamentDetail() {
  const navigate    = useNavigate()
  const { id, tid } = useParams()
  const location    = useLocation()
  // Phone: three tabs, 'groups', 'matches' and 'stats'.
  // Coming back from a match reopens Matches.
  const [activeTab, setActiveTab] = useState(() => {
    const st = location.state
    if (st?.tab === 'stats') return 'stats'
    if (st?.tab === 'matches') return 'matches'
    if (st?.tab === 'standings' || st?.tab === 'positions') return 'groups'
    return 'groups'
  })
  const [showTieBreak, setShowTieBreak] = useState(false)
  const [tableView, setTableView] = useState('short') // Groups tab: Short / Full
  const [matchesSubTab] = useState(location.state?.subTab)
  const { showError, showSuccess, showToast } = useToast()
  const isDesktop = useIsDesktop()

  const { league, loading, refetch } = useLeague(id)
  const { canScore, canManage, isAdmin } = useLeagueRole(id)
  const { session, profile } = useAuth()
  const tournament    = league?.tournaments?.find(t => t.id === tid) || null
  usePageMeta(tournamentMeta(league, tournament))
  const leaguePlayers = league?.players || []
  const scoringLevel = resolveScoringLevel(tournament, league)

  const isGuest = !session
  const isLocked = tournament?.elo_processed

  // The signed-in user's player in this league, and their team here
  const myPlayerId = !isGuest && profile?.id
    ? leaguePlayers.find(p => p.userId === profile.id)?.id || null
    : null
  const myTeamId = myPlayerId
    ? (tournament?.teams || []).find(t => (t.players || []).includes(myPlayerId))?.id || null
    : null

  // Closed tournament they played in: "Your performance" opens Stats with
  // their sheet in Final standings. n makes each tap a new request.
  const myPerfPlayerId = myPerformancePlayer(tournament, myPlayerId)
  const [focusPlayer, setFocusPlayer] = useState(null)
  const openMyPerformance = () => {
    setFocusPlayer(f => ({ pid: myPerfPlayerId, n: (f?.n || 0) + 1 }))
    setActiveTab('stats')
  }
  // Picking a tab by hand drops that request, so coming back to Stats later
  // doesn't open the sheet again.
  const changeTab = (tab) => {
    setFocusPlayer(null)
    setActiveTab(tab)
  }

  // ── Google Drive (folders + match clips); null = off ─────────────────────
  const { settings: driveSettings } = useDriveSettings(id, { skip: isGuest })
  const drive = driveSettings?.connected ? driveSettings.league : null
  const [creatingFolders, setCreatingFolders] = useState(false)
  const handleCreateDriveFolders = async () => {
    setCreatingFolders(true)
    try {
      const res = await ensureTournamentFolders(tid)
      if (res.skipped) showError('Drive folders are not turned on for this league')
      else showSuccess('Drive folders ready', res.folders?.folder_path)
    } catch (err) {
      showError(err, 'Could not create Drive folders')
    } finally {
      setCreatingFolders(false)
    }
  }

  // ── Overlay state ──────────────────────────────────────────────────────────
  const [selectedStatsMatch,  setSelectedStatsMatch]  = useState(null)

  // ── Point logs: the league loads without them; only the views that read
  //    them (the Stats tab, match details, the story export) fetch this
  //    tournament's logs. Groups and matches don't. ──
  const needLogs = !!tournament && (!!selectedStatsMatch || activeTab === 'stats')
  const logTournamentIds = useMemo(() => [tid], [tid])
  const { league: logLeague, loadLogs } = useLeagueWithLogs(league, {
    enabled: needLogs,
    tournamentIds: logTournamentIds,
  })
  const logTournament = logLeague?.tournaments?.find(t => t.id === tid) || null
  // The match the details overlay opened with, plus its point log
  const statsMatch = useMemo(() => {
    if (!selectedStatsMatch || !logTournament) return selectedStatsMatch
    const withLog = getAllMatches(logTournament).find(m => m.id === selectedStatsMatch.id)
    return { ...selectedStatsMatch, log: withLog ? withLog.log : null }
  }, [selectedStatsMatch, logTournament])

  // ── Header / delete state ──────────────────────────────────────────────────
  const [deleting, setDeleting] = useState(false)
  const [closingTournament, setClosingTournament] = useState(false)
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', confirmLabel: 'Confirm', confirmVariant: 'error', onConfirm: null })

  // ── Start-match modal state ────────────────────────────────────────────────
  const [selectedMatch,   setSelectedMatch]   = useState(null)
  const [showScoreForm,   setShowScoreForm]   = useState(false)
  const [manualScore1,    setManualScore1]    = useState('0')
  const [manualScore2,    setManualScore2]    = useState('0')
  const [conflictScorer,  setConflictScorer]  = useState(null)
  const [checkingScorer,  setCheckingScorer]  = useState(false)
  const [resuming,        setResuming]        = useState(false)
  // Score so far of a live match, for the "Match in progress" sheet:
  // { loading } while it loads, then { progress } (null if it can't be read).
  const [liveState,       setLiveState]       = useState(null)
  const liveForMatch = useRef(null)
  const [savingScore,     setSavingScore]     = useState(false)
  const [isGeneratingKnockout, setIsGeneratingKnockout] = useState(false)

  // ── Tie-breaker state (shared across all tournament tabs, persisted to DB) ──
  // The saved rule comes from the tournament. Only a change the person makes
  // is kept here and saved (debounced), so opening the screen never writes and
  // never resets a saved rule back to the default.
  const [tbEdit, setTbEdit] = useState(null) // { tid, value } after a change
  const tbOptions = (tbEdit?.tid === tid ? tbEdit.value : null)
    ?? tournament?.tieBreakerConfig
    ?? DEFAULT_TB
  const tbDebounceRef = useRef(null)
  const tbPendingRef = useRef(null)
  const flushTbSave = () => {
    clearTimeout(tbDebounceRef.current)
    const pending = tbPendingRef.current
    tbPendingRef.current = null
    if (!pending) return
    updateTieBreakerConfig(pending.tid, pending.value).catch(err =>
      console.error('Failed to save tie-breaker config:', err)
    )
  }
  const setTbOptions = (value) => {
    setTbEdit({ tid, value })
    tbPendingRef.current = { tid, value }
    clearTimeout(tbDebounceRef.current)
    tbDebounceRef.current = setTimeout(flushTbSave, 500)
  }
  // Leaving the screen (or switching tournament) saves a change still waiting.
  useEffect(() => () => flushTbSave(), [tid])

  // Switching tabs keeps the cards above in place but brings the tab bar back
  // to the top, so the new tab never opens scrolled halfway down.
  const bodyRef = useRef(null)
  const tabsAnchorRef = useRef(null)
  useEffect(() => {
    const body = bodyRef.current
    const anchor = tabsAnchorRef.current
    if (!body) return
    // No tab bar (not started yet): open at the top.
    if (!anchor) { body.scrollTop = 0; return }
    if (body.scrollTop > anchor.offsetTop) body.scrollTop = anchor.offsetTop
  }, [activeTab])

  if (loading) {
    return <ScreenSkeleton variant="tournament" />
  }

  if (!tournament) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2">
        <div className="font-display text-[34px] leading-none">Tournament not found</div>
        <button
          onClick={() => navigate(`/league/${id}`)}
          className="h-11 text-[15px] text-accent font-semibold bg-transparent border-0 cursor-pointer"
        >
          Back to league
        </button>
      </div>
    )
  }

  // ── Derive the MatchesTab sub-tab id for a given match ────────────────────
  const subTabForMatch = (match) => {
    if (!match || !tournament) return undefined
    const g = tournament.groups?.find(gr => gr.matches?.some(m => m.id === match.id))
    if (g) return `g_${g.id}`
    const inKnockout = tournament.knockout?.rounds?.some(r => r.matches?.some(m => m.id === match.id))
    return inKnockout ? 'knockout' : undefined
  }

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleRenameTeam = async (teamId, newName) => {
    await renameTeam(teamId, newName)
    refetch()
  }

  /** The game saved on this phone, when it is this match's. */
  const localSaveFor = (match) => {
    const saved = loadSaved()
    return saved && saved.gameStarted && savedGameFits(saved, match) ? saved : null
  }

  /** Where a live match stands: this phone's save first, else the server's log. */
  const readLiveProgress = async (match) => {
    const local = localSaveFor(match)
    if (local) return { progress: local, local: true }
    const log = await fetchMatchLog(match.id)
    return { progress: rebuildLiveState(log), local: false, legacy: hasUnrebuildablePoints(log) }
  }

  const handleStartMatchClick = (match) => {
    setSelectedMatch(match)
    setShowScoreForm(false)
    setManualScore1('0')
    setManualScore2('0')
    setLiveState(null)
    liveForMatch.current = match.id
    if (isMatchLive(match)) {
      setLiveState({ loading: true })
      readLiveProgress(match)
        .then(r => { if (liveForMatch.current === match.id) setLiveState({ progress: r.progress }) })
        .catch(() => { if (liveForMatch.current === match.id) setLiveState({ progress: null }) })
    }
  }

  const handleCloseModal = () => {
    setSelectedMatch(null)
    setShowScoreForm(false)
    setLiveState(null)
    liveForMatch.current = null
  }

  const goToLiveMatch = (match, extraState = {}) => {
    navigate(`/league/${id}/tournament/${tid}/match/${match.id}`, {
      state: { tab: 'matches', subTab: subTabForMatch(match), ...extraState },
    })
  }

  /**
   * When another phone holds the match (another account, or this account on
   * another phone, told apart by the phone's id), show who and where the
   * match is, with "Resume here". Returns true when it did, or 'played' when
   * the match was saved meanwhile.
   */
  const showOtherPhone = async () => {
    const info = await fetchMatchScorer(selectedMatch.id)
    if (info?.played) return 'played'
    const otherPhone = info && !info.played && info.scorerUserId && (
      info.scorerDevice ? info.scorerDevice !== getDeviceId() : info.scorerUserId !== profile?.id
    )
    if (!otherPhone) return false
    let log = null
    try { log = await fetchMatchLog(selectedMatch.id) } catch { /* offline: no preview */ }
    setConflictScorer({
      name: info.scorerName || 'Someone',
      progress: rebuildLiveState(log),
      legacy: hasUnrebuildablePoints(log),
    })
    return true
  }

  const handlePlayLive = async () => {
    setCheckingScorer(true)
    const held = await showOtherPhone()
    setCheckingScorer(false)
    if (held === 'played') { handleCloseModal(); refetch(); return }
    if (held) return
    claimMatchScorer(selectedMatch.id, profile?.id, getDeviceId())
    goToLiveMatch(selectedMatch)
  }

  /** Put a rebuilt match in this phone's save and open it where it is. */
  const openRebuilt = async (progress) => {
    await claimMatchScorer(selectedMatch.id, profile?.id, getDeviceId())
    localStorage.setItem(SAVE_KEY, JSON.stringify(toSavedGame(progress, {
      matchId: selectedMatch.id,
      team1Id: selectedMatch.team1,
      team2Id: selectedMatch.team2,
      tournamentSets: tournament?.setsPerMatch || 1,
    })))
    goToLiveMatch(selectedMatch, { resume: true })
  }

  // "Resume match" on a live match: on another phone → the usual warning with
  // "Resume here"; saved on this phone → straight back in; else rebuilt from
  // the server's log. A finished, unsaved match opens on its Save result screen.
  const handleResumeLive = async () => {
    if (checkingScorer) return
    setCheckingScorer(true)
    try {
      const held = await showOtherPhone()
      if (held === 'played') {
        showToast({ variant: 'info', title: 'This match was already saved' })
        handleCloseModal()
        refetch()
        return
      }
      if (held) return
      if (localSaveFor(selectedMatch)) {
        await claimMatchScorer(selectedMatch.id, profile?.id, getDeviceId())
        goToLiveMatch(selectedMatch, { resume: true })
        return
      }
      const { progress } = await readLiveProgress(selectedMatch)
      if (progress) {
        await openRebuilt(progress)
        return
      }
      claimMatchScorer(selectedMatch.id, profile?.id, getDeviceId())
      goToLiveMatch(selectedMatch)
    } catch (err) {
      showError(err, 'Could not open the match')
    } finally {
      setCheckingScorer(false)
    }
  }

  // "Start over": erase the score so far (server and this phone) and open
  // the match setup from 0-0. Only offered before the match has a winner.
  const handleStartOver = () => {
    const match = selectedMatch
    setConfirmModal({
      open: true,
      title: 'Start over?',
      message: 'The score so far is erased and the match starts again from 0–0. This can’t be undone.',
      confirmLabel: 'Start over',
      confirmVariant: 'error',
      onConfirm: async () => {
        setConfirmModal(m => ({ ...m, open: false }))
        try {
          await resetMatchProgress(match.id)
          if (localSaveFor(match)) localStorage.removeItem(SAVE_KEY)
          await claimMatchScorer(match.id, profile?.id, getDeviceId())
          goToLiveMatch(match)
        } catch (err) {
          showError(err, 'Could not start the match over')
        }
      },
    })
  }

  // "Resume here": this phone takes the match over where the log says it is.
  // The claim moves to this phone first, so the other phone's next backup is
  // refused and it stops scoring.
  const handleResumeHere = async () => {
    const progress = conflictScorer?.progress
    if (!progress || resuming) return
    setResuming(true)
    try {
      await openRebuilt(progress)
      setConflictScorer(null)
    } catch (err) {
      showError(err, 'Could not resume the match')
    } finally {
      setResuming(false)
    }
  }

  const handleSaveManualScore = async () => {
    if (savingScore) return
    const s1 = parseInt(manualScore1, 10)
    const s2 = parseInt(manualScore2, 10)
    if (isNaN(s1) || isNaN(s2) || s1 === s2) return

    const winnerId = s1 > s2 ? selectedMatch.team1 : selectedMatch.team2
    setSavingScore(true)

    try {
      await supabaseSaveMatchResult(selectedMatch.id, s1, s2, winnerId)

      // Saving the final doesn't close the tournament: the admin closes it
      // (Ready to close card or ⋯ menu), so a 3rd-place match can still be
      // played after the final.
      if (tournament.knockout) {
        await advanceKnockoutAfterMatch(selectedMatch.id, winnerId, tournament.knockout)
      }
      handleCloseModal()
      refetch()
    } catch (err) {
      console.error('Failed to save match result:', err)
      showError(err, 'Failed to save match result')
    } finally {
      setSavingScore(false)
    }
  }

  const handleGenerateKnockout = async (rowsOrEvent) => {
    if (isGeneratingKnockout) return
    setIsGeneratingKnockout(true)
    // Save the rule now (below) instead of waiting for the debounced save
    clearTimeout(tbDebounceRef.current)
    tbPendingRef.current = null
    try {
      await updateTieBreakerConfig(tid, tbOptions)
      
      const hasGroups = tournament.groups && tournament.groups.length > 0
      const knockout = hasGroups
        ? buildKnockout(tournament.groups, tbOptions)
        : buildFinalOnly(Array.isArray(rowsOrEvent) ? rowsOrEvent : [])
        
      await saveKnockoutRounds(tid, knockout.rounds)
      await updateTournamentPhase(tid, 'knockout')
      refetch()
      showSuccess(hasGroups ? 'Knockout ready' : 'Final ready')
      return true
    } catch (err) {
      console.error('Failed to generate knockout:', err)
      showError(err, 'Failed to generate knockout')
      return false
    } finally {
      setIsGeneratingKnockout(false)
    }
  }

  // Groups tab's "Generate knockout / final" button: stop on an exact tie the
  // admin still has to settle in the ⋯ menu's tie-break rule. Once made, the
  // Matches tab opens on the new knockout so the next match is in view.
  const handleAdvanceClick = async () => {
    const hasGroups = (tournament.groups || []).length > 0
    const { hasTie, groupNames } = findUnresolvedTies(tournament, leaguePlayers, tbOptions)
    if (hasTie) {
      showToast({
        variant: 'info',
        title: hasGroups ? `Tie in: ${groupNames.join(', ')}` : 'Exact tie detected',
        body: 'Open ⋯ › Tie-break rule, pick Seed or Draw and number the tied teams.',
      })
      return
    }
    const ok = hasGroups
      ? await handleGenerateKnockout()
      : await handleGenerateKnockout(calcOverallStandings(tournament.teams, tournament.matches, leaguePlayers, tbOptions))
    if (ok) setActiveTab('matches')
  }

  const phoneTab = activeTab === 'stats' || activeTab === 'matches' ? activeTab : 'groups'
  // Once the knockout exists, Matches opens on it (also right after
  // "Generate knockout", and over a group remembered from an earlier match).
  // Keying the list by it reopens the list there when the knockout appears.
  const knockoutStarted = (tournament.knockout?.rounds || []).some(r => (r.matches || []).length)
  const matchesPart = knockoutStarted ? 'knockout' : matchesSubTab
  const statsBody = !logTournament ? <StatsLoading /> : tournament.status === 'completed' ? (
    <FinalStats
      tournament={logTournament}
      league={logLeague || league}
      leaguePlayers={leaguePlayers}
      tbOptions={tbOptions}
      onTbOptionsChange={setTbOptions}
      isAdmin={isAdmin && !isGuest}
      myTeamId={myTeamId}
      focusPlayer={focusPlayer}
    />
  ) : (
    <StatsTab
      tournament={logTournament}
      players={leaguePlayers}
      scoringLevel={scoringLevel}
    />
  )
  const notStarted = tournament.phase === 'setup' && !tournament.groups?.length && !tournament.matches?.length

  const handleDeleteTournament = () => {
    setConfirmModal({
      open: true,
      title: 'Delete tournament?',
      message: 'All results and standings are lost for good. This can’t be undone.',
      confirmLabel: 'Delete',
      confirmVariant: 'error',
      onConfirm: async () => {
        setConfirmModal(m => ({ ...m, open: false }))
        try {
          setDeleting(true)
          await deleteTournament(tournament.id)
          navigate(`/league/${id}`, { state: { tab: 'tournaments' } })
        } catch (err) {
          showError(err.message)
          setDeleting(false)
        }
      },
    })
  }

  const handleCloseTournament = () => {
    setConfirmModal({
      open: true,
      title: 'Close tournament?',
      message: 'Everyone’s Elo is updated. Players who missed it lose 10 points, shared among those who came. This can’t be undone.',
      confirmLabel: 'Close tournament',
      confirmVariant: 'accent',
      onConfirm: async () => {
        setConfirmModal(m => ({ ...m, open: false }))
        try {
          setClosingTournament(true)
          // The tournament only ends here (saving the final leaves it open).
          await ensureTournamentCompleted(tournament.id)
          if (!tournament.elo_processed) {
            await processTournamentElo(tournament.id)
          }
          await refetch()
          showSuccess('Tournament closed', tournament.elo_processed ? undefined : 'Elo updated for everyone')
        } catch (err) {
          showError(err.message)
        } finally {
          setClosingTournament(false)
        }
      },
    })
  }

  return (
    <TeamNumbersProvider>
    <div className="screen bg-bg text-text">

      {/* ── Match Stats Full-screen Overlay ── */}
      {selectedStatsMatch && (
        <MatchStatsOverlay
          match={statsMatch}
          loading={!logTournament}
          tournament={tournament}
          league={league}
          leaguePlayers={leaguePlayers}
          scoringLevel={scoringLevel}
          isAdmin={isAdmin && !isGuest && !isLocked}
          leagueId={id}
          tournamentId={tid}
          navigate={navigate}
          onClose={() => setSelectedStatsMatch(null)}
          onSaved={refetch}
          drive={drive}
        />
      )}

      {/* ── Header ── */}
      <TournamentHeader
        tournament={tournament}
        league={league}
        loadLeagueWithLogs={loadLogs}
        onBack={() => navigate(`/league/${id}`)}
        isGuest={isGuest}
        onLogin={isDesktop ? undefined : () => navigate(`/login?next=${encodeURIComponent(`/league/${id}/tournament/${tid}`)}`)}
        isAdmin={isAdmin && !isGuest}
        onDelete={handleDeleteTournament}
        deleting={deleting}
        onCloseTournament={handleCloseTournament}
        closingTournament={closingTournament}
        drive={drive}
        onCreateDriveFolders={handleCreateDriveFolders}
        creatingFolders={creatingFolders}
        onOpenTieBreak={
          isAdmin && !isGuest && tournament.status !== 'completed' && tournament.phase !== 'setup'
            ? () => setShowTieBreak(true)
            : undefined
        }
      />

      {/* ── Tie-break rule (opened from the ⋯ menu) ── */}
      <AppSheet open={showTieBreak} onClose={() => setShowTieBreak(false)} title="Tie-break rule">
        <TieBreakerControls
          teams={tournament.teams}
          players={leaguePlayers}
          value={tbOptions}
          onChange={setTbOptions}
          defaultOpen
          bare
        />
      </AppSheet>

      {isDesktop ? (
        /* ── Laptop / desktop (1024px+), same Marcador pieces as the phone:
              admin cards, the results row once finished, then standings and
              matches side by side; Stats is the second view. Same state and handlers as the phone layout. ── */
        <main ref={bodyRef} className="screen__body pb-10 relative">
          <div className={DESK_COLUMN}>
            {(canScore || isAdmin) && !isGuest && (
              <UnsavedPointsCard
                tournament={tournament}
                players={leaguePlayers}
                onRecovered={refetch}
              />
            )}
            {isAdmin && !isGuest && (
              <CloseTournamentCard
                tournament={tournament}
                onClose={handleCloseTournament}
                closing={closingTournament}
              />
            )}
            {canManage && !isGuest && (
              <AdvanceStageCard
                tournament={tournament}
                onAdvance={handleAdvanceClick}
                advancing={isGeneratingKnockout}
              />
            )}
            {myPerfPlayerId && <MyPerformancePrompt onOpen={openMyPerformance} />}
            {/* ── Someone outside the league (often from a shared link): find their player ── */}
            <FindMePrompt className="mx-4 mb-6" league={league} userId={profile?.id} signedIn={!isGuest} outsidersOnly />
            <div ref={tabsAnchorRef} />
            {tournament.phase !== 'setup' && (
              <SegmentedTabs
                className="mx-4 mb-6 w-[300px]"
                items={[
                  { id: 'overview', label: 'Standings & matches' },
                  { id: 'stats',    label: 'Stats' },
                ]}
                active={activeTab === 'stats' ? 'stats' : 'overview'}
                onChange={tab => changeTab(tab === 'stats' ? 'stats' : 'standings')}
              />
            )}

            {activeTab === 'stats' && tournament.phase !== 'setup' ? (
              <div className="max-w-[760px]">{statsBody}</div>
            ) : tournament.phase === 'setup' && !tournament.groups?.length && !tournament.matches?.length ? (
              <div className="px-4 mb-6">
                <MarcadorEmpty title="Not started yet" text="Standings and matches show up here once the tournament starts." />
              </div>
            ) : (
              <div className="grid grid-cols-2 items-start">
                <section className="min-w-0">
                  <MarcadorLabel className="text-dim px-4 mb-3">Standings</MarcadorLabel>
                  <StandingsTab
                    tournament={tournament}
                    onGenerateKnockout={handleGenerateKnockout}
                    onMatchClick={m => setSelectedStatsMatch(m)}
                    canManage={canManage}
                    players={leaguePlayers}
                    tbOptions={tbOptions}
                    currentUserId={isGuest ? null : profile?.id}
                    isAdmin={isGuest ? false : isAdmin}
                    onRenameTeam={handleRenameTeam}
                    isGeneratingKnockout={isGeneratingKnockout}
                    view={tableView}
                    onViewChange={setTableView}
                  />
                </section>
                <section className="min-w-0">
                  <MarcadorLabel className="text-dim px-4 mb-3">Matches</MarcadorLabel>
                  <MarcadorMatches
                    key={matchesPart || 'default'}
                    tournament={tournament}
                    players={leaguePlayers}
                    myTeamId={myTeamId}
                    canScore={canScore && !isLocked && !isGuest}
                    onStartMatch={handleStartMatchClick}
                    onMatchClick={m => setSelectedStatsMatch(m)}
                    initialPart={matchesPart}
                  />
                </section>
              </div>
            )}

            {/* ── Uploads that don't belong to a match (Drive folders on) ── */}
            {!isGuest && tournament.phase !== 'setup' && (
              <div className="lg:max-w-[50%]">
                <TournamentMomentsCard tournament={tournament} leaguePlayers={leaguePlayers} drive={drive} />
              </div>
            )}
          </div>
        </main>
      ) : (
        <>
        {/* ── Everything below the header scrolls together (cards, tabs,
              tab content) so a finished tournament's podium doesn't eat half
              the phone screen. ── */}
        <main ref={bodyRef} className="screen__body pb-6 relative">
        <>
            {/* ── This phone kept points of a finished match (scored offline, then finished on another phone) ── */}
            {(canScore || isAdmin) && !isGuest && (
              <UnsavedPointsCard
                tournament={tournament}
                players={leaguePlayers}
                onRecovered={refetch}
              />
            )}

            {/* ── Final played, Elo not done yet: the close button for admins ── */}
            {isAdmin && !isGuest && (
              <CloseTournamentCard
                tournament={tournament}
                onClose={handleCloseTournament}
                closing={closingTournament}
              />
            )}
            {canManage && !isGuest && (
              <AdvanceStageCard
                tournament={tournament}
                onAdvance={handleAdvanceClick}
                advancing={isGeneratingKnockout}
              />
            )}

            {/* ── Closed tournament they played in: their own stats ── */}
            {myPerfPlayerId && <MyPerformancePrompt onOpen={openMyPerformance} />}
            {/* ── Someone outside the league (often from a shared link): find their player ── */}
            <FindMePrompt className="mx-4 mb-6" league={league} userId={profile?.id} signedIn={!isGuest} outsidersOnly />

            {notStarted ? (
              <div className="px-4 mb-6">
                <MarcadorEmpty title="Not started yet" text="Groups and matches show up here once the tournament starts." />
              </div>
            ) : (
              <>
                {/* ── Groups / Matches / Stats: stay pinned while the page scrolls ── */}
                <div ref={tabsAnchorRef} />
                <div className="sticky top-0 z-20 bg-bg pt-1 pb-4">
                  <SegmentedTabs
                    className="mx-4"
                    items={[
                      { id: 'groups',  label: tournament.groups?.length ? 'Groups' : 'Standings' },
                      { id: 'matches', label: 'Matches' },
                      { id: 'stats',   label: 'Stats' },
                    ]}
                    active={phoneTab}
                    onChange={changeTab}
                  />
                </div>

                {phoneTab === 'groups' && (
                  <MarcadorGroups
                    tournament={tournament}
                    players={leaguePlayers}
                    tbOptions={tbOptions}
                    myTeamId={myTeamId}
                    canManage={canManage && !isGuest}
                    onAdvance={handleAdvanceClick}
                    view={tableView}
                    onViewChange={setTableView}
                  />
                )}
                {phoneTab === 'matches' && (
                  <MarcadorMatches
                    key={matchesPart || 'default'}
                    tournament={tournament}
                    players={leaguePlayers}
                    myTeamId={myTeamId}
                    canScore={canScore && !isLocked && !isGuest}
                    onStartMatch={handleStartMatchClick}
                    onMatchClick={m => setSelectedStatsMatch(m)}
                    initialPart={matchesPart}
                  />
                )}
                {phoneTab === 'stats' && statsBody}
              </>
            )}

            {/* ── Uploads that don't belong to a match (Drive folders on) ── */}
            {!isGuest && tournament.phase !== 'setup' && (
              <div className="mt-6">
                <TournamentMomentsCard tournament={tournament} leaguePlayers={leaguePlayers} drive={drive} />
              </div>
            )}
        </>
        </main>
        </>
      )}

      {/* ── Start Match Modal ── */}
      {selectedMatch && (
        <StartMatchModal
          match={selectedMatch}
          tournament={tournament}
          leaguePlayers={leaguePlayers}
          showScoreForm={showScoreForm}
          manualScore1={manualScore1}
          manualScore2={manualScore2}
          checkingScorer={checkingScorer}
          savingScore={savingScore}
          live={!!liveState}
          liveProgress={liveState?.progress ?? null}
          liveLoading={!!liveState?.loading}
          onResume={handleResumeLive}
          onStartOver={handleStartOver}
          onPlayLive={handlePlayLive}
          onShowScoreForm={(show = true) => setShowScoreForm(show)}
          onScore1Change={setManualScore1}
          onScore2Change={setManualScore2}
          onSaveScore={handleSaveManualScore}
          onClose={handleCloseModal}
          drive={drive}
        />
      )}

      {/* ── Scorer Conflict Modal ── */}
      {conflictScorer && (
        <ScorerConflictModal
          scorerName={conflictScorer.name}
          progress={conflictScorer.progress}
          legacy={conflictScorer.legacy}
          t1Name={teamText(tournament?.teams || [], selectedMatch?.team1, [], { nameOf: pid => leaguePlayers.find(p => p.id === pid)?.name || '?' })}
          t2Name={teamText(tournament?.teams || [], selectedMatch?.team2, [], { nameOf: pid => leaguePlayers.find(p => p.id === pid)?.name || '?' })}
          resuming={resuming}
          onGoBack={() => setConflictScorer(null)}
          onResume={handleResumeHere}
          onContinue={() => {
            claimMatchScorer(selectedMatch.id, profile?.id, getDeviceId())
            setConflictScorer(null)
            goToLiveMatch(selectedMatch)
          }}
        />
      )}

      {/* ── Confirm Modal ── */}
      <ConfirmModal
        open={confirmModal.open}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        confirmVariant={confirmModal.confirmVariant}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(m => ({ ...m, open: false }))}
      />

    </div>
    </TeamNumbersProvider>
  )
}
