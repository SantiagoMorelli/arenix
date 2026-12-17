import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useLeague } from '../hooks/useLeague'
import { useLeagueWithLogs } from '../hooks/useLeagueLogs'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { useAuth } from '../contexts/AuthContext'
import {
  saveMatchResult as supabaseSaveMatchResult,
  saveKnockoutRounds,
  updateTournamentPhase,
  advanceKnockoutAfterMatch,
  completeTournament,
  ensureTournamentCompleted,
  renameTeam,
  fetchMatchScorer,
  claimMatchScorer,
  deleteTournament,
  updateTieBreakerConfig,
  processTournamentElo
} from '../services/tournamentService'
import { createNotification, createNotificationsForLeagueMembers } from '../services/notificationService'
import { buildKnockout, buildFinalOnly, calcOverallStandings, findUnresolvedTies } from '../lib/tournament'
import { resolveScoringLevel } from '../lib/scoring'
import TournamentStatsScreen from '../components/TournamentStatsScreen'
import { ConfirmModal, AppSheet } from '../components/ui-new'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import { useToast } from '../contexts/ToastContext'
import TournamentHeader from '../components/tournament/TournamentHeader'
import StandingsTab from '../components/tournament/StandingsTab'
import MatchesTab from '../components/tournament/MatchesTab'
import StatsTab from '../components/tournament/StatsTab'
import MatchStatsOverlay from '../components/tournament/MatchStatsOverlay'
import StartMatchModal from '../components/tournament/StartMatchModal'
import ChampionCard from '../components/tournament/ChampionCard'
import ScorerConflictModal from '../components/tournament/ScorerConflictModal'
import YourNextMatchCard from '../components/tournament/YourNextMatchCard'
import CloseTournamentCard from '../components/tournament/CloseTournamentCard'
import UnsavedPointsCard from '../components/tournament/UnsavedPointsCard'
import TournamentMomentsCard from '../components/tournament/TournamentMomentsCard'
import { useDriveSettings } from '../hooks/useDriveSettings'
import { ensureTournamentFolders } from '../services/driveService'
import ScreenSkeleton from '../components/ScreenSkeleton'
import MarcadorGroups from '../components/tournament/MarcadorGroups'
import MarcadorMatches from '../components/tournament/MarcadorMatches'
import MarcadorPodium from '../components/tournament/MarcadorPodium'
import TieBreakerControls from '../components/standings/TieBreakerControls'
import { MarcadorSubHeader, MarcadorRow, MarcadorLabel, MarcadorEmpty } from '../components/Marcador'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { getPodiumTeams } from '../lib/leagueInsights'
import { getAllMatches } from '../lib/tournament'
import StatsLoading from '../components/StatsLoading'

// Page column on laptops. The tab components carry their own px-4, so the
// column only adds lg:px-4 to line up with the header (lg:px-8).
const DESK_COLUMN = 'w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-4'

export default function TournamentDetail() {
  const navigate    = useNavigate()
  const { id, tid } = useParams()
  const location    = useLocation()
  // Phone: two tabs, 'groups' and 'matches', plus 'stats' behind a row.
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
  const [matchesSubTab, setMatchesSubTab] = useState(location.state?.subTab)
  const { showError, showSuccess, showToast } = useToast()
  const isDesktop = useIsDesktop()

  const { league, loading, refetch } = useLeague(id)
  const { canScore, canManage, isAdmin } = useLeagueRole(id)
  const { session, profile } = useAuth()
  const tournament    = league?.tournaments?.find(t => t.id === tid) || null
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
  const [showTournamentStats, setShowTournamentStats] = useState(
    () => Boolean(location.state?.showStats),
  )
  const [selectedStatsMatch,  setSelectedStatsMatch]  = useState(null)
  // A link from the league's Records opens straight on that match's details,
  // once, as soon as the tournament is loaded.
  const openMatchId = location.state?.openMatchId || null
  const [openedMatchId, setOpenedMatchId] = useState(null)
  if (openMatchId && tournament && openedMatchId !== openMatchId) {
    setOpenedMatchId(openMatchId)
    const linked = getAllMatches(tournament).find(m => m.id === openMatchId)
    if (linked?.played) setSelectedStatsMatch(linked)
  }

  // ── Point logs: the league loads without them; only the views that read
  //    them (stats tab, final standings & awards, match details, the story
  //    export) fetch this tournament's logs. Groups and matches don't. ──
  const needLogs = !!tournament && (showTournamentStats || !!selectedStatsMatch || activeTab === 'stats')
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
  const [savingScore,     setSavingScore]     = useState(false)
  const [isGeneratingKnockout, setIsGeneratingKnockout] = useState(false)

  // ── Tie-breaker state (shared across all tournament tabs, persisted to DB) ──
  const DEFAULT_TB = { tieBreakerMode: 'id', seedMap: {}, drawMap: {} }
  const [tbOptions, setTbOptions] = useState(
    () => tournament?.tieBreakerConfig ?? DEFAULT_TB
  )
  // Keep a ref so the debounce effect always has the latest tid without re-running
  const tbDebounceRef = useRef(null)
  useEffect(() => {
    if (!tid) return
    clearTimeout(tbDebounceRef.current)
    tbDebounceRef.current = setTimeout(() => {
      updateTieBreakerConfig(tid, tbOptions).catch(err =>
        console.error('Failed to save tie-breaker config:', err)
      )
    }, 500)
    return () => clearTimeout(tbDebounceRef.current)
  }, [tbOptions, tid])

  // Guard against stale nav state opening the stats overlay on a non-completed tournament.
  useEffect(() => {
    if (
      location.state?.showStats &&
      tournament &&
      tournament.status !== 'completed'
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- closes stats opened by stale navigation state
      setShowTournamentStats(false)
    }
  }, [location.state?.showStats, tournament])

  // Switching tabs keeps the cards above in place but brings the tab bar back
  // to the top, so the new tab never opens scrolled halfway down.
  const bodyRef = useRef(null)
  const tabsAnchorRef = useRef(null)
  useEffect(() => {
    const body = bodyRef.current
    const anchor = tabsAnchorRef.current
    if (!body) return
    // Phone views have no tab bar: each one opens at the top.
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

  const handleStartMatchClick = (match) => {
    setSelectedMatch(match)
    setShowScoreForm(false)
    setManualScore1('0')
    setManualScore2('0')
  }

  const handleCloseModal = () => {
    setSelectedMatch(null)
    setShowScoreForm(false)
  }

  const handlePlayLive = async () => {
    setCheckingScorer(true)
    const info = await fetchMatchScorer(selectedMatch.id)
    setCheckingScorer(false)
    if (info && !info.played && info.scorerUserId && info.scorerUserId !== profile?.id) {
      setConflictScorer({ name: info.scorerName || 'Someone' })
      return
    }
    claimMatchScorer(selectedMatch.id, profile?.id)
    navigate(`/league/${id}/tournament/${tid}/match/${selectedMatch.id}`, {
      state: { tab: 'matches', subTab: subTabForMatch(selectedMatch) },
    })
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

      const team1 = tournament.teams?.find(t => t.id === selectedMatch.team1)
      const team2 = tournament.teams?.find(t => t.id === selectedMatch.team2)
      const t1Name = team1?.name || 'Team 1'
      const t2Name = team2?.name || 'Team 2'
      const playerUserIds = [
        ...(team1?.players || []),
        ...(team2?.players || []),
      ]
        .map(pid => leaguePlayers.find(p => p.id === pid)?.userId)
        .filter(Boolean)
      const uniqueUserIds = [...new Set(playerUserIds)]
      await Promise.all(
        uniqueUserIds.map(userId => {
          const myTeam = (team1?.players || []).includes(
            leaguePlayers.find(p => p.userId === userId)?.id
          ) ? team1 : team2
          const won = myTeam?.id === winnerId
          return createNotification(
            userId,
            'match_result',
            won ? 'You won!' : 'Match result',
            `${t1Name} ${s1} – ${s2} ${t2Name}`,
            { matchId: selectedMatch.id, tournamentId: tid, leagueId: id },
          )
        })
      )

      if (tournament.knockout) {
        await advanceKnockoutAfterMatch(selectedMatch.id, winnerId, tournament.knockout)
        const isFinal = tournament.knockout.rounds.some(
          r => r.id === 'final' && r.matches.some(m => m.id === selectedMatch.id)
        )
        if (isFinal) {
          const runnerUpId = selectedMatch.team1 === winnerId ? selectedMatch.team2 : selectedMatch.team1
          await completeTournament(tid, winnerId, runnerUpId)
          await createNotificationsForLeagueMembers(
            id,
            'tournament_finished',
            'Tournament finished',
            `${tournament.name} has ended`,
            { leagueId: id, tournamentId: tid },
          )
        }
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
    // Flush any pending debounced save so the DB is up-to-date before we read it back
    clearTimeout(tbDebounceRef.current)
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
  const isDone = tournament.status === 'completed'
  const hasPodium = !!getPodiumTeams(tournament)?.firstTeamId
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
    <div className="screen bg-bg text-text">

      {/* ── Tournament Stats Full-screen Overlay ── */}
      {showTournamentStats && (
        <TournamentStatsScreen
          tournament={logTournament || tournament}
          league={logLeague || league}
          loading={!logTournament}
          leaguePlayers={leaguePlayers}
          onClose={() => setShowTournamentStats(false)}
          tbOptions={tbOptions}
          onTbOptionsChange={setTbOptions}
          isAdmin={isAdmin && !isGuest}
        />
      )}

      {/* ── Match Stats Full-screen Overlay ── */}
      {selectedStatsMatch && (
        <MatchStatsOverlay
          match={statsMatch}
          loading={!logTournament}
          tournament={tournament}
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
              admin cards, one orange card on top (champions, or your next
              match), then standings and matches side by side; Stats is the
              second view. Same state and handlers as the phone layout. ── */
        <main ref={bodyRef} className="screen__body pb-10 relative">
          <div className={DESK_COLUMN}>
            {(canScore || isAdmin) && !isGuest && (
              <UnsavedPointsCard
                tournament={tournament}
                players={leaguePlayers}
                onRecovered={refetch}
              />
            )}
            {tournament.status === 'completed' && (
              <ChampionCard
                tournament={tournament}
                players={leaguePlayers}
                onOpenResults={() => setShowTournamentStats(true)}
              />
            )}
            {isAdmin && !isGuest && (
              <CloseTournamentCard
                tournament={tournament}
                onClose={handleCloseTournament}
                closing={closingTournament}
              />
            )}
            {tournament.status !== 'completed' && tournament.phase !== 'setup' && (
              <YourNextMatchCard
                tournament={tournament}
                players={leaguePlayers}
                myTeamId={myTeamId}
                onOpen={m => {
                  setMatchesSubTab(subTabForMatch(m) || (tournament.groups?.length ? undefined : 'all'))
                  setActiveTab('matches')
                }}
              />
            )}

            <div ref={tabsAnchorRef} />
            {tournament.phase !== 'setup' && (
              <SegmentedTabs
                className="mx-4 mb-6 w-[300px]"
                items={[
                  { id: 'overview', label: 'Standings & matches' },
                  { id: 'stats',    label: 'Stats' },
                ]}
                active={activeTab === 'stats' ? 'stats' : 'overview'}
                onChange={tab => setActiveTab(tab === 'stats' ? 'stats' : 'standings')}
              />
            )}

            {activeTab === 'stats' && tournament.phase !== 'setup' ? (
              logTournament ? (
                <StatsTab
                  tournament={logTournament}
                  players={leaguePlayers}
                  scoringLevel={scoringLevel}
                />
              ) : <StatsLoading />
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
                  />
                </section>
                <section className="min-w-0">
                  <MarcadorLabel className="text-dim px-4 mb-3">Matches</MarcadorLabel>
                  <MatchesTab
                    key={matchesSubTab || 'default'}
                    tournament={tournament}
                    onStartMatch={handleStartMatchClick}
                    onMatchClick={m => setSelectedStatsMatch(m)}
                    canScore={canScore && !isLocked}
                    players={leaguePlayers}
                    initialSubTab={matchesSubTab}
                    myTeamId={myTeamId}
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
        {phoneTab === 'stats' ? (
          <>
            <MarcadorSubHeader backLabel="Back" title="Stats" onBack={() => setActiveTab('groups')} />
            {logTournament ? (
              <StatsTab
                tournament={logTournament}
                players={leaguePlayers}
                scoringLevel={scoringLevel}
              />
            ) : <StatsLoading />}
          </>
        ) : (
          <>
            {/* ── This phone kept points of a finished match (QR hand-off) ── */}
            {(canScore || isAdmin) && !isGuest && (
              <UnsavedPointsCard
                tournament={tournament}
                players={leaguePlayers}
                onRecovered={refetch}
              />
            )}

            {/* ── Champions + podium (finished tournament); the card opens
                  the final standings and awards ── */}
            {isDone && (
              <MarcadorPodium
                tournament={tournament}
                players={leaguePlayers}
                onOpenResults={() => setShowTournamentStats(true)}
              />
            )}

            {/* ── Final played, Elo not done yet: the close button for admins,
                  under the champions once the tournament is finished ── */}
            {isAdmin && !isGuest && (
              <CloseTournamentCard
                tournament={tournament}
                onClose={handleCloseTournament}
                closing={closingTournament}
              />
            )}

            {notStarted ? (
              <div className="px-4 mb-6">
                <MarcadorEmpty title="Not started yet" text="Groups and matches show up here once the tournament starts." />
              </div>
            ) : (
              <>
                {/* ── Groups / Matches: stay pinned while the page scrolls ── */}
                <div ref={tabsAnchorRef} />
                <div className="sticky top-0 z-20 bg-bg pt-1 pb-4">
                  <SegmentedTabs
                    className="mx-4"
                    items={[
                      { id: 'groups',  label: tournament.groups?.length ? 'Groups' : 'Standings' },
                      { id: 'matches', label: 'Matches' },
                    ]}
                    active={phoneTab}
                    onChange={setActiveTab}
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
                    advancing={isGeneratingKnockout}
                    view={tableView}
                    onViewChange={setTableView}
                  />
                )}
                {phoneTab === 'matches' && (
                  <MarcadorMatches
                    tournament={tournament}
                    players={leaguePlayers}
                    myTeamId={myTeamId}
                    canScore={canScore && !isLocked && !isGuest}
                    onStartMatch={handleStartMatchClick}
                    onMatchClick={m => setSelectedStatsMatch(m)}
                  />
                )}
              </>
            )}

            {/* ── One row for what's left: live stats while it runs; once
                  finished the champions card opens the full results (awards
                  and records included), so the row only stays when there is
                  no champions card ── */}
            {tournament.phase !== 'setup' && (!isDone || !hasPodium) && (
              <div className="px-4 mt-2 flex flex-col border-b border-line">
                {isDone
                  ? <MarcadorRow label="Final standings & awards" onClick={() => setShowTournamentStats(true)} />
                  : <MarcadorRow label="Stats" aside="Awards and records" onClick={() => setActiveTab('stats')} />}
              </div>
            )}

            {/* ── Uploads that don't belong to a match (Drive folders on) ── */}
            {!isGuest && tournament.phase !== 'setup' && (
              <div className="mt-6">
                <TournamentMomentsCard tournament={tournament} leaguePlayers={leaguePlayers} drive={drive} />
              </div>
            )}
          </>
        )}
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
          onGoBack={() => setConflictScorer(null)}
          onContinue={() => {
            claimMatchScorer(selectedMatch.id, profile?.id)
            setConflictScorer(null)
            navigate(`/league/${id}/tournament/${tid}/match/${selectedMatch.id}`, {
              state: { tab: 'matches', subTab: subTabForMatch(selectedMatch) },
            })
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
  )
}
