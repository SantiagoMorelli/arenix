import { Check } from 'lucide-react'

const LEVELS = [
  { value: 1, kicker: 'Level 1', title: 'Basic',    sub: 'Team points only' },
  { value: 2, kicker: 'Level 2', title: 'Players',  sub: 'Points and who scored them' },
  { value: 3, kicker: 'Level 3', title: 'Detailed', sub: 'Who scored, how, errors and serves' },
]

/**
 * One list card with one row per scoring level (Marcador style). The picked
 * row shows like the viewer's own row: alt background, name in orange and a
 * "Selected" kicker.
 *
 * Props:
 *   value        number | null  — selected level (null = inherit)
 *   onChange     fn(value)
 *   showInherit  boolean        — prepend a "League default" option
 */
export default function ScoringLevelSelect({ value, onChange, showInherit = false }) {
  const options = showInherit
    ? [{ value: null, kicker: 'Inherit', title: 'League default', sub: 'Use the league’s level' }, ...LEVELS]
    : LEVELS

  return (
    <div role="radiogroup" className="bg-surface rounded-[18px] px-1.5 py-1.5 flex flex-col">
      {options.map((opt, i) => {
        const active = value === opt.value
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`w-full flex items-center gap-3 px-2.5 py-3 border-0 cursor-pointer text-left transition-colors ${
              active ? 'bg-alt rounded-[12px]' : 'bg-transparent hover:bg-alt/40 rounded-[12px]'
            } ${i < options.length - 1 && !active && options[i + 1]?.value !== value ? 'border-b border-line' : ''}`}
          >
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className={`text-[12px] font-semibold tracking-[0.08em] uppercase ${active ? 'text-text/75' : 'text-dim'}`}>{opt.kicker}</span>
              <span className={`text-[16px] leading-tight ${active ? 'font-bold text-accent' : 'font-semibold text-text'}`}>
                {opt.title}
              </span>
              <span className={`text-[13px] leading-snug ${active ? 'text-text/80' : 'text-dim'}`}>{opt.sub}</span>
            </span>
            {active && (
              <span className="shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-accent inline-flex items-center gap-1">
                <Check size={16} strokeWidth={3} className="shrink-0" /> Selected
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
