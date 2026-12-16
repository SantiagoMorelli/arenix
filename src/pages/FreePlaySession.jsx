import { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useFreePlay } from '../hooks/useFreePlay'
import { getMyLeagues } from '../services/leagueService'
import { ChevronRight } from 'lucide-react'
import ScreenSkeleton from '../components/ScreenSkeleton'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import { useToast } from '../contexts/ToastContext'
import { useAuth } from '../contexts/AuthContext'
import { ConfirmModal } from '../components/ui-new'
import { calcOverallStandings } from '../lib/standings'
import { describeTeam } from '../lib/teamDisplay'
import FreePlayStatsScreen from '../components/FreePlayStatsScreen'
import SessionHeader from '../components/freeplay/SessionHeader'
import PlayersTab from '../components/freeplay/PlayersTab'
import TeamsTab from '../components/freeplay/TeamsTab'
import MatchesTab from '../components/freeplay/MatchesTab'
import AddPlayerModal from '../components/freeplay/AddPlayerModal'
import TeamModal from '../components/freeplay/TeamModal'
import EditSessionModal from '../components/freeplay/EditSessionModal'
import MatchStatsOverlay from '../components/freeplay/MatchStatsOverlay'
import ResumeMatchModal from '../components/freeplay/ResumeMatchModal'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { DESK } from '../lib/desktop'

// Rows that sit directly in the .screen flex column (banners, tabs): from md up
// they follow the same column as the header and body (DESK minus its padding).
const DESK_ROW = 'md:mx-auto md:w-full md:max-w-[728px] lg:w-[calc(100%-4rem)] lg:max-w-[1136px]'

export default function FreePlaySession() {
  const navigate = useNavigate()
  const location = useLocation()
  const { id }   = useParams()
  const { showError } = useToast()
  const { session: authSession } = useAuth()
  // Laptop: players, teams and matches side by side instead of one tab at a time.
  const isDesktop = useIsDesktop()

  const {
    session, loading, error, isAdmin,
    addPlayer, removePlayer,
    createTeam, updateTeam, deleteTeam,
    startGame, finishSession, deleteSession, updateSession, inviteLink,
  } = useFreePlay(id)

  // Tabs (matches first: playing is what a session is opened for)
  const [activeTab, setActiveTab] = useState(location.state?.tab || 'matches')

  // Chrome state
  const [confirmEnd,    setConfirmEnd]    = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [copied,        setCopied]        = useState(false)
  const [showSessionStats, setShowSessionStats] = useState(false)

  // Modals
  const [showAddPlayer,   setShowAddPlayer]   = useState(false)
  const [showTeamModal,   setShowTeamModal]   = useState(false)
  const [editingTeam,     setEditingTeam]     = useState(null)
  const [showEditSession, setShowEditSession] = useState(false)
  const [leagues,         setLeagues]         = useState([])

  // Match stats overlay
  const [selectedStatsMatch, setSelectedStatsMatch] = useState(null)

  // Player removal
  const [removingId, setRemovingId] = useState(null)

  // Match start state
  const [team1Id,          setTeam1Id]          = useState('')
  const [team2Id,          setTeam2Id]          = useState('')
  const [setsPerMatch,     setSetsPerMatch]      = useState(1)
  const [startingMatch,    setStartingMatch]     = useState(false)
  const [startError,       setStartError]        = useState('')
  const [confirmingResume, setConfirmingResume]  = useState(null)

  const isFinished = session?.status === 'finished'

  // Load leagues lazily when edit session modal opens
  useEffect(() => {
    if (!showEditSession) return
    if (leagues.length > 0) return
    getMyLeagues().then(setLeagues).catch(console.error)
  }, [showEditSession, leagues.length])

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const handleFinishSession = async () => {
    setConfirmEnd(false)
    try {
      await finishSession()
      setShowSessionStats(true)
    } catch (err) {
      console.error(err)
      showError(err, 'Failed to finish session')
    }
  }

  const handleDeleteSession = async () => {
    setConfirmDelete(false)
    try {
      await deleteSession()
      navigate('/free-play')
    } catch (err) {
      console.error(err)
      showError(err, 'Failed to delete session')
    }
  }

  const handleRemovePlayer = async (playerId) => {
    setRemovingId(playerId)
    try { await removePlayer(playerId) }
    finally { setRemovingId(null) }
  }

  const handleStartMatch = async () => {
    if (!team1Id || !team2Id || team1Id === team2Id) return
    setStartingMatch(true)
    setStartError('')
    try {
      const game = await startGame(team1Id, team2Id, setsPerMatch)
      navigate(`/free-play/${id}/match`, { state: { gameId: game.id, setsPerMatch, team1Id, team2Id } })
    } catch (err) {
      console.error(err)
      showError(err, 'Failed to start match')
      setStartError(err?.message || JSON.stringify(err) || 'Unknown error')
      setStartingMatch(false)
    }
  }

  const handleResumeMatch = (pendingGame) => {
    setConfirmingResume(pendingGame)
  }

  const handleConfirmResume = () => {
    const game = confirmingResume
    setConfirmingResume(null)
    navigate(`/free-play/${id}/match`, {
      state: {
        gameId:       game.id,
        team1Id:      game.team1Id,
        team2Id:      game.team2Id,
        setsPerMatch: game.setsPerMatch ?? 1,
      },
    })
  }

  if (loading) {
    return <ScreenSkeleton variant="tournament" />
  }

  if (error || !session) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-3 px-6 text-center">
        <div className="font-display text-[34px] leading-none">Session not found</div>
        <button onClick={() => navigate('/free-play')} className="h-11 text-[15px] text-accent font-semibold bg-transparent border-0 cursor-pointer">
          Back to free play
        </button>
      </div>
    )
  }

  const pendingGame = session.games.find(g => !g.played) || null

  // The viewer's own player and team (league players linked to an account).
  const viewerId   = authSession?.user?.id
  const myPlayerId = viewerId ? session.players.find(p => p.userId && p.userId === viewerId)?.id ?? null : null
  const myTeamId   = myPlayerId ? session.teams.find(t => (t.playerIds || []).includes(myPlayerId))?.id ?? null : null

  // Finished: the winners lead the screen, the full results are one tap away.
  let winners = null
  if (isFinished) {
    const played = session.games.filter(g => g.played).map(g => ({
      team1: g.team1Id, team2: g.team2Id, played: true,
      score1: g.setsPerMatch > 1 ? (g.sets || []).filter(s => s.winner === 1).length : (g.score1 ?? 0),
      score2: g.setsPerMatch > 1 ? (g.sets || []).filter(s => s.winner === 2).length : (g.score2 ?? 0),
    }))
    const top = played.length
      ? calcOverallStandings(session.teams || [], played, session.players || [], { tieBreakerMode: 'id', seedMap: {}, drawMap: {} })[0]
      : null
    const team = top && session.teams.find(t => t.id === top.id)
    if (team) winners = { info: describeTeam({ ...team, players: team.playerIds || [] }, session.players), row: top }
  }

  return (
    <div className="screen bg-bg text-text">

      {/* ── Header ── */}
      <SessionHeader
        session={session}
        isAdmin={isAdmin}
        isFinished={isFinished}
        onBack={() => navigate('/')}
        onEditSession={() => setShowEditSession(true)}
        onCopyLink={handleCopyLink}
        copied={copied}
        onConfirmEnd={() => setConfirmEnd(true)}
        onConfirmDelete={() => setConfirmDelete(true)}
      />

      {/* ── Finish / delete confirmations ── */}
      <ConfirmModal
        open={confirmEnd}
        title="Finish session?"
        message="The results are locked in and the final stats and awards open."
        confirmLabel="Finish"
        confirmVariant="accent"
        onConfirm={handleFinishSession}
        onCancel={() => setConfirmEnd(false)}
      />
      <ConfirmModal
        open={confirmDelete}
        title="Delete session?"
        message="Its players, teams and matches are removed. This can't be undone."
        confirmLabel="Delete"
        confirmVariant="error"
        onConfirm={handleDeleteSession}
        onCancel={() => setConfirmDelete(false)}
      />

      {/* ── Copied toast ── */}
      {copied && (
        <div className="fixed top-4 left-4 right-4 z-[60] md:left-auto md:right-6 md:top-6 md:w-[360px] pointer-events-none">
          <div className="bg-surface rounded-[18px] px-4 py-3 shadow-[0_8px_32px_rgba(0,0,0,0.35)]">
            <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-success">Done</div>
            <div className="text-[15px] font-semibold text-text">Invite link copied</div>
          </div>
        </div>
      )}

      {/* ── Finished: winners, opens the final stats ── */}
      {isFinished && (
        <button
          type="button"
          onClick={() => setShowSessionStats(true)}
          className={`mx-4 mb-4 w-[calc(100%-2rem)] shrink-0 rounded-[18px] bg-accent text-[#0F1923] border-0 px-[18px] pt-4 pb-3 flex flex-col gap-1 text-left cursor-pointer active:opacity-90 ${DESK_ROW}`}
        >
          <span className="text-[12px] font-bold tracking-[0.08em] uppercase">{winners ? 'Session winners' : 'Session complete'}</span>
          {winners ? (
            <>
              <span className="font-display text-[40px] leading-none">{winners.info.title}</span>
              <span className="text-[14px] font-semibold">
                {[winners.info.subtitle, `${winners.row.wins}–${winners.row.losses}`].filter(Boolean).join(' · ')}
              </span>
            </>
          ) : (
            <span className="font-display text-[34px] leading-none">No matches played</span>
          )}
          <span className="mt-2 pt-2 border-t border-[#0F1923]/20 flex items-center justify-between text-[15px] font-bold">
            Final stats and awards
            <ChevronRight size={20} className="shrink-0" />
          </span>
        </button>
      )}

      {/* ── Tabs nav ── */}
      <SegmentedTabs
        items={[
          { id: 'matches',  label: 'Matches' },
          { id: 'players',  label: 'Players' },
          { id: 'teams',    label: 'Teams' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
        className={`mx-4 mb-4 shrink-0 lg:hidden ${DESK_ROW}`}
      />

      {/* ── Body ── */}
      <div className="screen__body pb-10">
        {/* Phones and tablets: one tab at a time. Laptop: a two-column grid,
            matches on the left, player and team standings on the right
            (each tab component places itself with lg:col-/row- classes). */}
        <div className={`${DESK} lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-6 xl:gap-x-8 lg:gap-y-8 lg:items-start lg:pt-1`}>
        {(isDesktop || activeTab === 'players') && (
          <PlayersTab
            session={session}
            myPlayerId={myPlayerId}
            isFinished={isFinished}
            isAdmin={isAdmin}
            removingId={removingId}
            copied={copied}
            onOpenAdd={() => setShowAddPlayer(true)}
            onRemovePlayer={handleRemovePlayer}
            onCopyLink={handleCopyLink}
          />
        )}
        {(isDesktop || activeTab === 'teams') && (
          <TeamsTab
            session={session}
            myTeamId={myTeamId}
            isFinished={isFinished}
            isAdmin={isAdmin}
            onNewTeam={() => { setEditingTeam(null); setShowTeamModal(true) }}
            onEditTeam={(team) => { setEditingTeam(team); setShowTeamModal(true) }}
            onDeleteTeam={deleteTeam}
          />
        )}
        {(isDesktop || activeTab === 'matches') && (
          <MatchesTab
            session={session}
            myTeamId={myTeamId}
            isAdmin={isAdmin}
            startingMatch={startingMatch}
            startError={startError}
            onStartMatch={handleStartMatch}
            team1Id={team1Id}
            team2Id={team2Id}
            setTeam1Id={setTeam1Id}
            setTeam2Id={setTeam2Id}
            setsPerMatch={setsPerMatch}
            setSetsPerMatch={setSetsPerMatch}
            onMatchClick={g => setSelectedStatsMatch(g)}
            pendingGame={pendingGame}
            onResumeMatch={() => handleResumeMatch(pendingGame)}
          />
        )}
        </div>
      </div>

      {/* ── Modals ── */}
      {showAddPlayer && (
        <AddPlayerModal
          session={session}
          onAdd={addPlayer}
          onClose={() => setShowAddPlayer(false)}
        />
      )}

      {showTeamModal && (
        <TeamModal
          session={session}
          team={editingTeam}
          onSave={editingTeam
            ? (name, playerIds) => updateTeam(editingTeam.id, { name, playerIds })
            : (name, playerIds) => createTeam(name, playerIds)
          }
          onClose={() => setShowTeamModal(false)}
        />
      )}

      {showEditSession && (
        <EditSessionModal
          session={session}
          leagues={leagues}
          onSave={updateSession}
          onClose={() => setShowEditSession(false)}
        />
      )}

      {/* ── Resume Match Modal ── */}
      {confirmingResume && (
        <ResumeMatchModal
          game={confirmingResume}
          session={session}
          onConfirm={handleConfirmResume}
          onCancel={() => setConfirmingResume(null)}
        />
      )}

      {/* ── Match Stats Full-screen Overlay ── */}
      {selectedStatsMatch && (
        <MatchStatsOverlay
          match={selectedStatsMatch}
          session={session}
          onClose={() => setSelectedStatsMatch(null)}
        />
      )}

      {/* ── Session Stats Full-screen Overlay ── */}
      {showSessionStats && (
        <FreePlayStatsScreen
          session={session}
          onClose={() => setShowSessionStats(false)}
        />
      )}

    </div>
  )
}
