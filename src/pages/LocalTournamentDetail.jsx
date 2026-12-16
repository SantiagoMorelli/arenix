/**
 * LocalTournamentDetail — /local/:tid
 *
 * The orchestrator for a device-only tournament. Deliberately thinner than
 * TournamentDetail: there is no scorer lock to claim, no notifications to fan
 * out, no Elo to process and no league to navigate back to. What remains is the
 * tournament itself, rendered through the same StandingsTab / MatchesTab /
 * StatsTab the league flow uses.
 */
import { useState, useRef, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Download, WifiOff, Trophy } from 'lucide-react'
import { useLocalTournament } from '../hooks/useLocalTournament'
import {
  saveLocalKnockout,
  updateLocalTieBreakerConfig,
  renameLocalTeam,
  completeLocalTournament,
  exportLocalTournament,
} from '../services/localTournamentService'
import { buildKnockout, buildFinalOnly } from '../lib/tournament'
import { resolveScoringLevel } from '../lib/scoring'
import { ConfirmModal } from '../components/ui-new'
import ScreenSkeleton from '../components/ScreenSkeleton'
import { BigButton } from '../components/mixto/MixtoParts'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import StandingsTab from '../components/tournament/StandingsTab'
import MatchesTab from '../components/tournament/MatchesTab'
import StatsTab from '../components/tournament/StatsTab'
import TournamentStatsScreen from '../components/TournamentStatsScreen'
import StatusBadge from '../components/tournament/StatusBadge'
import MatchStatsOverlay from '../components/tournament/MatchStatsOverlay'
import { useToast } from '../contexts/ToastContext'
import { DESK } from '../lib/desktop'

// The tab bar is a block in the header: from md up it follows the DESK column
// (DESK minus its padding), so it lines up with the title and the tab content.
const DESK_ROW = 'md:mx-auto md:w-full md:max-w-[728px] lg:w-[calc(100%-4rem)] lg:max-w-[1136px]'
// Body column: the tab components bring their own px-4, so lg:px-4 here makes
// 32px in total, the same as the header's lg:px-8.
const DESK_COLUMN = 'w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-4'

export default function LocalTournamentDetail() {
  const navigate = useNavigate()
  const { tid }  = useParams()
  const { showError, showSuccess } = useToast()

  const { tournament, players, loading, apply } = useLocalTournament(tid)

  const [activeTab, setActiveTab] = useState('standings')
  const [showStats, setShowStats] = useState(false)
  const [statsMatch, setStatsMatch] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [confirm, setConfirm] = useState(null)

  // null = untouched this session, so fall back to what was stored. Derived
  // rather than seeded from an effect, which would cascade a render.
  const [tbEdits, setTbEdits] = useState(null)
  const tbOptions = tbEdits ?? tournament?.tieBreakerConfig ?? null

  // Persist tie-breaker choices, debounced — the user drags seeds around and we
  // do not want a write per frame.
  const tbTimer = useRef(null)
  useEffect(() => {
    if (!tid || tbEdits === null) return
    clearTimeout(tbTimer.current)
    tbTimer.current = setTimeout(() => {
      updateLocalTieBreakerConfig(tid, tbEdits).catch(() => {})
    }, 500)
    return () => clearTimeout(tbTimer.current)
  }, [tbEdits, tid])

  if (loading) {
    return (
      <ScreenSkeleton variant="tournament" />
    )
  }

  if (!tournament) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2 px-6 text-center">
        <div className="text-[22px] font-bold">Tournament not found</div>
        <div className="text-[13px] text-dim">
          It is not stored on this device. Local tournaments do not follow you
          between phones or browsers.
        </div>
        <button
          onClick={() => navigate('/local')}
          className="mt-4 text-[13px] text-accent font-semibold bg-transparent border-0 cursor-pointer"
        >
          ← Local tournaments
        </button>
      </div>
    )
  }

  const scoringLevel = resolveScoringLevel(tournament, null)

  // ── Handlers ─────────────────────────────────────────────────────────────
  // MatchesTab and KnockoutResults split these two deliberately: onStartMatch
  // only fires for a match that has not been played, onMatchClick only for one
  // that has. Wiring both to the live screen would reopen match setup on a
  // finished game and let it be scored a second time.
  const handleStartMatch = (match) => {
    if (match?.played) { setStatsMatch(match); return }
    navigate(`/local/${tid}/match/${match.id}`)
  }

  const handleMatchClick = (match) => setStatsMatch(match)

  const handleRenameTeam = async (teamId, newName) => {
    try {
      apply(await renameLocalTeam(tid, teamId, newName))
    } catch (err) {
      showError(err, 'Could not rename the team')
    }
  }

  const handleGenerateKnockout = async (rowsOrEvent) => {
    if (generating) return
    setGenerating(true)
    try {
      // Flush the debounced tie-breaker write so the bracket is seeded from
      // what the user actually sees.
      clearTimeout(tbTimer.current)
      if (tbEdits) await updateLocalTieBreakerConfig(tid, tbEdits)

      const hasGroups = (tournament.groups || []).length > 0
      const knockout = hasGroups
        ? buildKnockout(tournament.groups, tbOptions)
        : buildFinalOnly(Array.isArray(rowsOrEvent) ? rowsOrEvent : [])

      apply(await saveLocalKnockout(tid, knockout.rounds))
    } catch (err) {
      showError(err, 'Could not generate the knockout')
    } finally {
      setGenerating(false)
    }
  }

  const handleFinish = () => setConfirm({
    title: 'Finish tournament?',
    message: 'Standings are locked in as final. You can still export the results afterwards.',
    confirmLabel: 'Finish',
    variant: 'accent',
    onConfirm: async () => {
      setConfirm(null)
      try {
        apply(await completeLocalTournament(tid))
      } catch (err) {
        showError(err, 'Could not finish the tournament')
      }
    },
  })

  const handleExport = async () => {
    try {
      const { filename, json } = await exportLocalTournament(tid)
      const blob = new Blob([json], { type: 'application/json' })
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      showSuccess('Backup saved')
    } catch (err) {
      showError(err, 'Could not export the tournament')
    }
  }

  const isCompleted = tournament.status === 'completed'

  return (
    <div className="screen bg-bg text-text">
      {/* ── Header ── */}
      <div className="screen__top">
        <div className={`px-4 pt-1 pb-3 ${DESK}`}>
          <div className="flex items-center justify-between h-11">
            <button
              onClick={() => navigate('/local')}
              aria-label="Back"
              className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text"
            >
              <ChevronLeft size={26} strokeWidth={2} />
            </button>
            <button
              onClick={handleExport}
              aria-label="Export backup"
              className="w-10 h-10 -mr-2 flex items-center justify-center rounded-full cursor-pointer bg-transparent border-0 text-text hover:bg-alt/60"
            >
              <Download size={21} />
            </button>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[14px] font-medium text-dim">
            <WifiOff size={14} /> Local · this phone only
          </div>
          <div className="flex items-center justify-between gap-3">
            <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text break-words min-w-0 lg:text-[34px]">
              {tournament.name}
            </h1>
            <StatusBadge tournament={tournament} />
          </div>
        </div>

        <SegmentedTabs
          className={`mx-4 mb-4 ${DESK_ROW}`}
          items={[
            { id: 'standings', label: 'Standings' },
            { id: 'matches',   label: 'Matches'   },
            { id: 'stats',     label: 'Stats'     },
          ]}
          active={activeTab}
          onChange={setActiveTab}
        />
      </div>

      <main className="screen__body">
        {/* Wide column for the tab content; the tab components lay themselves out inside it. */}
        <div className={DESK_COLUMN}>
        {activeTab === 'standings' && (
          <StandingsTab
            tournament={tournament}
            players={players}
            canManage
            isAdmin
            tbOptions={tbOptions}
            onTbOptionsChange={setTbEdits}
            onGenerateKnockout={handleGenerateKnockout}
            isGeneratingKnockout={generating}
            onRenameTeam={handleRenameTeam}
            onMatchClick={handleMatchClick}
          />
        )}

        {activeTab === 'matches' && (
          <MatchesTab
            tournament={tournament}
            players={players}
            canScore
            onStartMatch={handleStartMatch}
            onMatchClick={handleMatchClick}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            tournament={tournament}
            players={players}
            scoringLevel={scoringLevel}
          />
        )}

        <div className="px-4 py-6 flex flex-col gap-2 max-w-[430px] mx-auto w-full">
          {isCompleted ? (
            <BigButton onClick={() => setShowStats(true)}>
              <span className="inline-flex items-center justify-center gap-2"><Trophy size={18} /> View results</span>
            </BigButton>
          ) : (
            <BigButton variant="soft" onClick={handleFinish}>
              Finish tournament
            </BigButton>
          )}
          <div className="text-[13px] text-dim text-center leading-snug px-2">
            Stored in this browser only. Export a backup if you want to keep it.
          </div>
        </div>
        </div>
      </main>

      {statsMatch && (
        <MatchStatsOverlay
          match={statsMatch}
          tournament={tournament}
          leaguePlayers={players}
          scoringLevel={scoringLevel}
          navigate={navigate}
          tournamentId={tid}
          // Editing a finished match needs local reopen/quick-edit backends that
          // do not exist yet, and on a knockout it has to unwind the bracket.
          // Read-only until that is built, rather than offering a broken menu.
          isAdmin={false}
          onClose={() => setStatsMatch(null)}
          onSaved={() => setStatsMatch(null)}
        />
      )}

      {showStats && (
        <TournamentStatsScreen
          tournament={tournament}
          league={null}
          leaguePlayers={players}
          tbOptions={tbOptions}
          onTbOptionsChange={setTbEdits}
          isAdmin
          onClose={() => setShowStats(false)}
        />
      )}

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        confirmVariant={confirm?.variant || 'error'}
        onConfirm={confirm?.onConfirm}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}
