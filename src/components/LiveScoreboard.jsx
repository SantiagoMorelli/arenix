import { useState, lazy, Suspense } from 'react'
import {
  Target, Zap, Shield, Hand, X, Volleyball, HelpCircle, User,
  Undo2, MoreVertical, QrCode, BatteryLow, ArrowLeftRight, ChevronUp,
  ChevronRight, Check, Flag, LogOut,
} from 'lucide-react'
import { Sheet } from './mixto/MixtoParts'
import { MarcadorMenuCard, MarcadorMenuItem, MarcadorEmpty } from './Marcador'
import MatchFinishedScreen from './MatchFinishedScreen'
import SetBreakScreen from './live/SetBreakScreen'
import { ServeOrderPicker } from './live/LiveSetupParts'
import { POINT_TYPES, ERROR_SUBTYPES } from '../hooks/liveGame/pointTypes'
import { teamServeOrder, isSetUnplayed, changeServerRoster } from '../hooks/liveGame/serveRotation'
import { describeTeamById, teamLine, withTeamNumber } from '../lib/teamDisplay'
import { useTeamNumbers } from '../contexts/TeamNumbersContext'
const QRExportModal = lazy(() => import('./QRExportModal'))
import { useBattery } from '../hooks/useBattery'
import { useWakeLock } from '../hooks/useWakeLock'
import { useDarkScreen } from '../hooks/useDarkScreen'
import { useBackGuard } from '../hooks/useBackGuard'

// Lucide icon lookup for point types and error subtypes (action-based)
const POINT_TYPE_ICON = { ace: Target, spike: Zap, block: Shield, tip: Hand, error: X }
const ERROR_SUBTYPE_ICON = { spike: Zap, tip: Hand, serve: Volleyball, other: HelpCircle }

// An icon that sits inline in a line of text, before its word.
const INLINE_ICON = 'inline-block shrink-0 align-[-0.2em]'

// Words for how a point was won, read from the log entry.
const POINT_LABEL = Object.fromEntries(POINT_TYPES.map(p => [p.id, p.label]))
const ERROR_LABEL = Object.fromEntries(ERROR_SUBTYPES.map(e => [e.id, e.label]))

const KICKER = 'text-[12px] font-semibold tracking-[0.08em] uppercase'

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
 * Marcador look: Bebas score digits, team names in plain text, serve and set
 * information in words ("Serving", "Next", "Set 2", "Sets 1–0"), the
 * referee's ⋯ menu and every confirm as Marcador menus and sheets. One colour
 * per screen (orange in tournaments, cyan in free play); the two teams are
 * told apart by name and side. Icons sit next to their words.
 *
 * Props:
 *   live                 — useLiveGame return value
 *   teams                — [{ id, name, players: [playerId, ...] }]
 *   players              — [{ id, name }]
 *   setsPerMatch         — 1 or 3 (fallback; the match's own value is live.setsPerMatch)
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
 *   allowExtend          — offer "Play best of 3 instead" when a one-set match ends
 *   onPersistServeOrder  — (teamId, order) => void  save a serving order fixed
 *                          during the match as the team's default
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
        <p className="m-0 -mt-1 mb-5 text-[15px] text-dim leading-snug">
          The score stays saved on this phone, so you can resume it later.
        </p>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={keepScoring}
            className={`w-full h-14 rounded-[16px] ${accent === 'free' ? 'bg-free text-on-free' : 'bg-accent text-on-accent'} text-[17px] font-bold border-0 cursor-pointer active:opacity-90 hover:opacity-90`}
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
  setsPerMatch: setsPerMatchProp = 1,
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
  allowExtend = false,
  onPersistServeOrder = null,
}) {
  // Sets for this match: the referee can change them at setup or after set 1.
  const setsPerMatch = live.setsPerMatch ?? setsPerMatchProp
  // ── Palette ──────────────────────────────────────────────────────────────
  // Tailwind tokens: text-accent/bg-accent vs text-free/bg-free.
  // Both colors are first-class theme tokens (see src/index.css).
  const C = accent === 'free'
    ? { text: 'text-free',   bg: 'bg-free',   on: 'text-on-free',   bg10: 'bg-free/10',   border: 'border-free' }
    : { text: 'text-accent', bg: 'bg-accent', on: 'text-on-accent', bg10: 'bg-accent/10', border: 'border-accent' }

  // Team identity colours stay as the referees know them: Team 1 orange,
  // Team 2 teal, whatever the screen colour.
  const T1 = { text: 'text-accent', bg: 'bg-accent', on: 'text-on-accent', bg10: 'bg-accent/10', border: 'border-accent' }
  const T2 = { text: 'text-free',   bg: 'bg-free',   on: 'text-on-free',   bg10: 'bg-free/10',   border: 'border-free' }

  // ── Battery (only when enabled) ──────────────────────────────────────────
  const battery = useBattery()
  useWakeLock()
  useDarkScreen() // dark while scoring: less battery on OLED screens
  const [batteryBannerDismissed, setBatteryBannerDismissed] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showQRExport, setShowQRExport] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const [showChangeServer, setShowChangeServer] = useState(false)
  const [showFixOrder, setShowFixOrder] = useState(false)
  const [showSwitchSides, setShowSwitchSides] = useState(false)
  const isBatteryLow = enableBattery && battery.supported && !battery.charging && battery.level < 0.20

  // Teams go by their players' names (lib/teamDisplay). The panels already
  // list the players, so their heading only shows a name the admin chose.
  // A team of 3+ goes by its own name ("Team 4"); a pair by its players,
  // with "Team 4" too when this phone turned team numbers on.
  const { show: showNumbers } = useTeamNumbers()
  const t1Info = describeTeamById(teams, live.team1Id, players)
  const t2Info = describeTeamById(teams, live.team2Id, players)
  const t1Name = teamLine(t1Info, showNumbers)
  const t2Name = teamLine(t2Info, showNumbers)
  // Panel heading: the team's name for a team of 3+ (the panel lists the
  // players), else a name the admin chose and/or the team number.
  const headOf = (d) => (d.labelled ? d.title : withTeamNumber(d, showNumbers).subtitle)
  const t1Head = headOf(t1Info)
  const t2Head = headOf(t2Info)
  const showPanelHeads = !!(t1Head || t2Head)

  const getTeamPlayerNames = (teamId) => {
    const team = teams.find(tm => tm.id === teamId)
    if (!team) return []
    const ids = team.players?.length > 0
      ? team.players
      : [team.player1, team.player2].filter(Boolean)
    return ids.map(pid => (players || []).find(p => p.id === pid)?.name || '?')
  }

  // ── End-match confirm ────────────────────────────────────────────────────
  // Shows the score that will be kept, so the referee sees exactly what
  // ending now records. With no points at all the match is cancelled instead.
  if (live.pendingEnd) {
    const leftNum = live.side.t1 === 'left' ? 1 : 2
    const order = [leftNum, leftNum === 1 ? 2 : 1]
    const noPoints = live.score1 === 0 && live.score2 === 0 && live.sets.length === 0
    return (
      <div className="absolute inset-0 z-50 bg-bg flex flex-col px-5 pt-[max(48px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] lg:justify-center">
        <div className="flex-1 flex flex-col justify-center max-w-[440px] w-full mx-auto lg:flex-initial">
          <Flag size={28} className="text-error mb-3" />
          <span className={`${KICKER} text-error`}>End match</span>
          <h1 className="m-0 mt-1 font-display font-normal text-[40px] leading-none text-text">End match early?</h1>
          <p className="m-0 mt-2 text-[16px] text-dim leading-snug">
            {noPoints
              ? 'No points have been played, so the match is cancelled.'
              : 'This score is saved as the final result.'}
          </p>
          {!noPoints && (
            <div className="bg-surface rounded-[18px] px-4 pt-3 pb-1 mt-6">
              <span className={`block ${KICKER} text-dim`}>
                {setsPerMatch > 1 ? `Set ${live.sets.length + 1}` : 'Score now'}
              </span>
              {order.map((n, i) => (
                <div key={n} className={`flex items-center gap-3 min-h-[60px] ${i === 0 ? 'border-b border-line' : ''}`}>
                  <span className="flex-1 min-w-0 truncate text-[17px] font-semibold text-text">{n === 1 ? t1Name : t2Name}</span>
                  <span className="font-display text-[44px] leading-none text-text">{n === 1 ? live.score1 : live.score2}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-2 max-w-[440px] w-full mx-auto mt-6 lg:mt-10">
          <button type="button" onClick={live.cancelEnd} className="flex-1 h-14 rounded-[16px] bg-surface text-text text-[17px] font-semibold border-0 cursor-pointer hover:bg-alt">
            Keep scoring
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
        onCancel={() => live.setPendingPoint(null)}
      >
        {live.POINT_TYPES.filter(pt => pt.id !== 'ace' || live.pendingPoint?.teamNum === live.serverTeam).map(pt => (
          <PickRow
            key={pt.id}
            icon={POINT_TYPE_ICON[pt.id] || Zap}
            iconClass={pt.id === 'error' ? 'text-error' : ptTeamC.text}
            label={pt.label}
            desc={pt.desc}
            danger={pt.id === 'error'}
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
            iconClass="text-error"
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
    const roster = live.serveRotation.filter(r => r.team === teamNum)
    return (
      <PickOverlay
        eyebrow={isL2Picker ? 'Tap a player, or Rival error' : 'Tap a player to give the point'}
        title={isError ? 'Who made the error?' : 'Who scored the point?'}
        titleClass={isError ? 'text-error' : 'text-text'}
        onCancel={live.cancelPlayerSelect}
        center
      >
        {roster.map(r => (
          <button
            key={r.playerId}
            type="button"
            onClick={() => live.confirmPlayer(r.playerId)}
            className={`w-full min-h-[76px] px-5 rounded-[20px] border-0 cursor-pointer flex items-center justify-center gap-3 text-[22px] font-bold active:scale-[0.98] transition-transform hover:opacity-85 ${
              isError ? 'bg-error/15 text-error' : 'bg-surface text-text'
            }`}
          >
            <User size={22} className="shrink-0" />
            <span className="truncate">{live.playerName(r.playerId)}</span>
          </button>
        ))}
        {isL2Picker && (
          <button
            type="button"
            onClick={() => live.confirmPlayer(null)}
            className="w-full min-h-[76px] px-5 rounded-[20px] border-0 cursor-pointer bg-error/15 text-error flex items-center justify-center gap-3 text-[22px] font-bold active:scale-[0.98] transition-transform hover:opacity-85"
          >
            <X size={22} className="shrink-0" /> Rival error
          </button>
        )}
      </PickOverlay>
    )
  }

  // ── Side-change overlay (every 7 points, every 5 in the set to 15) ───────
  if (live.pendingSideChange) {
    const played = live.pendingSideChange.newPoints
    return (
      <div className={`absolute inset-0 z-50 ${C.bg} flex flex-col px-5 pt-[max(48px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] ${C.on} lg:justify-center`}>
        <div className="flex-1 flex flex-col items-center justify-center text-center lg:flex-initial lg:mb-12">
          <ArrowLeftRight size={56} strokeWidth={2.25} className="mb-4" />
          <span className={`${KICKER} opacity-80`}>Change ends</span>
          <div className="font-display font-normal text-[88px] leading-none mt-2 lg:text-[120px]">Switch sides</div>
          <div className="text-[18px] font-semibold mt-3">
            {played ? `${played} points played. Teams change ends every ${live.switchEvery}.` : `Teams change ends every ${live.switchEvery} points.`}
          </div>
        </div>
        <button
          type="button"
          onClick={live.confirmSideChange}
          className="w-full max-w-[440px] mx-auto h-16 rounded-[18px] bg-white text-[#0F1923] text-[18px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98] transition-transform hover:opacity-90"
        >
          <Check size={22} strokeWidth={2.75} /> Sides switched
        </button>
      </div>
    )
  }

  // ── Break between sets (best of 3) ───────────────────────────────────────
  if (live.betweenSets) {
    return <SetBreakScreen live={live} t1Name={t1Name} t2Name={t2Name} T1={T1} T2={T2} C={C} />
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
            tone={accent === 'free' ? 'free' : 'accent'}
            onExtend={allowExtend && live.canExtend ? live.extendToBestOf3 : null}
          />
        </main>
      </div>
    )
  }

  // ── In-game scoreboard ───────────────────────────────────────────────────
  const currentSrv = live.currentServer

  // Each panel stands for whichever team is on that side right now.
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
  // Teams whose serving order can be fixed during the match (3+ players).
  const largeTeams = [1, 2].filter(n => teamServeOrder(live.serveRotation, n).length >= 3)

  const lastEntry = live.log?.length ? live.log[live.log.length - 1] : null
  const pointCount = (live.log || []).filter(e => e.team).length

  const renderPanel = (teamNum, onTap) => {
    const c = teamNum === 1 ? T1 : T2
    const teamId = teamNum === 1 ? live.team1Id : live.team2Id
    const head = teamNum === 1 ? t1Head : t2Head
    const score = teamNum === 1 ? live.score1 : live.score2
    const isServing = currentSrv.team === teamNum
    const isLast = live.lastScoringTeam === teamNum
    // Players in their fixed serving order. The list never reorders; only the
    // markers move: a filled pill with the ball on the player serving now, "Next" on the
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
        aria-label={`Point for ${teamNum === 1 ? t1Name : t2Name}. Score ${score}, ${isServing ? 'serving' : 'receiving'}`}
        className={`flex-1 min-w-0 flex flex-col items-center rounded-[28px] border-0 px-2 pt-3 pb-4 relative active:scale-[0.98] transition-[transform,background-color] md:cursor-pointer lg:rounded-[32px] lg:px-4 lg:pt-5 lg:pb-5 ${isLast ? c.bg10 : 'bg-surface hover:bg-alt/60'}`}
      >
        {/* Serve state in words */}
        <div className={`text-[13px] font-bold tracking-[0.08em] uppercase lg:text-[14px] ${isServing ? c.text : 'text-dim'}`}>
          {isServing ? 'Serving' : 'Receiving'}
        </div>
        {showPanelHeads && (
          <div className="text-[15px] font-bold leading-tight text-center max-w-full truncate text-text mt-1 lg:text-[20px]">{head || ' '}</div>
        )}
        {/* One player per line in fixed serving order, big enough to read from
            the referee's stand; a long name is cut with … rather than wrapping. */}
        <div className={`w-full flex flex-col items-center mt-1.5 lg:mt-2.5 ${dense ? 'gap-0.5' : 'gap-1'}`}>
          {order.length > 0 ? order.map((pid) => {
            const pname = live.playerName(pid)
            if (pid === markId && isServing) {
              return (
                <span key={pid} className={`max-w-full inline-flex items-center gap-1.5 ${c.bg} ${c.on} ${nameSize} font-bold px-3.5 ${rowH} rounded-full ${nameLg} ${rowLg} lg:px-4`}>
                  <Volleyball size={dense ? 15 : 17} className="shrink-0" />
                  <span className="truncate">{pname}</span>
                </span>
              )
            }
            if (pid === markId) {
              return (
                <span key={pid} className={`max-w-full inline-flex items-center gap-1.5 ${rowH} ${rowLg}`}>
                  <span className={`truncate ${nameSize} font-bold text-text leading-tight ${nameLg}`}>{pname}</span>
                  <span className={`shrink-0 text-[12px] font-bold uppercase tracking-[0.08em] ${c.text}`}>Next</span>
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

  const setsToWin = Math.ceil(setsPerMatch / 2)
  const every = live.switchEvery || 7
  const switchIn = live.points > 0 && live.points % every !== 0 ? every - (live.points % every) : null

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
            <X size={18} /> End match
          </button>
        </div>
        <div className="min-w-0 text-center">
          <div className="font-display font-normal text-[30px] leading-none lg:text-[36px]">Set {live.sets.length + 1}</div>
          <div className={`${KICKER} text-dim mt-0.5 leading-tight text-balance`}>
            <span className="whitespace-nowrap">First to {live.pointsToWin}</span>
            {setsPerMatch > 1 && <> · <span className="whitespace-nowrap">Best of {setsPerMatch}</span></>}
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowMenu(v => !v)}
            aria-label="Referee menu"
            className="w-11 h-11 rounded-full bg-surface text-text border-0 cursor-pointer flex items-center justify-center hover:bg-alt"
          >
            <MoreVertical size={22} />
          </button>
        </div>
      </div>

      {/* ⋯ referee menu: rare actions, kept away from the tap panels */}
      {showMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
          <MarcadorMenuCard
            heading="Referee"
            className="fixed top-[60px] right-3 lg:right-[max(24px,calc((100%_-_1200px)/2_+_24px))] z-50"
          >
            <MarcadorMenuItem
              disabled={!canChangeServer}
              onClick={() => { setShowMenu(false); setShowChangeServer(true) }}
            >
              <Volleyball size={18} className={`${INLINE_ICON} mr-3 text-dim`} />Change server
            </MarcadorMenuItem>
            <div className="h-px bg-line" />
            <MarcadorMenuItem onClick={() => { setShowMenu(false); setShowSwitchSides(true) }}>
              <ArrowLeftRight size={18} className={`${INLINE_ICON} mr-3 text-dim`} />Switch sides
            </MarcadorMenuItem>
            {enableQR && (
              <>
                <div className="h-px bg-line" />
                <MarcadorMenuItem onClick={() => { setShowMenu(false); setShowQRExport(true) }}>
                  <QrCode size={18} className={`${INLINE_ICON} mr-3 text-dim`} />Pass to another phone (QR)
                </MarcadorMenuItem>
              </>
            )}
          </MarcadorMenuCard>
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
        onFixOrder={largeTeams.length ? () => { setShowChangeServer(false); setShowFixOrder(true) } : null}
      />

      {/* Teams of 3+: fix the whole serving order, from the next serve on */}
      <Sheet open={showFixOrder} title="Serving order" onClose={() => setShowFixOrder(false)}>
        <p className="m-0 -mt-1 mb-4 text-[15px] text-dim leading-snug">
          Tap Reorder, then the players in the order they serve. Whoever is serving now keeps the serve; points already played stay as they are.
        </p>
        <div className="flex flex-col gap-2.5 mb-4">
          {largeTeams.map(n => {
            const d = n === 1 ? t1Info : t2Info
            return (
              <ServeOrderPicker
                key={n}
                teamNum={n}
                teamName={n === 1 ? t1Name : t2Name}
                subtitle={d.labelled ? d.subtitle : null}
                order={teamServeOrder(live.serveRotation, n)}
                playerName={live.playerName}
                onChange={(order) => {
                  live.fixServeOrder(n, order)
                  onPersistServeOrder?.(n === 1 ? live.team1Id : live.team2Id, order)
                }}
              />
            )
          })}
        </div>
        <button
          type="button"
          onClick={() => setShowFixOrder(false)}
          className="w-full h-14 rounded-[16px] bg-surface text-text text-[17px] font-bold border-0 cursor-pointer hover:bg-alt"
        >
          Done
        </button>
      </Sheet>

      <SwitchSidesSheet
        open={showSwitchSides}
        onClose={() => setShowSwitchSides(false)}
        onConfirm={() => { live.switchSides(); setShowSwitchSides(false) }}
        accentBg={`${C.bg} ${C.on}`}
        newLeft={rightTeamNum === 1 ? { name: t1Name, c: T1 } : { name: t2Name, c: T2 }}
        newRight={leftTeamNum === 1 ? { name: t1Name, c: T1 } : { name: t2Name, c: T2 }}
      />

      {/* Battery warning banner */}
      {isBatteryLow && !batteryBannerDismissed && (
        <div className="mx-3 mb-2 bg-surface rounded-[16px] pl-4 pr-1.5 py-2 flex items-center gap-2 shrink-0 lg:mx-auto lg:w-[calc(100%_-_48px)] lg:max-w-[1152px]">
          <BatteryLow size={20} className="text-error shrink-0" />
          <div className="flex-1 min-w-0">
            <div className={`${KICKER} text-error`}>Low battery · {Math.round(battery.level * 100)}%</div>
            <div className="text-[14px] font-semibold text-text leading-snug">Pass the match to another phone.</div>
          </div>
          {enableQR && (
            <button
              type="button"
              onClick={() => setShowQRExport(true)}
              className="h-11 px-4 text-[15px] font-bold text-white bg-error rounded-full shrink-0 whitespace-nowrap border-0 cursor-pointer"
            >
              Pass by QR
            </button>
          )}
          <button
            type="button"
            onClick={() => setBatteryBannerDismissed(true)}
            aria-label="Dismiss battery warning"
            className="w-11 h-11 flex items-center justify-center rounded-full text-dim bg-transparent border-0 cursor-pointer shrink-0 hover:text-text"
          >
            <X size={20} />
          </button>
        </div>
      )}

      {/* Sets won (left team · right team) + side switch countdown, in words */}
      {(setsPerMatch > 1 || switchIn) && (
        <div className="flex items-center justify-center gap-4 px-3 pb-2 shrink-0 lg:pb-3">
          {setsPerMatch > 1 && (
            <div className="flex items-center gap-2.5" aria-label={`Sets won: ${leftTeamNum === 1 ? setWins1 : setWins2} to ${rightTeamNum === 1 ? setWins1 : setWins2}, first to ${setsToWin}`}>
              <span className="font-display text-[26px] leading-none text-text lg:text-[30px]">{leftTeamNum === 1 ? setWins1 : setWins2}</span>
              <span className={`${KICKER} text-dim`}>Sets</span>
              <span className="font-display text-[26px] leading-none text-text lg:text-[30px]">{rightTeamNum === 1 ? setWins1 : setWins2}</span>
            </div>
          )}
          {switchIn && (
            <span className={`inline-flex items-center gap-1.5 ${KICKER} ${C.text} ${C.bg10} h-8 px-3 rounded-full`}>
              <ArrowLeftRight size={14} className="shrink-0" /> Switch sides in {switchIn}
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
            <span className="flex-1 min-w-0 text-[17px] font-bold leading-tight py-2">
              {undoLabelFor(lastEntry)}?
            </span>
            <button type="button" onClick={live.cancelUndo} className="shrink-0 whitespace-nowrap h-12 px-3.5 rounded-full bg-transparent border-0 text-white text-[16px] font-semibold cursor-pointer hover:opacity-85">Cancel</button>
            <button type="button" onClick={live.confirmUndo} className="shrink-0 whitespace-nowrap h-12 px-5 rounded-full bg-white text-error text-[16px] font-bold border-0 cursor-pointer hover:opacity-90">Yes, undo</button>
          </div>
        ) : (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowLog(true)}
              aria-label="Open match log"
              className="flex-1 min-w-0 bg-surface rounded-[18px] px-4 py-2 min-h-[64px] flex items-center gap-3 border-0 cursor-pointer text-left active:bg-alt hover:bg-alt"
            >
              <div className="flex-1 min-w-0">
                <div className={`${KICKER} text-dim`}>
                  {lastEntry ? `Last point · ${pointCount} played` : 'Match log'}
                </div>
                {lastEntry ? (
                  <LogLine entry={lastEntry} live={live} t1Name={t1Name} t2Name={t2Name} toneText={C.text} compact />
                ) : (
                  <span className="text-[15px] text-dim">Waiting for the first serve</span>
                )}
              </div>
              <ChevronUp size={18} className="text-dim shrink-0" />
            </button>
            <button
              type="button"
              onClick={live.requestUndo}
              disabled={live.history.length === 0}
              aria-label={undoLabelFor(lastEntry)}
              className={`shrink-0 min-h-[64px] px-5 rounded-[18px] ${C.bg10} ${C.text} text-[17px] font-bold border-0 cursor-pointer flex items-center gap-2 active:scale-[0.97] transition-transform disabled:opacity-35 disabled:cursor-not-allowed lg:px-8 enabled:hover:opacity-85`}
            >
              <Undo2 size={24} strokeWidth={2.5} /> Undo
            </button>
          </div>
        )}
      </div>

      {/* Full match log, newest first, as one Marcador list */}
      <Sheet open={showLog} title="Match log" onClose={() => setShowLog(false)}>
        {pointCount > 0 && (
          <div className="-mt-2 mb-3 text-[14px] text-dim">
            {pointCount} {pointCount === 1 ? 'point' : 'points'} played · newest first
          </div>
        )}
        <div className="max-h-[60vh] overflow-y-auto -mx-1 px-1">
          {(!live.log || live.log.length === 0) ? (
            <MarcadorEmpty title="No points yet" text="Waiting for the first serve." />
          ) : (
            <div className="bg-surface rounded-[18px] px-4">
              {[...live.log].reverse().map((entry, i, arr) => (
                <div key={entry.id} className={`py-3 ${i < arr.length - 1 ? 'border-b border-line' : ''}`}>
                  <LogLine entry={entry} live={live} t1Name={t1Name} t2Name={t2Name} toneText={C.text} />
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

/**
 * One match-log entry in words: the score after the point (Bebas, the
 * scoring team's number in colour), who won it and how ("Ana · Spike",
 * "Ben error · Serve", "Rival error"), and under it the team and who served.
 * `compact` drops the second line (last-point strip).
 */
function LogLine({ entry, live, t1Name, t2Name, toneText = 'text-accent', compact = false }) {
  if (entry.serveCorrection) {
    return (
      <div className="text-[14px] font-semibold text-dim truncate">
        <Volleyball size={14} className={`${INLINE_ICON} mr-1.5`} />Serve changed to {live.playerName(entry.serveCorrection.toPlayerId)}
      </div>
    )
  }
  if (entry.sideSwitch) {
    return (
      <div className="text-[14px] font-semibold text-dim truncate">
        <ArrowLeftRight size={14} className={`${INLINE_ICON} mr-1.5`} />Sides switched
      </div>
    )
  }
  if (!entry.team) {
    return <div className={`${KICKER} text-dim text-center py-0.5`}>{entry.msg}</div>
  }
  const isTeam1 = entry.team === 1
  // Icons in team colour (Team 1 orange, Team 2 teal), errors in red.
  const teamText = isTeam1 ? 'text-accent' : 'text-free'
  let who
  let how = null
  let isError = false
  let WhoIcon = null // before `who`
  let HowIcon = null // before `how`
  if (entry.pointType === 'error') {
    isError = true
    who = entry.errorPlayerId ? `${live.playerName(entry.errorPlayerId)} error` : 'Rival error'
    how = entry.errorType ? ERROR_LABEL[entry.errorType] || null : null
    WhoIcon = X
    HowIcon = how ? ERROR_SUBTYPE_ICON[entry.errorType] || null : null
  } else if (!entry.pointType && !entry.scoringPlayerId && live.scoringLevel === 2) {
    isError = true
    who = 'Rival error'
    WhoIcon = X
  } else {
    who = entry.scoringPlayerId ? live.playerName(entry.scoringPlayerId) : 'Point'
    how = entry.pointType ? POINT_LABEL[entry.pointType] || null : null
    HowIcon = how ? POINT_TYPE_ICON[entry.pointType] || null : null
    WhoIcon = HowIcon ? null : Volleyball
  }
  const iconTone = isError ? 'text-error' : teamText
  const server = entry.serverPlayerId ? live.playerName(entry.serverPlayerId) : null
  const serverText = entry.serverTeam === 1 ? 'text-accent' : 'text-free'
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span className="font-display text-[24px] leading-none shrink-0 w-[64px] text-right tabular-nums">
        <span className={isTeam1 ? toneText : 'text-dim'}>{entry.t1}</span>
        <span className="text-dim">-</span>
        <span className={!isTeam1 ? toneText : 'text-dim'}>{entry.t2}</span>
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[15px] font-semibold truncate">
          <span className={isError ? 'text-error' : 'text-text'}>
            {WhoIcon && <WhoIcon size={15} className={`${INLINE_ICON} mr-1.5 ${iconTone}`} />}{who}
          </span>
          {how && (
            <span className="text-dim font-medium">
              {' · '}{HowIcon && <HowIcon size={15} className={`${INLINE_ICON} mr-1 ${iconTone}`} />}{how}
            </span>
          )}
        </div>
        {!compact && (
          <div className="text-[13px] text-dim truncate">
            Point to {isTeam1 ? t1Name : t2Name}
            {server && (
              <>
                {' · '}<Volleyball size={13} className={`${INLINE_ICON} mr-1 ${serverText}`} />{server} served
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Full-screen picker used by the point-type, error and player dialogs:
 * a kicker, a big Bebas title, the choices, and Cancel at the bottom.
 */
function PickOverlay({ eyebrow, title, titleClass = 'text-text', onCancel, center = false, children }) {
  return (
    <div className="absolute inset-0 z-50 bg-bg flex flex-col px-4 pt-[max(40px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] lg:justify-center">
      <div className="max-w-[440px] w-full mx-auto px-1 pb-5 lg:max-w-[560px]">
        <div className={`${KICKER} text-dim mb-1`}>{eyebrow}</div>
        <h1 className={`m-0 font-display font-normal text-[40px] leading-none break-words ${titleClass}`}>{title}</h1>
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

/** One big choice: its icon, the word, then a short description. */
function PickRow({ icon, iconClass = 'text-text', label, desc, danger = false, onClick }) {
  const PickIcon = icon
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[72px] bg-surface rounded-[18px] px-5 py-3 flex items-center gap-4 border-0 cursor-pointer text-left active:scale-[0.98] active:bg-alt transition-transform hover:bg-alt"
    >
      {PickIcon && <PickIcon size={26} className={`shrink-0 ${iconClass}`} />}
      <span className="flex-1 min-w-0 flex flex-col justify-center">
        <span className={`block text-[20px] font-bold leading-tight ${danger ? 'text-error' : 'text-text'}`}>{label}</span>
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
function ChangeServerSheet({ open, onClose, onConfirm, live, roster, bothTeams, servingTeam, teams, onFixOrder = null }) {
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

  // One list card per team; the picked row shows like the viewer's own row.
  const renderList = (list) => (
    <div className="bg-surface rounded-[18px] px-1.5 py-1.5">
      {list.map((r, i) => {
        const c = teams[r.team].c
        const isCurrent = r.playerId === current
        const isSel = r.playerId === selected
        return (
          <button
            key={r.playerId}
            type="button"
            disabled={isCurrent}
            aria-pressed={isSel}
            onClick={() => setPicked(r.playerId)}
            className={`w-full min-h-[60px] px-2.5 flex items-center gap-3 text-left border-0 cursor-pointer transition-colors disabled:cursor-default rounded-[12px] ${
              isSel ? 'bg-alt' : 'bg-transparent enabled:hover:bg-alt/40'
            } ${i < list.length - 1 && !isSel && list[i + 1]?.playerId !== selected ? 'border-b border-line' : ''}`}
          >
            <User size={20} className={`shrink-0 ${isSel ? c.text : 'text-dim'}`} />
            <span className={`flex-1 min-w-0 truncate text-[18px] ${isCurrent ? 'font-semibold text-dim' : isSel ? `font-bold ${c.text}` : 'font-semibold text-text'}`}>
              {live.playerName(r.playerId)}
            </span>
            {isCurrent ? (
              <span className={`${KICKER} shrink-0 text-dim`}>Serving now</span>
            ) : isSel ? (
              <span className={`${KICKER} shrink-0 ${c.text} inline-flex items-center gap-1`}>
                <Check size={18} strokeWidth={2.75} className="shrink-0" /> Picked
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )

  const servingT = teams[servingTeam]
  return (
    <Sheet open={open} title="Who's serving now?" onClose={close}>
      <p className="m-0 -mt-1 mb-4 text-[15px] text-dim leading-snug">
        {bothTeams ? (
          <>No points yet in this set, so the serve can go to either team.</>
        ) : (
          <>
            For when the wrong player of <span className="font-semibold text-text">{servingT.name}</span> has been serving.
            Points already played stay as they are.
          </>
        )}
      </p>
      <div className="flex flex-col gap-4 mb-5">
        {bothTeams ? groups.map(g => (
          <div key={g.team}>
            <div className={`${KICKER} text-dim mb-2 px-1 truncate`}>{teams[g.team].name}</div>
            {renderList(g.players)}
          </div>
        )) : renderList(roster)}
      </div>
      <button
        type="button"
        onClick={confirm}
        disabled={!selected}
        className={`w-full h-14 rounded-[16px] ${btnC.bg} ${btnC.on} text-[17px] font-bold border-0 cursor-pointer active:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        {selected ? `${live.playerName(selected)} serves now` : 'Pick a player'}
      </button>
      {onFixOrder && (
        <button
          type="button"
          onClick={() => { setPicked(null); onFixOrder() }}
          className="w-full h-11 mt-2 bg-transparent border-0 cursor-pointer text-[15px] font-semibold text-dim hover:text-text active:opacity-70"
        >
          Fix serving order
        </button>
      )}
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
      <p className="m-0 -mt-1 mb-4 text-[15px] text-dim leading-snug">
        For when the teams show on the wrong side of the screen.
        Score, serve and stats stay as they are.
      </p>
      <div className="bg-surface rounded-[18px] px-4 mb-5">
        {[['Left after switch', newLeft], ['Right after switch', newRight]].map(([label, t], i) => (
          <div key={label} className={`py-3 ${i === 0 ? 'border-b border-line' : ''}`}>
            <div className={`${KICKER} text-dim`}>{label}</div>
            <div className="text-[18px] font-semibold text-text truncate mt-0.5">{t.name}</div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onConfirm}
        className={`w-full h-14 rounded-[16px] ${accentBg} text-[17px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 active:opacity-90`}
      >
        <ArrowLeftRight size={20} /> Switch sides
      </button>
    </Sheet>
  )
}
