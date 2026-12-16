/**
 * Mixto pieces for the pre-match screens (match setup and the resume prompt).
 * Pure presentation: every handler comes from the caller, so the league,
 * local and free-play setups keep their own logic and share one look.
 */
import { ArrowUp, ArrowLeftRight, RotateCcw, QrCode, Volleyball, BatteryMedium } from 'lucide-react'
import { PageNav, PageTitle, GroupLabel, Switch } from '../mixto/MixtoParts'

const TEAM = {
  1: { text: 'text-accent', bg: 'bg-accent', soft: 'bg-accent/15', ring: 'ring-accent' },
  2: { text: 'text-free',   bg: 'bg-free',   soft: 'bg-free/15',   ring: 'ring-free' },
}

/** Page frame: back button, big title, scrolling body and a fixed bottom bar. */
export function SetupShell({ onBack, title, subtitle, children, bottom }) {
  return (
    <div className="screen bg-bg text-text">
      <PageNav onBack={onBack} />
      <main className="screen__body px-4">
        <div className="max-w-[440px] w-full mx-auto pb-6 md:max-w-[680px] md:pt-4">
          <PageTitle title={title} subtitle={subtitle} />
          <div className="flex flex-col gap-6">{children}</div>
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
      <span className="font-semibold text-accent">{t1Name}</span>
      <span className="text-dim"> vs </span>
      <span className="font-semibold text-free">{t2Name}</span>
    </span>
  )
}

/** Section with a heading and its content. */
export function SetupSection({ title, hint, children }) {
  return (
    <section>
      <GroupLabel>{title}</GroupLabel>
      {children}
      {hint && <div className="text-[13px] text-dim mt-2 px-1">{hint}</div>}
    </section>
  )
}

/**
 * One team's serving order: numbered rows, the first one tinted, an up
 * arrow on every row but the first. `onSwap` adds a "Swap order" button.
 */
export function ServeOrderCard({ teamNum, teamName, order, playerName, onMoveUp, onSwap }) {
  const c = TEAM[teamNum]
  return (
    <div className="flex-1 min-w-0 bg-surface rounded-[18px] p-3 md:p-4">
      <div className={`text-[14px] font-bold truncate mb-2 px-1 md:text-[16px] md:mb-3 ${c.text}`}>{teamName}</div>
      <div className="flex flex-col gap-1.5">
        {order.map((pid, idx) => (
          <div
            key={pid}
            className={`flex items-center gap-2 min-h-[48px] pl-2 pr-1 rounded-[12px] ${idx === 0 ? c.soft : 'bg-alt/60'}`}
          >
            <span className={`w-6 h-6 rounded-full text-[13px] font-bold flex items-center justify-center shrink-0 ${idx === 0 ? `${c.bg} text-white` : 'bg-surface text-dim'}`}>
              {idx + 1}
            </span>
            <span className={`text-[15px] font-semibold truncate flex-1 md:text-[16px] ${idx === 0 ? c.text : 'text-text'}`}>
              {playerName(pid)}
            </span>
            {idx > 0 && (
              <button
                type="button"
                onClick={() => onMoveUp(idx)}
                aria-label="Move up"
                className="w-10 h-10 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-dim active:bg-surface shrink-0 hover:bg-surface hover:text-text"
              >
                <ArrowUp size={18} />
              </button>
            )}
          </div>
        ))}
        {onSwap && order.length > 1 && (
          <button
            type="button"
            onClick={onSwap}
            className="mt-1 h-10 rounded-[12px] bg-alt/60 text-dim text-[14px] font-semibold flex items-center justify-center gap-1.5 border-0 cursor-pointer active:bg-alt hover:bg-alt hover:text-text"
          >
            <ArrowLeftRight size={15} /> Swap order
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * Two big side-by-side choices. `options` = [{ key, label, teamNum, icon }];
 * the selected one fills with its team colour.
 */
export function ChoicePair({ options, selected, onSelect }) {
  return (
    <div className="flex gap-2">
      {options.map(o => {
        const c = TEAM[o.teamNum || 1]
        const on = selected === o.key
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onSelect(o.key)}
            className={`flex-1 min-w-0 h-14 px-3 rounded-[16px] text-[16px] font-bold flex items-center justify-center gap-2 border-0 cursor-pointer transition-colors md:h-16 md:text-[17px] ${on ? `${c.bg} text-white` : 'bg-surface text-text active:bg-alt hover:bg-alt'}`}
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
export function RotateRow({ on, onChange }) {
  return (
    <div className="bg-surface rounded-[18px] px-4 py-3 flex items-center gap-4">
      <div className="flex-1 min-w-0">
        <div className="text-[16px] font-semibold text-text">Rotate on first point</div>
        <div className="text-[14px] text-dim mt-0.5">Receiving team rotates before their first serve.</div>
      </div>
      <Switch on={on} onChange={onChange} label="Rotate on first point" />
    </div>
  )
}

/** One-time battery tip. */
export function BatteryTip({ onDismiss }) {
  return (
    <div className="bg-surface rounded-[18px] p-4 flex gap-3 items-start">
      <span className="w-9 h-9 rounded-[10px] bg-accent/15 text-accent flex items-center justify-center shrink-0">
        <BatteryMedium size={20} />
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[16px] font-semibold text-text">Check your battery</div>
        <div className="text-[14px] text-dim leading-snug mt-0.5">
          Make sure your phone is charged before scoring. If it dies, export the score with a QR so someone else can take over.
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-2 text-[15px] font-bold text-accent bg-transparent border-0 cursor-pointer p-0 hover:underline"
        >
          Got it
        </button>
      </div>
    </div>
  )
}

/** 56px start button for the bottom bar. */
export function StartButton({ onClick, disabled, tone = 'accent' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full h-14 rounded-[16px] text-white text-[17px] font-bold border-0 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:opacity-90 ${tone === 'free' ? 'bg-free' : 'bg-accent'}`}
    >
      Start match
    </button>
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
 * optional (league matches only).
 */
export function ResumePrompt({ message, onResume, onScanQR, onDiscard, tone = 'accent' }) {
  return (
    <div className="screen bg-bg text-text">
      <main className="screen__body px-4 flex flex-col justify-center">
        <div className="max-w-[440px] w-full mx-auto py-8">
          <span className={`w-14 h-14 rounded-[16px] flex items-center justify-center mb-4 ${tone === 'free' ? 'bg-free/15 text-free' : 'bg-accent/15 text-accent'}`}>
            <RotateCcw size={28} />
          </span>
          <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight">Resume match?</h1>
          <p className="m-0 mt-1.5 text-[16px] text-dim">{message}</p>
          <div className="flex flex-col gap-2 mt-8">
            <button
              type="button"
              onClick={onResume}
              className={`w-full h-14 rounded-[16px] text-white text-[17px] font-bold border-0 cursor-pointer hover:opacity-90 ${tone === 'free' ? 'bg-free' : 'bg-accent'}`}
            >
              Resume match
            </button>
            {onScanQR && (
              <button
                type="button"
                onClick={onScanQR}
                className="w-full h-12 rounded-[14px] bg-surface text-text text-[16px] font-semibold border-0 cursor-pointer flex items-center justify-center gap-2 hover:bg-alt"
              >
                <QrCode size={18} /> Scan QR instead
              </button>
            )}
            <button
              type="button"
              onClick={onDiscard}
              className="w-full h-12 rounded-[14px] bg-transparent text-error text-[16px] font-semibold border-0 cursor-pointer mt-2 hover:bg-error/10"
            >
              Discard and start new
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
