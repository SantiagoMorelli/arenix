import { useState, useId } from "react";
import { ChevronDown } from "lucide-react";
import { calcPlayerMoments } from "../../lib/matchStats";
import { POINT_TYPE_BY_ID, ERROR_SUBTYPE_BY_ID, normalizeErrorType } from "./pointTypes";

/**
 * Marcador expandable row for the match stats: the whole header is a button,
 * a ChevronDown on the right turns when open, and the body opens in place
 * inside the same card (grid-rows trick, no measuring).
 *
 * Props:
 *   header         ReactNode  — collapsed-state content (left of chevron)
 *   children       ReactNode  — expanded-state content (revealed below)
 *   defaultOpen    boolean    — start expanded (default false)
 *   open           boolean    — optional: control it from outside
 *   onOpenChange   fn(bool)   — optional: called with the next open state
 *   className      string     — extra classes on the outer wrapper
 *   chevronColor   string     — Tailwind color class for the chevron (default text-dim)
 *   ariaLabel      string     — accessible label for the toggle button
 *
 * This file also holds the pieces the match stats build their lists from:
 * StatExpandRow (kicker + title + big number, opening in place), MomentList /
 * PlayerMomentList (one line per point: score in Bebas, what happened in
 * words, a pressure tag, the match clock) and ScoreText.
 */
export default function ExpandableStatCard({
  header,
  children,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  className = "",
  chevronColor = "text-dim",
  ariaLabel,
}) {
  const [openState, setOpenState] = useState(defaultOpen);
  const controlled = typeof openProp === "boolean";
  const open = controlled ? openProp : openState;
  const bodyId = useId();

  const toggle = () => {
    const next = !open;
    if (!controlled) setOpenState(next);
    onOpenChange?.(next);
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={bodyId}
        aria-label={ariaLabel}
        className="w-full flex items-center gap-3 bg-transparent border-0 p-0 text-left cursor-pointer active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[12px]"
      >
        <div className="flex-1 min-w-0">{header}</div>
        <ChevronDown
          size={18}
          className={`${chevronColor} shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>

      <div
        id={bodyId}
        className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden min-h-0">
          <div className="pb-3">{children}</div>
        </div>
      </div>
    </div>
  );
}

// ── Stat line ──────────────────────────────────────────────────────────────

/**
 * One stat line of a Marcador card: optional kicker, a title (who/what) and a
 * big Bebas number with an optional unit. With children it is an expand row
 * that opens them in place; without, a plain line (padded so its number
 * lines up with the expand rows' numbers).
 */
export function StatExpandRow({
  label, title, titleClass = "text-text", value, unit, children, last, ariaLabel,
}) {
  const header = (
    <span className="flex items-center gap-3 py-3">
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        {label && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{label}</span>}
        <span className={`text-[16px] font-semibold truncate ${titleClass}`}>{title}</span>
      </span>
      {value != null && (
        <span className="shrink-0 flex items-baseline gap-1">
          <span className="font-display text-[30px] leading-none text-text">{value}</span>
          {unit && <span className="text-[13px] text-dim">{unit}</span>}
        </span>
      )}
    </span>
  );
  const border = last ? "" : "border-b border-line";
  if (!children) {
    return <div className={`${border} pr-[30px]`}>{header}</div>;
  }
  return (
    <ExpandableStatCard className={border} header={header} ariaLabel={ariaLabel}>
      {children}
    </ExpandableStatCard>
  );
}

// ── Moment lists ───────────────────────────────────────────────────────────

const TONE_TEXT = {
  accent:  "text-accent",
  free:    "text-free",
  error:   "text-error",
  success: "text-success",
  dim:     "text-dim",
  text:    "text-text",
};

/** "12–10" in Bebas, each side in its team colour. */
export function ScoreText({ t1, t2, className = "text-[22px]" }) {
  return (
    <span className={`font-display leading-none whitespace-nowrap ${className}`}>
      <span className="text-accent">{t1}</span>
      <span className="text-dim">–</span>
      <span className="text-free">{t2}</span>
    </span>
  );
}

/**
 * A list of points behind a number ("biggest lead reached at…").
 *   items: [{ id, t1, t2, what, tone?, tag?, tagTone?, time? }]
 *   title, aside: optional small heading line ("6 in a row", "Tap to find")
 *   selectedId / onSelect: when given, rows are buttons that pick a point
 *   (the match's score chart highlights it).
 */
export function MomentList({ items, title, aside, selectedId = null, onSelect }) {
  if (!items?.length) return null;
  return (
    <div className="bg-alt rounded-[14px] px-3.5 py-1">
      {(title || aside) && (
        <div className="flex items-baseline justify-between gap-3 pt-2.5 pb-1">
          {title && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{title}</span>}
          {aside && <span className="text-[12px] text-dim shrink-0">{aside}</span>}
        </div>
      )}
      <ul className="m-0 p-0 list-none">
        {items.map(it => {
          const selectable = typeof onSelect === "function";
          const isSelected = selectable && selectedId === it.id;
          const body = (
            <>
              <ScoreText t1={it.t1} t2={it.t2} className="text-[22px] w-[62px] shrink-0" />
              <span className="flex-1 min-w-0 flex flex-col">
                <span className={`text-[15px] font-semibold truncate ${TONE_TEXT[it.tone] || "text-text"}`}>{it.what}</span>
                {it.tag && (
                  <span className={`text-[12px] font-semibold tracking-[0.08em] uppercase ${TONE_TEXT[it.tagTone] || "text-dim"}`}>{it.tag}</span>
                )}
              </span>
              {it.time && <span className="shrink-0 text-[13px] text-dim tabular-nums">{it.time}</span>}
            </>
          );
          return (
            <li key={it.id} className="border-b border-line last:border-b-0">
              {selectable ? (
                <button
                  type="button"
                  onClick={() => onSelect(isSelected ? null : it.id)}
                  aria-pressed={isSelected}
                  className={`w-[calc(100%+1rem)] flex items-center gap-3 py-2.5 -mx-2 px-2 border-0 rounded-[10px] text-left cursor-pointer active:opacity-70 ${isSelected ? "bg-surface" : "bg-transparent"}`}
                >
                  {body}
                </button>
              ) : (
                <div className="flex items-center gap-3 py-2.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const PRESSURE_TAGS = {
  match_point: { label: "Match point", tone: "success" },
  set_point:   { label: "Set point",   tone: "success" },
  tied:        { label: "Tied score",  tone: "dim" },
  clutch:      { label: "Close score", tone: "dim" },
};

/** What happened on a point, in words: "Spike", "Serve error", "Error". */
function pointWords(entry, asError = false) {
  if (asError) {
    const sub = ERROR_SUBTYPE_BY_ID[normalizeErrorType(entry.errorType)];
    return sub && !["other", "untyped"].includes(sub.id) ? `${sub.label} error` : "Error";
  }
  return POINT_TYPE_BY_ID[entry.pointType]?.label || "Point";
}

/**
 * Every point one player scored or gave away, as a MomentList. Same props as
 * the older PlayerMoments (plus an optional `hint` line), so the MVP row and
 * the player rows share it.
 */
export function PlayerMomentList({
  pid, pointLog, isTeam1, fmt,
  selectedPointId, onPointSelect,
  pressureTags = {},
  hint = null,
}) {
  const moments = calcPlayerMoments(pid, pointLog);
  if (moments.length === 0) {
    return <div className="bg-alt rounded-[14px] px-3.5 py-3 text-[14px] text-dim">No points recorded for this player.</div>;
  }
  const items = moments.map(m => {
    const isError = m.kind === "error";
    const tag = PRESSURE_TAGS[pressureTags[m.id]];
    return {
      id: m.id,
      t1: m.t1,
      t2: m.t2,
      what: pointWords(m, isError),
      tone: isError ? "error" : (isTeam1 ? "accent" : "free"),
      tag: tag?.label,
      tagTone: tag?.tone,
      time: fmt?.(m.timestamp) || null,
    };
  });
  return (
    <MomentList
      items={items}
      title="Every point"
      aside={hint}
      selectedId={selectedPointId}
      onSelect={onPointSelect}
    />
  );
}
