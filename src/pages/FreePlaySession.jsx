import { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useFreePlay } from '../hooks/useFreePlay'
import { getMyLeagues } from '../services/leagueService'
import { Trophy, ChevronRight } from 'lucide-react'
import ScreenSkeleton from '../components/ScreenSkeleton'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import { useToast } from '../contexts/ToastContext'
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
  // Laptop: players, teams and matches side by side instead of one tab at a time.
  const isDesktop = useIsDesktop()

  const {
    session, loading, error, isAdmin,
    addPlayer, removePlayer,
    createTeam, updateTeam, deleteTeam,
    startGame, finishSession, deleteSession, updateSession, inviteLink,
  } = useFreePlay(id)

  // Tabs
  const [activeTab, setActiveTab] = useState(location.state?.tab || 'players')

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
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-3">
        <div className="text-[20px] font-bold">Session not found</div>
        <button onClick={() => navigate('/free-play')} className="text-[15px] text-free font-semibold bg-transparent border-0 cursor-pointer">
          Back to free play
        </button>
      </div>
    )
  }

  const pendingGame = session.games.find(g => !g.played) || null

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

      {/* ── End confirm banner ── */}
      {confirmEnd && (
        <div className={`bg-error/10 mx-4 mb-3 rounded-[14px] px-4 py-3 flex items-center justify-between shrink-0 ${DESK_ROW}`}>
          <span className="text-[15px] font-bold text-error">End this session?</span>
          <div className="flex gap-3">
            <button onClick={() => setConfirmEnd(false)} className="text-[15px] font-semibold text-dim bg-transparent border-0 cursor-pointer">
              Cancel
            </button>
            <button onClick={handleFinishSession} className="text-[15px] font-bold text-white bg-error h-9 px-4 rounded-full border-0 cursor-pointer">
              Finish
            </button>
          </div>
        </div>
      )}

      {/* ── Delete confirm banner ── */}
      {confirmDelete && (
        <div className={`bg-error/10 mx-4 mb-3 rounded-[14px] px-4 py-3 flex items-center justify-between shrink-0 ${DESK_ROW}`}>
          <span className="text-[15px] font-bold text-error">Delete this session?</span>
          <div className="flex gap-3">
            <button onClick={() => setConfirmDelete(false)} className="text-[15px] font-semibold text-dim bg-transparent border-0 cursor-pointer">
              Cancel
            </button>
            <button onClick={handleDeleteSession} className="text-[15px] font-bold text-white bg-error h-9 px-4 rounded-full border-0 cursor-pointer">
              Delete
            </button>
          </div>
        </div>
      )}

      {/* ── Copied toast ── */}
      {copied && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-free text-white text-[14px] font-semibold px-4 py-2 rounded-full shadow-lg pointer-events-none">
          Link copied!
        </div>
      )}

      {/* ── Session Complete Banner ── */}
      {isFinished && (
        <button
          type="button"
          onClick={() => setShowSessionStats(true)}
          className={`mx-4 mb-3 w-[calc(100%-2rem)] min-h-[60px] rounded-[18px] bg-surface border-0 flex items-center gap-3 px-4 py-2.5 cursor-pointer text-left active:opacity-80 transition-opacity hover:bg-alt/60 ${DESK_ROW}`}
        >
          <span className="w-10 h-10 rounded-full bg-free/15 text-free flex items-center justify-center shrink-0">
            <Trophy size={20} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[16px] font-semibold text-text leading-tight">Session complete</span>
            <span className="block text-[14px] text-dim">See full stats and awards</span>
          </span>
          <ChevronRight size={18} className="text-dim shrink-0" />
        </button>
      )}

      {/* ── Tabs nav ── */}
      <SegmentedTabs
        items={[
          { id: 'players',  label: 'Players' },
          { id: 'teams',    label: 'Teams' },
          { id: 'matches',  label: 'Matches' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
        className={`mx-4 mb-3 shrink-0 lg:hidden ${DESK_ROW}`}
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
