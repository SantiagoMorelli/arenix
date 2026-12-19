/**
 * Marcador pieces for the pre-match screens (match setup and the resume
 * prompt). Pure presentation: every handler comes from the caller, so the
 * league, local and free-play setups keep their own logic and share one look.
 *
 * The setup reads as numbered steps (kicker "Step 1" + Bebas question), each
 * answered with big pills. `tone` is 'accent' (league) or 'free' (free play).
 */
import { ArrowUp, ArrowLeft, ArrowLeftRight, RotateCcw, QrCode, Volleyball, BatteryMedium, ChevronLeft, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { PageNav, PageTitle, Switch } from '../mixto/MixtoParts'

const TONE = {
  accent: { text: 'text-accent', bg: 'bg-accent', on: 'text-on-accent' },
  free:   { text: 'text-free',   bg: 'bg-free',   on: 'text-on-free' },
}
const toneOf = (tone) => TONE[tone] || TONE.accent

// Team colours, as before the Marcador redesign: Team 1 orange, Team 2 teal.
const TEAM_TONE = { 1: 'accent', 2: 'free' }
/** The team's colour when `teamNum` is given, else the screen's tone. */
const colourOf = (teamNum, tone) => toneOf(TEAM_TONE[teamNum] || tone)

const KICKER = 'text-[12px] font-semibold tracking-[0.08em] uppercase'

/**
 * Page frame: back button, big title, scrolling body and a fixed bottom bar.
 * `compact` puts a smaller title in the top bar, with `action` (e.g. the sets
 * chip) at its right, and tightens the body, so a whole setup fits one screen.
 */
export function SetupShell({ onBack, title, subtitle, children, bottom, compact = false, action = null }) {
  return (
    <div className="screen bg-bg text-text">
      {compact ? (
        <div className="screen__top flex items-center gap-1 px-2 py-1.5 bg-bg text-text">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text"
          >
            <ChevronLeft size={24} />
          </button>
          <h1 className="m-0 flex-1 min-w-0 font-display font-normal text-[28px] leading-none text-text truncate">{title}</h1>
          {action && <div className="shrink-0 pr-2">{action}</div>}
        </div>
      ) : (
        <PageNav onBack={onBack} />
      )}
      <main className="screen__body px-4">
        <div className={`max-w-[440px] w-full mx-auto pb-6 md:max-w-[680px] ${compact ? 'pt-2' : 'md:pt-4'}`}>
          {!compact && <PageTitle title={title} subtitle={subtitle} />}
          <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-7'}`}>{children}</div>
        </div>
      </main>
      <div className="screen__bottom px-4 pt-3 pb-4 bg-bg">
        <div className="max-w-[440px] w-full mx-auto flex flex-col gap-1 md:max-w-[680px]">{bottom}</div>
      </div>
    </div>
  )
}

/** "Team A vs Team B" line under the title. */
export function TeamsLine({ t1Name, t2Name }) {
  return (
    <span>
      <span className="font-semibold text-text">{t1Name}</span>
      <span className="text-dim"> vs </span>
      <span className="font-semibold text-text">{t2Name}</span>
    </span>
  )
}

/**
 * One step of the setup: kicker ("Step 1"), Bebas question, the answer, and
 * an optional dim hint under it. `done` paints the kicker in the tone colour.
 */
export function SetupSection({ step, title, hint, done = false, tone = 'accent', children }) {
  const c = toneOf(tone)
  return (
    <section>
      {step != null && (
        <div className={`${KICKER} mb-1 px-1 ${done ? c.text : 'text-dim'}`}>
          {done ? `Step ${step} · Done` : `Step ${step}`}
        </div>
      )}
      <h2 className="m-0 mb-3 px-1 font-display font-normal text-[28px] leading-none text-text break-words">{title}</h2>
      {children}
      {hint && <div className="text-[14px] text-dim mt-2 px-1">{hint}</div>}
    </section>
  )
}

/**
 * One team's serving order as a list: Bebas place number, the player, and an
 * up arrow on every row but the first. `onSwap` adds a "Swap order" text
 * button next to the team name. With `teamNum` the card uses that team's
 * colour (Team 1 orange, Team 2 teal), so each side reads apart.
 */
export function ServeOrderCard({ teamNum, teamName, order, playerName, onMoveUp, onSwap, tone = 'accent' }) {
  const c = colourOf(teamNum, tone)
  return (
    <div className="flex-1 min-w-0 bg-surface rounded-[18px] px-4 pt-3 pb-1">
      <div className="flex items-center gap-3 min-h-9">
        <span className={`flex-1 min-w-0 text-[16px] font-semibold truncate ${teamNum ? c.text : 'text-text'}`}>{teamName}</span>
        {onSwap && order.length > 1 && (
          <button
            type="button"
            onClick={onSwap}
            className={`h-11 -my-1 px-1 shrink-0 whitespace-nowrap bg-transparent border-0 cursor-pointer text-[15px] font-semibold inline-flex items-center gap-1.5 ${c.text} active:opacity-70`}
          >
            <ArrowLeftRight size={16} className="shrink-0" /> Swap order
          </button>
        )}
      </div>
      {order.map((pid, idx) => (
        <div
          key={pid}
          className={`flex items-center gap-3 min-h-[52px] ${idx < order.length - 1 ? 'border-b border-line' : ''}`}
        >
          <span className={`w-6 font-display text-[26px] leading-none ${idx === 0 ? c.text : 'text-dim'}`}>{idx + 1}</span>
          <span className={`flex-1 min-w-0 truncate text-[16px] text-text ${idx === 0 ? 'font-bold' : 'font-semibold'}`}>
            {playerName(pid)}
          </span>
          {idx === 0 && <span className={`${KICKER} shrink-0 text-dim`}>Serves first</span>}
          {idx > 0 && (
            <button
              type="button"
              onClick={() => onMoveUp(idx)}
              aria-label={`Move ${playerName(pid)} up`}
              className="w-11 h-11 -mr-2 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-dim active:bg-alt shrink-0 hover:bg-alt hover:text-text"
            >
              <ArrowUp size={20} />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

/**
 * Two big pill choices side by side (or stacked with `stack`, for long team
 * names). `options` = [{ key, label, icon, teamNum }]; the selected one fills
 * with its team's colour when `teamNum` is given (Team 1 orange, Team 2 teal),
 * else with the tone colour. `disabled` greys both out.
 */
export function ChoicePair({ options, selected, onSelect, tone = 'accent', disabled = false, stack = false }) {
  return (
    <div className={`flex gap-2 ${stack ? 'flex-col md:flex-row' : ''}`}>
      {options.map(o => {
        const c = colourOf(o.teamNum, tone)
        const on = !disabled && selected === o.key
        return (
          <button
            key={o.key}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onSelect(o.key)}
            className={`flex-1 min-w-0 min-h-14 px-5 rounded-full text-[16px] font-bold flex items-center justify-center gap-2 border-0 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed md:min-h-16 md:text-[17px] ${on ? `${c.bg} ${c.on}` : 'bg-surface text-text enabled:active:bg-alt enabled:hover:bg-alt'}`}
          >
            {o.icon}
            <span className="truncate">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export const ServeIcon = () => <Volleyball size={18} className="shrink-0" />

/** Teams of 3 or more: rotate before the first serve. */
export function RotateRow({ on, onChange, tone = 'accent', compact = false }) {
  return (
    <div className={`bg-surface flex items-center gap-4 ${compact ? 'rounded-[16px] px-4 py-2 min-h-14' : 'rounded-[18px] px-4 py-3'}`}>
      <div className="flex-1 min-w-0">
        <div className={`${compact ? 'text-[15px]' : 'text-[16px]'} font-semibold text-text`}>Rotate on first point</div>
        {!compact && <div className="text-[14px] text-dim mt-0.5">The receiving team rotates before its first serve.</div>}
      </div>
      <Switch on={on} onChange={onChange} label="Rotate on first point" tone={tone} />
    </div>
  )
}

/** One-time battery tip. */
export function BatteryTip({ onDismiss }) {
  return (
    <div className="bg-surface rounded-[18px] px-4 pt-3.5 pb-1">
      <div className={`${KICKER} text-dim flex items-center gap-1.5`}>
        <BatteryMedium size={16} className="shrink-0" /> Before you start
      </div>
      <div className="text-[15px] text-text leading-snug mt-1">
        Charge your phone before scoring. If it runs out, pass the match to another phone with a QR.
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="h-11 text-[15px] font-semibold text-accent bg-transparent border-0 cursor-pointer p-0 active:opacity-70"
      >
        Got it
      </button>
    </div>
  )
}

/**
 * 56px start button for the bottom bar. `missing` is a short line shown
 * above it while the button is disabled ("Pick who serves first").
 */
export function StartButton({ onClick, disabled, tone = 'accent', missing }) {
  const c = toneOf(tone)
  return (
    <>
      {disabled && missing && (
        <div className="text-[14px] text-dim text-center pb-1.5">{missing}</div>
      )}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`w-full h-14 rounded-[16px] text-[17px] font-bold border-0 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:opacity-90 ${c.bg} ${c.on}`}
      >
        Start match
      </button>
    </>
  )
}

/** Quiet text button under the start button. */
export function QuietButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-11 text-[15px] font-semibold text-dim bg-transparent border-0 cursor-pointer flex items-center justify-center gap-2 active:text-text hover:text-text"
    >
      {children}
    </button>
  )
}

export const QrIcon = () => <QrCode size={17} />

/**
 * "Resume match?" screen for an unfinished saved match. `onScanQR` is
 * optional (league matches only). Without `onResume` only Discard (and
 * `onBack`, if given) show; title and labels can be changed.
 */
export function ResumePrompt({
  message, onResume, onScanQR, onDiscard, onBack, tone = 'accent',
  title = 'Resume match?', resumeLabel = 'Resume match', discardLabel = 'Discard and start new',
}) {
  const c = toneOf(tone)
  return (
    <div className="screen bg-bg text-text">
      <main className="screen__body px-4 flex flex-col justify-center">
        <div className="max-w-[440px] w-full mx-auto py-8">
          <RotateCcw size={28} className={`${c.text} mb-3`} />
          <div className={`${KICKER} text-dim mb-1`}>Saved on this phone</div>
          <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">{title}</h1>
          <p className="m-0 mt-2 text-[16px] text-dim leading-snug">{message}</p>
          <div className="flex flex-col gap-2 mt-8">
            {onResume && (
              <button
                type="button"
                onClick={onResume}
                className={`w-full h-14 rounded-[16px] text-[17px] font-bold border-0 cursor-pointer hover:opacity-90 ${c.bg} ${c.on}`}
              >
                {resumeLabel}
              </button>
            )}
            {onScanQR && (
              <button
                type="button"
                onClick={onScanQR}
                className="w-full h-12 rounded-[14px] bg-surface text-text text-[16px] font-semibold border-0 cursor-pointer flex items-center justify-center gap-2 hover:bg-alt"
              >
                <QrCode size={18} /> Scan a QR instead
              </button>
            )}
            <button
              type="button"
              onClick={onDiscard}
              className="w-full h-12 rounded-[14px] bg-transparent text-error text-[16px] font-semibold border-0 cursor-pointer mt-2 hover:bg-error/10"
            >
              {discardLabel}
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="w-full h-12 rounded-[14px] bg-transparent text-dim text-[16px] font-semibold border-0 cursor-pointer hover:bg-surface"
              >
                Back to tournament
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

/**
 * Full-screen stop for the match screens: "Access denied", "Match not
 * found"… a Bebas title, one dim sentence and a way back.
 */
export function GuardScreen({ title, text, backLabel, onBack, tone = 'accent' }) {
  const c = toneOf(tone)
  return (
    <div className="flex flex-col items-center justify-center min-h-[100dvh] bg-bg text-text gap-2 px-6 text-center">
      <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">{title}</h1>
      {text && <p className="m-0 text-[15px] text-dim max-w-[300px]">{text}</p>}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className={`mt-3 h-11 px-2 text-[15px] font-semibold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1.5 active:opacity-70 ${c.text}`}
        >
          <ArrowLeft size={18} className="shrink-0" /> {backLabel}
        </button>
      )}
    </div>
  )
}

/**
 * One team's serving order as numbered chips (1 Laura, 2 Santi…), in the
 * order saved from last time, so most matches need no tap. "Reorder" turns
 * the chips into a pick: tap the players in the order they serve; the last
 * one fills in by itself (one tap for a pair, three for a team of 4).
 * `subtitle` goes under the team's name (players of a team of 3+).
 */
export function ServeOrderPicker({ teamNum, teamName, order, playerName, onChange, tone = 'accent' }) {
  const c = colourOf(teamNum, tone)
  const [picking, setPicking] = useState(null) // null | ids tapped so far
  const ordinal = (n) => ['1st', '2nd', '3rd'][n - 1] || `${n}th`

  const tap = (pid) => {
    if (!picking || picking.includes(pid)) return
    const next = [...picking, pid]
    if (next.length >= order.length - 1) {
      const rest = order.filter(p => !next.includes(p))
      onChange([...next, ...rest])
      setPicking(null)
    } else {
      setPicking(next)
    }
  }

  return (
    <div className="flex-1 min-w-0 bg-surface rounded-[16px] pl-4 pr-2 pt-1.5 pb-3">
      <div className="flex items-center gap-2 min-h-11">
        <div className="flex-1 min-w-0">
          <div className={`font-display text-[22px] leading-none truncate ${c.text}`}>{teamName}</div>
          {picking && (
            <div className={`text-[14px] font-bold mt-1 ${c.text}`}>Tap who serves {ordinal(picking.length + 1)}</div>
          )}
        </div>
        {order.length > 1 && (
          <button
            type="button"
            onClick={() => setPicking(picking ? null : [])}
            className="h-11 px-3 shrink-0 whitespace-nowrap bg-transparent border-0 cursor-pointer text-[15px] font-semibold text-dim hover:text-text active:opacity-70"
          >
            {picking ? 'Cancel' : 'Reorder'}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 mt-0.5 pr-2">
        {order.map((pid, idx) => {
          const pickedAt = picking ? picking.indexOf(pid) : idx
          const numbered = pickedAt >= 0
          return (
            <button
              key={pid}
              type="button"
              onClick={() => tap(pid)}
              disabled={!picking || numbered}
              aria-label={picking ? `${playerName(pid)}${numbered ? `, serves ${ordinal(pickedAt + 1)}` : ''}` : `${playerName(pid)} serves ${ordinal(idx + 1)}`}
              className={`min-w-0 max-w-full h-11 rounded-full pl-1 pr-3.5 flex items-center gap-2 text-[15px] font-bold text-text cursor-pointer disabled:cursor-default ${picking && !numbered ? 'bg-transparent border-2 border-dashed border-line active:bg-alt' : 'bg-alt border-2 border-transparent'}`}
            >
              {numbered ? (
                <span className={`w-[26px] h-[26px] shrink-0 rounded-full ${c.bg} ${c.on} font-display text-[18px] leading-none flex items-center justify-center`}>{pickedAt + 1}</span>
              ) : (
                <span className="w-[26px] h-[26px] shrink-0 rounded-full border-2 border-line" />
              )}
              <span className="truncate">{playerName(pid)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const setsLabel = (n) => (n > 1 ? `Best of ${n}` : '1 set')

/**
 * Sets for this match as a small chip for the setup's top bar ("Best of 3 ⌄",
 * or "1 set · this match" when it differs from the tournament). Tapping it
 * toggles `open`, which shows SetsPanel at the top of the screen.
 */
export function SetsChip({ value, tournamentValue, open, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={`Sets for this match: ${setsLabel(value)}. Change`}
      className="h-9 pl-3 pr-2 rounded-full bg-surface border-0 cursor-pointer text-[13px] font-bold text-text inline-flex items-center gap-1 whitespace-nowrap hover:bg-alt active:bg-alt"
    >
      {setsLabel(value)}{value !== tournamentValue ? ' · this match' : ''}
      <ChevronDown size={15} className={`shrink-0 text-dim transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
  )
}

/** The choice behind SetsChip: 1 set or best of 3, the tournament's marked. */
export function SetsPanel({ value, tournamentValue, onChange, onDone, tone = 'accent' }) {
  const c = toneOf(tone)
  return (
    <div className="bg-surface rounded-[16px] pl-4 pr-2 py-1.5">
      <div className="flex items-center">
        <span className={`${KICKER} text-dim flex-1`}>Sets for this match</span>
        <button
          type="button"
          onClick={onDone}
          className="h-11 px-2 bg-transparent border-0 cursor-pointer text-[15px] font-semibold text-dim hover:text-text active:opacity-70"
        >
          Done
        </button>
      </div>
      <div role="radiogroup" aria-label="Sets for this match" className="grid grid-cols-2 gap-1 bg-bg rounded-full p-1 mr-2 mb-1.5">
        {[1, 3].map(n => {
          const on = value === n
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(n)}
              className={`h-10 rounded-full border-0 cursor-pointer text-[15px] font-bold truncate px-2 ${on ? `${c.bg} ${c.on}` : 'bg-transparent text-dim hover:text-text'}`}
            >
              {setsLabel(n)}{n === tournamentValue ? ' · tournament' : ''}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * One small labelled row with a two-way segmented choice ("Serves first:
 * Team 4 | Team 7"). `options` = [{ key, label, teamNum }]; the picked one
 * fills with its team's colour. `sub` is a small coloured line under the
 * label (whose side it is). `disabled` greys the choice out.
 */
export function SegmentRow({ label, sub, subTeamNum, options, selected, onSelect, disabled = false, tone = 'accent' }) {
  const subC = colourOf(subTeamNum, tone)
  return (
    <div className="flex items-center gap-3">
      <div className="w-[92px] shrink-0 min-w-0">
        <div className="text-[15px] font-semibold text-text leading-tight">{label}</div>
        {sub && <div className={`text-[13px] font-semibold truncate mt-0.5 ${subC.text}`}>{sub}</div>}
      </div>
      <div
        role="radiogroup"
        aria-label={label}
        className={`flex-1 min-w-0 grid grid-cols-2 gap-1 bg-surface rounded-full p-1 ${disabled ? 'opacity-40' : ''}`}
      >
        {options.map(o => {
          const c = colourOf(o.teamNum, tone)
          const on = !disabled && selected === o.key
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onSelect(o.key)}
              className={`min-w-0 h-11 rounded-full border-0 cursor-pointer text-[15px] font-bold px-2 truncate disabled:cursor-not-allowed ${on ? `${c.bg} ${c.on}` : 'bg-transparent text-dim enabled:hover:text-text enabled:active:bg-alt'}`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
