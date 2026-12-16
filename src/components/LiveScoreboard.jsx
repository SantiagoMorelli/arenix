import { useState, lazy, Suspense } from 'react'
import {
  Target, Zap, Shield, Hand, X, Volleyball, HelpCircle, User,
  Undo2, MoreHorizontal, QrCode, BatteryLow, ArrowLeftRight, ChevronUp,
  ChevronRight, Check, Flag, LogOut,
} from 'lucide-react'
import { Sheet } from './mixto/MixtoParts'
import MatchFinishedScreen from './MatchFinishedScreen'
import { ERROR_SUBTYPES } from '../hooks/liveGame/pointTypes'
import { teamServeOrder, isSetUnplayed, changeServerRoster } from '../hooks/liveGame/serveRotation'
import { describeTeamById } from '../lib/teamDisplay'
const QRExportModal = lazy(() => import('./QRExportModal'))
import { useBattery } from '../hooks/useBattery'
import { useWakeLock } from '../hooks/useWakeLock'
import { useBackGuard } from '../hooks/useBackGuard'

// Lucide icon lookup for point types and error subtypes (action-based)
const POINT_TYPE_ICON = { ace: Target, spike: Zap, block: Shield, tip: Hand, error: X }
const ERROR_SUBTYPE_ICON = { spike: Zap, tip: Hand, serve: Volleyball, other: HelpCircle }

// What Undo would take back right now: a point, or the referee's last
// correction (serve change or side switch).
const undoLabelFor = (entry) => (
  entry?.serveCorrection ? 'Undo serve change'
    : entry?.sideSwitch ? 'Undo side switch'
    : 'Undo last point'
)

/**
 * LiveScoreboard — in-game scoreboard, overlays, and match log.
 *
 * Extracted from LiveMatch.jsx so Free Play can reuse the exact same UI.
 * All scoring logic lives in useLiveGame (unchanged).
 *
 * Props:
 *   live                 — useLiveGame return value
 *   teams                — [{ id, name, players: [playerId, ...] }]
 *   players              — [{ id, name }]
 *   setsPerMatch         — 1 or 3
 *   activeMatchId        — id of the match being scored (enables GameStats Save)
 *   accent               — 'accent' | 'free'  (palette switch)
 *   onSaveResult         — (matchId, s1_sets, s2_sets, winnerTeamId, log, sets) => Promise
 *   onRequestBack        — called when user taps End + reset (tournament navigates back)
 *   isSaving             — bool
 *   enableQR             — show QR export button + overflow menu
 *   getQRPayload         — () => payload for QRExportModal
 *   onQRExportOpen       — () => void  called when the QR export modal opens (upload the log)
 *   onQRExportDone       — (onClose) => void  called when user taps Done on QR export modal
 *   enableBattery        — show low-battery banner (tournament only)
 *   onLeave              — leave the match screen on purpose (called from the
 *                          "Leave the match?" sheet). Should navigate with
 *                          { replace: true }. Falls back to history.go(-2).
 */
export default function LiveScoreboard(props) {
  const { live, accent = 'accent', onLeave } = props
  const [showLeave, setShowLeave] = useState(false)

  // Browser back (Chrome arrow, Android back, iOS swipe) asks first instead
  // of leaving the match. Active for as long as the scoreboard is on screen.
  const guard = useBackGuard(true, () => setShowLeave(true))

  // Undo from the sheet only when no point dialog is half-way through.
  const canUndo = live.history.length > 0
    && !live.pendingPoint
    && !live.pendingErrorSubtype
    && !live.pendingPlayerSelect
    && !live.pendingSideChange
    && !live.pendingEnd

  const keepScoring = () => setShowLeave(false)

  const lastLog = live.log?.length ? live.log[live.log.length - 1] : null
  const undoLabel = undoLabelFor(lastLog)

  const undoFromSheet = () => {
    live.confirmUndo()
    setShowLeave(false)
  }

  const leave = () => {
    setShowLeave(false)
    guard.release()
    if (onLeave) onLeave()
    else window.history.go(-2) // guard entry + the match entry itself
  }

  return (
    <>
      <ScoreboardView {...props} />
      <Sheet open={showLeave} title="Leave the match?" onClose={keepScoring}>
        <p className="m-0 -mt-2 mb-5 text-[16px] text-dim leading-snug">
          The score stays saved on this phone, so you can resume it later.
        </p>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={keepScoring}
            className={`w-full h-14 rounded-[16px] ${accent === 'free' ? 'bg-free' : 'bg-accent'} text-white text-[17px] font-bold border-0 cursor-pointer active:opacity-90 hover:opacity-90`}
          >
            Keep scoring
          </button>
          {canUndo && (
            <button
              type="button"
              onClick={undoFromSheet}
              className="w-full h-14 rounded-[16px] bg-surface text-text text-[17px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 active:bg-alt hover:bg-alt"
            >
              <Undo2 size={20} /> {undoLabel}
            </button>
          )}
          <button
            type="button"
            onClick={leave}
            className="w-full h-14 rounded-[16px] bg-surface text-error text-[17px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 active:bg-alt hover:bg-alt"
          >
            <LogOut size={20} /> Leave match
          </button>
        </div>
      </Sheet>
    </>
  )
}

function ScoreboardView({
  live,
  teams,
  players,
  setsPerMatch = 1,
  activeMatchId,
  accent = 'accent',
  onSaveResult,
  onRequestBack,
  isSaving = false,
  enableQR = false,
  getQRPayload = null,
  onQRExportOpen = null,
  onQRExportDone = null,
  enableBattery = false,
}) {
  // ── Palette ──────────────────────────────────────────────────────────────
  // Tailwind tokens: text-accent/bg-accent/border-accent vs text-free/bg-free/border-free.
  // Both colors are first-class theme tokens (see src/index.css).
  const C = accent === 'free'
    ? {
        text:        'text-free',
        bg:          'bg-free',
        bg10:        'bg-free/10',
        bg15:        'bg-free/15',
        border:      'border-free',
        border30:    'border-free/30',
        border40:    'border-free/40',
        shadow:      'shadow-[0_0_10px_rgba(var(--c-free),0.8)]',
      }
    : {
        text:        'text-accent',
        bg:          'bg-accent',
        bg10:        'bg-accent/10',
        bg15:        'bg-accent/15',
        border:      'border-accent',
        border30:    'border-accent/30',
        border40:    'border-accent/40',
        shadow:      'shadow-[0_0_10px_rgba(var(--c-accent),0.8)]',
      }

  // ── Team identity palettes — fixed regardless of accent/mode ─────────────
  // Team 1 is always orange, Team 2 is always teal.
  const T1 = {
    text:   'text-accent',
    bg:     'bg-accent',
    bg10:   'bg-accent/10',
    border: 'border-accent',
    shadow: 'shadow-[0_0_10px_rgba(var(--c-accent),0.8)]',
  }
  const T2 = {
    text:   'text-free',
    bg:     'bg-free',
    bg10:   'bg-free/10',
    border: 'border-free',
    shadow: 'shadow-[0_0_10px_rgba(var(--c-free),0.8)]',
  }

  // ── Battery (only when enabled) ──────────────────────────────────────────
  const battery = useBattery()
  useWakeLock()
  const [batteryBannerDismissed, setBatteryBannerDismissed] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showQRExport, setShowQRExport] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const [showChangeServer, setShowChangeServer] = useState(false)
  const [showSwitchSides, setShowSwitchSides] = useState(false)
  const isBatteryLow = enableBattery && battery.supported && !battery.charging && battery.level < 0.20

  // Teams go by their players' names (lib/teamDisplay). The panels already
  // list the players, so their heading only shows a name the admin chose.
  const t1Info = describeTeamById(teams, live.team1Id, players)
  const t2Info = describeTeamById(teams, live.team2Id, players)
  const t1Name = t1Info.text
  const t2Name = t2Info.text
  const showPanelHeads = !!(t1Info.subtitle || t2Info.subtitle)

  const getTeamPlayerNames = (teamId) => {
    const team = teams.find(tm => tm.id === teamId)
    if (!team) return []
    const ids = team.players?.length > 0
      ? team.players
      : [team.player1, team.player2].filter(Boolean)
    return ids.map(pid => (players || []).find(p => p.id === pid)?.name || '?')
  }

  // ── End-match confirm ────────────────────────────────────────────────────
  if (live.pendingEnd) {
    return (
      <div className="absolute inset-0 z-50 bg-bg flex flex-col px-5 pt-[max(48px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] lg:justify-center">
        <div className="flex-1 flex flex-col justify-center max-w-[440px] w-full mx-auto lg:flex-initial">
          <span className="w-14 h-14 rounded-[16px] bg-error/15 text-error flex items-center justify-center mb-4">
            <Flag size={26} />
          </span>
          <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight">End match early?</h1>
          <p className="m-0 mt-2 text-[16px] text-dim leading-snug">
            The current score will be recorded as the final result.
          </p>
        </div>
        <div className="flex gap-2 max-w-[440px] w-full mx-auto lg:mt-10">
          <button type="button" onClick={live.cancelEnd} className="flex-1 h-14 rounded-[16px] bg-surface text-text text-[17px] font-semibold border-0 cursor-pointer hover:bg-alt">
            Cancel
          </button>
          <button type="button" onClick={live.confirmEnd} className="flex-1 h-14 rounded-[16px] bg-error text-white text-[17px] font-bold border-0 cursor-pointer hover:opacity-90">
            End match
          </button>
        </div>
      </div>
    )
  }

  // ── Point type dialog (L3 only) ──────────────────────────────────────────
  if (live.scoringLevel >= 3 && live.pendingPoint) {
    const ptTeamName = live.pendingPoint.teamNum === 1 ? t1Name : t2Name
    const ptTeamC = live.pendingPoint.teamNum === 1 ? T1 : T2
    return (
      <PickOverlay
        eyebrow="How was the point won?"
        title={`Point for ${ptTeamName}`}
        titleClass={ptTeamC.text}
        onCancel={() => live.setPendingPoint(null)}
      >
        {live.POINT_TYPES.filter(pt => pt.id !== 'ace' || live.pendingPoint?.teamNum === live.serverTeam).map(pt => (
          <PickRow
            key={pt.id}
            icon={POINT_TYPE_ICON[pt.id] || Zap}
            iconClass={pt.id === 'error' ? 'bg-error/15 text-error' : `${ptTeamC.bg10} ${ptTeamC.text}`}
            label={pt.label}
            desc={pt.desc}
            onClick={() => live.confirmPointType(pt.id)}
          />
        ))}
      </PickOverlay>
    )
  }

  // ── Error subtype dialog (L3 only) ──────────────────────────────────────
  if (live.scoringLevel >= 3 && live.pendingErrorSubtype) {
    // The team that made the error is the rival of the scoring team.
    const erroringTeam = live.pendingErrorSubtype.teamNum === 1 ? 2 : 1
    // Only show "Serve" if the erroring team was actually serving this point.
    const rivalWasServing = live.currentServer.team === erroringTeam
    const visibleSubtypes = ERROR_SUBTYPES.filter(es => es.id !== 'serve' || rivalWasServing)
    return (
      <PickOverlay
        eyebrow="What caused the error?"
        title="Rival error"
        titleClass="text-error"
        onCancel={live.cancelErrorSubtype}
      >
        {visibleSubtypes.map(es => (
          <PickRow
            key={es.id}
            icon={ERROR_SUBTYPE_ICON[es.id] || HelpCircle}
            iconClass="bg-error/15 text-error"
            label={es.label}
            desc={es.desc}
            onClick={() => live.confirmErrorSubtype(es.id)}
          />
        ))}
      </PickOverlay>
    )
  }

  // ── Player select dialog ─────────────────────────────────────────────────
  if (live.pendingPlayerSelect) {
    const isError = live.pendingPlayerSelect.ptId === 'error'
    const isL2Picker = live.pendingPlayerSelect.ptId === null
    const teamNum = isError ? (live.pendingPlayerSelect.teamNum === 1 ? 2 : 1) : live.pendingPlayerSelect.teamNum
    const scoringTeamC = live.pendingPlayerSelect.teamNum === 1 ? T1 : T2
    const roster = live.serveRotation.filter(r => r.team === teamNum)
    return (
      <PickOverlay
        eyebrow={isL2Picker ? 'Tap a player, or Rival error' : 'Tap a player to assign the point'}
        title={isError ? 'Who made the error?' : 'Who scored the point?'}
        titleClass={isError ? 'text-error' : scoringTeamC.text}
        onCancel={live.cancelPlayerSelect}
        center
      >
        {roster.map(r => (
          <button
            key={r.playerId}
            type="button"
            onClick={() => live.confirmPlayer(r.playerId)}
            className={`w-full min-h-[76px] px-5 rounded-[20px] border-0 cursor-pointer flex items-center justify-center gap-3 text-[20px] font-bold active:scale-[0.98] transition-transform hover:opacity-85 ${
              isError ? 'bg-error/15 text-error' : `${scoringTeamC.bg10} ${scoringTeamC.text}`
            }`}
          >
            <User size={20} className="shrink-0" />
            <span className="truncate">{live.playerName(r.playerId)}</span>
          </button>
        ))}
        {isL2Picker && (
          <button
            type="button"
            onClick={() => live.confirmPlayer(null)}
            className="w-full min-h-[76px] px-5 rounded-[20px] border-0 cursor-pointer bg-error/15 text-error flex items-center justify-center gap-3 text-[20px] font-bold active:scale-[0.98] transition-transform hover:opacity-85"
          >
            <X size={20} className="shrink-0" /> Rival error
          </button>
        )}
      </PickOverlay>
    )
  }

  // ── Side-change overlay ──────────────────────────────────────────────────
  if (live.pendingSideChange) {
    return (
      <div className={`absolute inset-0 z-50 ${C.bg} flex flex-col px-5 pt-[max(48px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] text-white lg:justify-center`}>
        <div className="flex-1 flex flex-col items-center justify-center text-center lg:flex-initial lg:mb-12">
          <span className="w-24 h-24 rounded-full bg-white/20 flex items-center justify-center mb-6">
            <ArrowLeftRight size={48} strokeWidth={2.25} />
          </span>
          <div className="text-[40px] font-bold tracking-tight leading-none mb-3">Switch sides</div>
          <div className="text-[17px] font-medium opacity-90">Total points is a multiple of 7</div>
        </div>
        <button
          type="button"
          onClick={live.confirmSideChange}
          className={`w-full max-w-[440px] mx-auto h-16 rounded-[18px] bg-white ${C.text} text-[18px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98] transition-transform hover:opacity-90`}
        >
          <Check size={22} strokeWidth={2.75} /> Sides switched
        </button>
      </div>
    )
  }

  // ── Game over — minimal save screen (full stats live on the match card) ──
  const setWins1 = live.sets.filter(s => s.winner === 1).length
  const setWins2 = live.sets.filter(s => s.winner === 2).length

  if (live.winner) {
    return (
      <div className="screen bg-bg text-text">
        <main className="screen__body p-4 md:p-8 md:flex md:flex-col">
          <MatchFinishedScreen
            winner={live.winner}
            team1Id={live.team1Id}
            team2Id={live.team2Id}
            sets={live.sets}
            t1Sets={setWins1}
            t2Sets={setWins2}
            log={live.log}
            teams={teams}
            players={players}
            onSaveResult={onSaveResult}
            activeTourMatchId={activeMatchId}
            isSaving={isSaving}
            hasHistory={live.history.length > 0}
            onRequestUndo={live.requestUndo}
            pendingUndo={live.pendingUndo}
            onConfirmUndo={live.confirmUndo}
            onCancelUndo={live.cancelUndo}
          />
        </main>
      </div>
    )
  }

  // ── In-game scoreboard ───────────────────────────────────────────────────
  const currentSrv = live.currentServer

  // Each panel stands for whichever team is on that side right now.
  // Team 1 = always orange (accent), Team 2 = always teal (free).
  const leftTeamNum  = live.side.t1 === 'left' ? 1 : 2
  const rightTeamNum = live.side.t2 === 'right' ? 2 : 1

  // Who the referee can hand the serve to: the serving team's players, or,
  // before the first point of the set, both teams (left side first), to fix
  // which team starts the set.
  const setUnplayed = isSetUnplayed(live.score1, live.score2)
  const changeRoster = changeServerRoster(
    live.serveRotation, currentSrv.team, setUnplayed, [leftTeamNum, rightTeamNum],
  )
  const canChangeServer = !!currentSrv.playerId && changeRoster.length > 1

  const lastEntry = live.log?.length ? live.log[live.log.length - 1] : null
  const pointCount = (live.log || []).filter(e => e.team).length

  const renderPanel = (teamNum, onTap) => {
    const c = teamNum === 1 ? T1 : T2
    const teamId = teamNum === 1 ? live.team1Id : live.team2Id
    const head = (teamNum === 1 ? t1Info : t2Info).subtitle
    const score = teamNum === 1 ? live.score1 : live.score2
    const isServing = currentSrv.team === teamNum
    const isLast = live.lastScoringTeam === teamNum
    // Players in their fixed serving order. The list never reorders; only the
    // markers move: the ball on the player serving now, "Next" on the
    // receiving team's next server.
    const markId = isServing ? currentSrv.playerId : live.getNextServer(teamNum)
    const order = teamServeOrder(live.serveRotation, teamNum)
    // Teams of 4 get slightly smaller lines so all four names and the score
    // still fit on a short phone.
    const dense = order.length >= 4
    const nameSize = dense ? 'text-[16px]' : 'text-[18px]'
    const rowH = dense ? 'h-8' : 'h-9'
    // Laptops: same lines, a bit larger (read from a distance).
    const nameLg = dense ? 'lg:text-[20px]' : 'lg:text-[24px]'
    const rowLg = dense ? 'lg:h-10' : 'lg:h-11'
    return (
      <button
        type="button"
        onClick={onTap}
        className={`flex-1 min-w-0 flex flex-col items-center rounded-[28px] border-0 px-2 pt-4 pb-4 relative active:scale-[0.98] transition-[transform,background-color] md:cursor-pointer lg:rounded-[32px] lg:px-4 lg:pt-5 lg:pb-5 ${isLast ? c.bg10 : 'bg-surface hover:bg-alt/60'}`}
      >
        {showPanelHeads && (
          <div className={`text-[15px] font-bold leading-tight text-center max-w-full truncate lg:text-[20px] ${c.text}`}>{head || '\u00a0'}</div>
        )}
        {/* One player per line in fixed serving order, big enough to read from
            the referee's stand; a long name is cut with … rather than wrapping. */}
        <div className={`w-full flex flex-col items-center mt-1.5 lg:mt-2.5 ${dense ? 'gap-0.5' : 'gap-1'}`}>
          {order.length > 0 ? order.map((pid) => {
            const pname = live.playerName(pid)
            if (pid === markId && isServing) {
              return (
                <span key={pid} className={`max-w-full inline-flex items-center gap-1.5 ${c.bg} text-white ${nameSize} font-bold px-3 ${rowH} rounded-full ${nameLg} ${rowLg} lg:px-4`}>
                  <Volleyball size={dense ? 15 : 17} className="shrink-0" />
                  <span className="truncate">{pname}</span>
                </span>
              )
            }
            if (pid === markId) {
              return (
                <span key={pid} className={`max-w-full inline-flex items-center gap-1.5 ${rowH} ${rowLg}`}>
                  <span className={`truncate ${nameSize} font-bold text-text leading-tight ${nameLg}`}>{pname}</span>
                  <span className={`shrink-0 text-[11px] font-bold uppercase tracking-wide ${c.text} ${c.bg10} px-1.5 h-5 rounded-full inline-flex items-center`}>Next</span>
                </span>
              )
            }
            return (
              <div key={pid} className={`${nameSize} font-semibold text-text text-center max-w-full leading-tight truncate ${nameLg}`}>
                {pname}
              </div>
            )
          }) : (getTeamPlayerNames(teamId) || []).map((pname, i) => (
            <div key={i} className={`${nameSize} font-semibold text-text text-center max-w-full leading-tight truncate ${nameLg}`}>
              {pname}
            </div>
          ))}
        </div>
        <div className="flex-1 flex items-center justify-center w-full">
          <div className={`font-display leading-none text-[length:clamp(120px,36vw,220px)] lg:text-[length:clamp(200px,32vh,360px)] ${isLast ? c.text : 'text-text'}`}>
            {score}
          </div>
        </div>
      </button>
    )
  }

  return (
    <div className="screen bg-bg text-text select-none">
      {/* Header: End · set · menu */}
      <div className="screen__top grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 bg-bg lg:w-full lg:max-w-[1200px] lg:mx-auto lg:px-6">
        <div className="flex justify-start">
          <button
            type="button"
            onClick={live.requestEnd}
            className="h-11 px-4 rounded-full bg-error/10 text-error text-[15px] font-bold border-0 cursor-pointer flex items-center gap-1.5 hover:bg-error/20"
          >
            <X size={18} /> End
          </button>
        </div>
        <div className="min-w-0 text-center">
          <div className="text-[18px] font-bold leading-tight lg:text-[22px]">Set {live.sets.length + 1}</div>
          <div className="text-[13px] text-dim leading-tight lg:text-[14px]">First to {live.pointsToWin}</div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowMenu(v => !v)}
            aria-label="More"
            className="w-11 h-11 rounded-full bg-surface text-text border-0 cursor-pointer flex items-center justify-center hover:bg-alt"
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
      </div>

      {/* ⋯ overflow menu: rare actions, kept away from the tap panels */}
      {showMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
          <div className="fixed top-[60px] right-3 lg:right-[max(24px,calc((100%_-_1200px)/2_+_24px))] z-50 bg-surface rounded-[16px] shadow-[0_8px_30px_rgba(0,0,0,0.2)] overflow-hidden min-w-[220px] divide-y divide-line">
            <button
              type="button"
              onClick={() => { setShowMenu(false); setShowChangeServer(true) }}
              disabled={!canChangeServer}
              className="w-full px-4 min-h-[52px] text-left text-[16px] font-medium text-text flex items-center gap-3 active:bg-alt border-0 bg-transparent cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:bg-alt"
            >
              <Volleyball size={18} className="text-dim" /> Change server
            </button>
            <button
              type="button"
              onClick={() => { setShowMenu(false); setShowSwitchSides(true) }}
              className="w-full px-4 min-h-[52px] text-left text-[16px] font-medium text-text flex items-center gap-3 active:bg-alt border-0 bg-transparent cursor-pointer"
            >
              <ArrowLeftRight size={18} className="text-dim" /> Switch sides
            </button>
            {enableQR && (
              <button
                type="button"
                onClick={() => { setShowMenu(false); setShowQRExport(true) }}
                className="w-full px-4 min-h-[52px] text-left text-[16px] font-medium text-text flex items-center gap-3 active:bg-alt border-0 bg-transparent cursor-pointer"
              >
                <QrCode size={18} className="text-dim" /> Export game (QR)
              </button>
            )}
          </div>
        </>
      )}

      <ChangeServerSheet
        open={showChangeServer}
        onClose={() => setShowChangeServer(false)}
        onConfirm={(pid) => { live.changeServer(pid); setShowChangeServer(false) }}
        live={live}
        roster={changeRoster}
        bothTeams={setUnplayed}
        servingTeam={currentSrv.team}
        teams={{ 1: { name: t1Name, c: T1 }, 2: { name: t2Name, c: T2 } }}
      />

      <SwitchSidesSheet
        open={showSwitchSides}
        onClose={() => setShowSwitchSides(false)}
        onConfirm={() => { live.switchSides(); setShowSwitchSides(false) }}
        accentBg={C.bg}
        newLeft={rightTeamNum === 1 ? { name: t1Name, c: T1 } : { name: t2Name, c: T2 }}
        newRight={leftTeamNum === 1 ? { name: t1Name, c: T1 } : { name: t2Name, c: T2 }}
      />

      {/* Battery warning banner */}
      {isBatteryLow && !batteryBannerDismissed && (
        <div className="mx-3 mb-2 bg-error/10 rounded-[16px] pl-4 pr-1.5 py-1.5 flex items-center gap-2 shrink-0 lg:mx-auto lg:w-[calc(100%_-_48px)] lg:max-w-[1152px]">
          <BatteryLow size={18} className="text-error shrink-0" />
          <span className="text-[14px] font-semibold text-error flex-1 leading-snug">
            Battery {Math.round(battery.level * 100)}%. Consider passing the phone.
          </span>
          {enableQR && (
            <button
              type="button"
              onClick={() => setShowQRExport(true)}
              className="h-9 px-3 text-[14px] font-bold text-white bg-error rounded-full shrink-0 border-0 cursor-pointer"
            >
              Export
            </button>
          )}
          <button
            type="button"
            onClick={() => setBatteryBannerDismissed(true)}
            aria-label="Dismiss"
            className="w-9 h-9 flex items-center justify-center text-error bg-transparent border-0 cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Sets won + side switch countdown */}
      {(setsPerMatch > 1 || (live.points > 0 && live.points % 7 !== 0)) && (
        <div className="flex items-center justify-center gap-4 px-3 pb-2 shrink-0 lg:pb-3">
          {setsPerMatch > 1 && (
            <div className="flex items-center gap-3">
              <SetDots won={leftTeamNum === 1 ? setWins1 : setWins2} total={Math.ceil(setsPerMatch / 2)} bg={(leftTeamNum === 1 ? T1 : T2).bg} />
              <span className="text-[13px] text-dim font-semibold lg:text-[15px]">Sets</span>
              <SetDots won={rightTeamNum === 1 ? setWins1 : setWins2} total={Math.ceil(setsPerMatch / 2)} bg={(rightTeamNum === 1 ? T1 : T2).bg} />
            </div>
          )}
          {live.points > 0 && live.points % 7 !== 0 && (
            <span className={`inline-flex items-center gap-1.5 text-[14px] font-semibold ${C.text} ${C.bg10} h-8 px-3 rounded-full`}>
              <ArrowLeftRight size={14} /> Switch sides in {7 - (live.points % 7)}
            </span>
          )}
        </div>
      )}

      {/* Main Scoreboard: two big tap panels */}
      <div className="flex-1 min-h-0 flex gap-2.5 px-3 pb-3 lg:w-full lg:max-w-[1200px] lg:mx-auto lg:px-6 lg:gap-4 lg:pb-4">
        {renderPanel(leftTeamNum, () => live.addPoint(live.side.t1 === 'left' ? 1 : 2))}
        {renderPanel(rightTeamNum, () => live.addPoint(live.side.t2 === 'right' ? 2 : 1))}
      </div>

      {/* Bottom: last point (opens the full log) + big Undo, thumb-reachable.
          While an undo is pending, the same row turns into the confirmation. */}
      <div className="screen__bottom shrink-0 px-3 pb-3 lg:w-full lg:max-w-[1200px] lg:mx-auto lg:px-6">
        {live.pendingUndo ? (
          <div className="bg-error text-white rounded-[18px] pl-4 pr-2 min-h-[64px] flex items-center gap-2">
            <span className="flex-1 text-[17px] font-bold">
              {undoLabelFor(lastEntry)}?
            </span>
            <button type="button" onClick={live.cancelUndo} className="h-12 px-4 rounded-full bg-transparent border-0 text-white/85 text-[16px] font-semibold cursor-pointer hover:text-white">Cancel</button>
            <button type="button" onClick={live.confirmUndo} className="h-12 px-6 rounded-full bg-white text-error text-[16px] font-bold border-0 cursor-pointer hover:opacity-90">Yes</button>
          </div>
        ) : (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowLog(true)}
              className="flex-1 min-w-0 bg-surface rounded-[18px] px-4 min-h-[64px] flex items-center gap-3 border-0 cursor-pointer text-left active:bg-alt hover:bg-alt"
            >
              <div className="flex-1 min-w-0">
                {lastEntry ? (
                  <LogLine entry={lastEntry} live={live} t1Name={t1Name} t2Name={t2Name} compact />
                ) : (
                  <span className="text-[15px] text-dim">Waiting for the first serve</span>
                )}
              </div>
              <span className="text-[14px] text-dim shrink-0">{pointCount} {pointCount === 1 ? 'pt' : 'pts'}</span>
              <ChevronUp size={18} className="text-dim shrink-0" />
            </button>
            <button
              type="button"
              onClick={live.requestUndo}
              disabled={live.history.length === 0}
              aria-label="Undo last point"
              className={`shrink-0 min-h-[64px] px-5 rounded-[18px] ${C.bg10} ${C.text} text-[17px] font-bold border-0 cursor-pointer flex items-center gap-2 active:scale-[0.97] transition-transform disabled:opacity-35 disabled:cursor-not-allowed lg:px-8 enabled:hover:opacity-85`}
            >
              <Undo2 size={24} strokeWidth={2.5} /> Undo
            </button>
          </div>
        )}
      </div>

      {/* Full match log */}
      <Sheet open={showLog} title="Match log" onClose={() => setShowLog(false)}>
        <div className="max-h-[60vh] overflow-y-auto -mx-1 px-1">
          {(!live.log || live.log.length === 0) ? (
            <div className="py-8 text-center text-[15px] text-dim">Waiting for the first serve</div>
          ) : (
            <div className="bg-surface rounded-[18px] overflow-hidden divide-y divide-line">
              {[...live.log].reverse().map(entry => (
                <div key={entry.id} className="px-4 py-2.5">
                  <LogLine entry={entry} live={live} t1Name={t1Name} t2Name={t2Name} />
                </div>
              ))}
            </div>
          )}
        </div>
      </Sheet>

      {/* QR Export overlay */}
      {enableQR && showQRExport && getQRPayload && (
        <Suspense fallback={null}>
          <QRExportModal
            payload={getQRPayload()}
            onOpen={onQRExportOpen}
            onClose={() => setShowQRExport(false)}
            onDone={onQRExportDone ? (onClose) => { onQRExportDone(onClose); setShowQRExport(false) } : null}
          />
        </Suspense>
      )}

      {/* onRequestBack is currently unused by the scoreboard itself; tournament
          and Free Play handle their own "back" via live.requestEnd + their
          save/reset flow. Accepted as a prop for future use. */}
      {onRequestBack ? null : null}
    </div>
  )
}

function SetDots({ won, total, bg }) {
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className={`w-3.5 h-3.5 rounded-full lg:w-4 lg:h-4 ${i < won ? bg : 'bg-line'}`} />
      ))}
    </div>
  )
}

/**
 * One match-log entry: score after the point, how it was won and by whom,
 * who served, and the team. `compact` drops the server line (last-point strip).
 */
function LogLine({ entry, live, t1Name, t2Name, compact = false }) {
  if (entry.serveCorrection) {
    return (
      <div className="text-[14px] font-semibold text-dim flex items-center justify-center gap-1.5 min-w-0">
        <Volleyball size={14} className="shrink-0" />
        <span className="truncate">Serve changed to {live.playerName(entry.serveCorrection.toPlayerId)}</span>
      </div>
    )
  }
  if (entry.sideSwitch) {
    return (
      <div className="text-[14px] font-semibold text-dim flex items-center justify-center gap-1.5 min-w-0">
        <ArrowLeftRight size={14} className="shrink-0" />
        <span className="truncate">Sides switched</span>
      </div>
    )
  }
  if (!entry.team) {
    return <div className="text-[14px] font-semibold text-dim text-center">{entry.msg}</div>
  }
  const isTeam1 = entry.team === 1
  const teamText = isTeam1 ? 'text-accent' : 'text-free'
  const teamBg = isTeam1 ? 'bg-accent/15' : 'bg-free/15'
  let how
  if (entry.pointType === 'error') {
    const EI = entry.errorType ? ERROR_SUBTYPE_ICON[entry.errorType] : null
    how = (
      <>
        <X size={15} className="shrink-0 text-error" />
        {EI && <EI size={15} className="shrink-0 text-error" />}
        <span className="truncate">{entry.errorPlayerId ? `${live.playerName(entry.errorPlayerId)} error` : 'Rival error'}</span>
      </>
    )
  } else if (!entry.pointType && !entry.scoringPlayerId && live.scoringLevel === 2) {
    how = (
      <>
        <X size={15} className="shrink-0 text-error" />
        <span className="truncate">Rival error</span>
      </>
    )
  } else {
    const LI = POINT_TYPE_ICON[entry.pointType] || Volleyball
    how = (
      <>
        <LI size={15} className={`shrink-0 ${teamText}`} />
        <span className="truncate">{entry.scoringPlayerId ? live.playerName(entry.scoringPlayerId) : 'Point'}</span>
      </>
    )
  }
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span className="font-display text-[24px] leading-none shrink-0 w-[58px] text-right tabular-nums">
        <span className={isTeam1 ? 'text-accent' : 'text-dim'}>{entry.t1}</span>
        <span className="text-dim">-</span>
        <span className={!isTeam1 ? 'text-free' : 'text-dim'}>{entry.t2}</span>
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-medium text-text flex items-center gap-1.5 min-w-0">{how}</div>
        {!compact && (
          <div className="text-[13px] text-dim flex items-center gap-1 min-w-0">
            <Volleyball size={13} className={`shrink-0 ${entry.serverTeam === 1 ? 'text-accent' : 'text-free'}`} />
            <span className="truncate">{live.playerName(entry.serverPlayerId)}</span>
          </div>
        )}
      </div>
      {!compact && (
        <span className={`text-[13px] font-semibold ${teamText} ${teamBg} px-2 py-0.5 rounded-full shrink-0 max-w-[90px] truncate`}>
          {isTeam1 ? t1Name : t2Name}
        </span>
      )}
    </div>
  )
}

/**
 * Full-screen picker used by the point-type, error and player dialogs:
 * a small line, a big coloured title, the choices, and Cancel at the bottom.
 */
function PickOverlay({ eyebrow, title, titleClass, onCancel, center = false, children }) {
  return (
    <div className="absolute inset-0 z-50 bg-bg flex flex-col px-4 pt-[max(40px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] lg:justify-center">
      <div className="max-w-[440px] w-full mx-auto px-1 pb-5 lg:max-w-[560px]">
        <div className="text-[15px] text-dim mb-0.5">{eyebrow}</div>
        <h1 className={`m-0 text-[30px] font-bold tracking-tight leading-tight ${titleClass}`}>{title}</h1>
      </div>
      <div className={`flex-1 min-h-0 overflow-y-auto max-w-[440px] w-full mx-auto flex flex-col gap-2.5 lg:flex-initial lg:max-w-[560px] ${center ? 'justify-center' : ''}`}>
        {children}
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="w-full max-w-[440px] mx-auto h-14 mt-3 rounded-[16px] bg-surface text-text text-[17px] font-semibold border-0 cursor-pointer active:bg-alt lg:max-w-[560px] lg:mt-6 hover:bg-alt"
      >
        Cancel
      </button>
    </div>
  )
}

/** One big choice row: tinted icon, label, short description. */
function PickRow({ icon, iconClass, label, desc, onClick }) {
  const PickIcon = icon
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[72px] bg-surface rounded-[18px] px-4 py-3 flex items-center gap-4 border-0 cursor-pointer text-left active:scale-[0.98] active:bg-alt transition-transform hover:bg-alt"
    >
      <span className={`w-12 h-12 rounded-[14px] flex items-center justify-center shrink-0 ${iconClass}`}>
        <PickIcon size={24} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[18px] font-bold text-text leading-tight">{label}</span>
        {desc && <span className="block text-[14px] text-dim leading-snug mt-0.5">{desc}</span>}
      </span>
      <ChevronRight size={20} className="text-dim shrink-0" />
    </button>
  )
}

/**
 * "Who's serving now?" — referee correction when the wrong player is serving.
 * Lists the serving team's players or, before the first point of the set,
 * the players of both teams grouped by team, so the referee can fix which
 * team starts the set. The referee picks one and confirms. Points already
 * played are not changed.
 */
function ChangeServerSheet({ open, onClose, onConfirm, live, roster, bothTeams, servingTeam, teams }) {
  const current = live.currentServer.playerId
  const others = roster.filter(r => r.playerId !== current)
  // With only one other choice, it starts selected.
  const [picked, setPicked] = useState(null)
  const selected = picked ?? (others.length === 1 ? others[0].playerId : null)
  const selectedTeam = roster.find(r => r.playerId === selected)?.team ?? servingTeam
  const btnC = teams[selectedTeam].c

  const close = () => { setPicked(null); onClose() }
  const confirm = () => {
    if (!selected) return
    setPicked(null)
    onConfirm(selected)
  }

  // Group the players by team, in the order the roster comes in.
  const groups = []
  for (const r of roster) {
    const g = groups[groups.length - 1]
    if (g && g.team === r.team) g.players.push(r)
    else groups.push({ team: r.team, players: [r] })
  }

  const renderPlayer = (r) => {
    const c = teams[r.team].c
    const isCurrent = r.playerId === current
    const isSel = r.playerId === selected
    return (
      <button
        key={r.playerId}
        type="button"
        disabled={isCurrent}
        onClick={() => setPicked(r.playerId)}
        className={`w-full min-h-[64px] px-4 rounded-[18px] border-2 cursor-pointer flex items-center gap-3 text-left transition-colors disabled:cursor-default ${
          isSel ? `${c.border} ${c.bg10}` : 'border-transparent bg-surface enabled:hover:bg-alt'
        }`}
      >
        <User size={20} className={`shrink-0 ${isSel ? c.text : 'text-dim'}`} />
        <span className={`flex-1 min-w-0 truncate text-[18px] font-bold ${isCurrent ? 'text-dim' : 'text-text'}`}>
          {live.playerName(r.playerId)}
        </span>
        {isCurrent ? (
          <span className="shrink-0 text-[13px] font-semibold text-dim">Serving now</span>
        ) : isSel ? (
          <Check size={20} strokeWidth={2.75} className={`shrink-0 ${c.text}`} />
        ) : null}
      </button>
    )
  }

  const servingT = teams[servingTeam]
  return (
    <Sheet open={open} title="Who's serving now?" onClose={close}>
      <p className="m-0 -mt-2 mb-4 text-[16px] text-dim leading-snug">
        {bothTeams ? (
          <>No points yet in this set, so you can give the serve to either team.</>
        ) : (
          <>
            Use this if the wrong player of <span className={`font-semibold ${servingT.c.text}`}>{servingT.name}</span> has been serving.
            Points already played stay as they are.
          </>
        )}
      </p>
      <div className={`flex flex-col mb-5 ${bothTeams ? 'gap-4' : 'gap-2.5'}`}>
        {bothTeams ? groups.map(g => (
          <div key={g.team} className="flex flex-col gap-2.5">
            <div className={`text-[14px] font-bold truncate ${teams[g.team].c.text}`}>{teams[g.team].name}</div>
            {g.players.map(renderPlayer)}
          </div>
        )) : roster.map(renderPlayer)}
      </div>
      <button
        type="button"
        onClick={confirm}
        disabled={!selected}
        className={`w-full h-14 rounded-[16px] ${btnC.bg} text-white text-[17px] font-bold border-0 cursor-pointer active:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        {selected ? `${live.playerName(selected)} serves now` : 'Pick a player'}
      </button>
    </Sheet>
  )
}

/**
 * "Switch sides?" — referee correction when the teams show on the wrong side
 * of the scoreboard (match setup mix-up, or a side change they forgot to
 * mark). Shows where each team will be, then swaps. Nothing else changes.
 */
function SwitchSidesSheet({ open, onClose, onConfirm, accentBg, newLeft, newRight }) {
  return (
    <Sheet open={open} title="Switch sides?" onClose={onClose}>
      <p className="m-0 -mt-2 mb-4 text-[16px] text-dim leading-snug">
        Use this if the teams are on the wrong side of the scoreboard.
        Score, serve and stats stay as they are.
      </p>
      <div className="flex gap-2.5 mb-5">
        {[['Left', newLeft], ['Right', newRight]].map(([label, t]) => (
          <div key={label} className="flex-1 min-w-0 bg-surface rounded-[18px] px-4 py-3">
            <div className="text-[13px] font-semibold text-dim">{label}</div>
            <div className={`text-[18px] font-bold truncate ${t.c.text}`}>{t.name}</div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onConfirm}
        className={`w-full h-14 rounded-[16px] ${accentBg} text-white text-[17px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 active:opacity-90`}
      >
        <ArrowLeftRight size={20} /> Switch sides
      </button>
    </Sheet>
  )
}
