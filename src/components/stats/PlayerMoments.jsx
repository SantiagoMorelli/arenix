import { calcPlayerMoments } from "../../lib/matchStats";
import { POINT_TYPE_BY_ID, ERROR_SUBTYPE_BY_ID, normalizeErrorType } from "./pointTypes";

/**
 * "Key moments" list for one player: every point they scored or errored,
 * one row each — the time, the running score in big numbers, what it was
 * ("Spike", "Serve error") and, for points played under pressure, a word
 * for it (Match point, Set point, Tied, Clutch). Rows are tappable →
 * onPointSelect(pointId) highlights the point in Match Flow.
 *
 * Shared by MatchHighlights (MVP detail) and TopPerformers (expanded player).
 *
 * Props:
 *   pid             string
 *   pointLog        array
 *   isTeam1         bool         — accent color for scored moments
 *   fmt             fn(ts)       — elapsed-time formatter
 *   selectedPointId string|null
 *   onPointSelect   fn(id|null)
 *   pressureTags    { [pointId]: tag } from calcPressureTags
 */

const PRESSURE_LABEL = {
  match_point: { label: "Match point", cls: "text-success" },
  set_point:   { label: "Set point",   cls: "text-success" },
  tied:        { label: "Tied",        cls: "text-dim" },
  clutch:      { label: "Clutch",      cls: "text-dim" },
};

export default function PlayerMoments({
  pid, pointLog, isTeam1, fmt,
  selectedPointId, onPointSelect,
  pressureTags = {},
}) {
  const moments = calcPlayerMoments(pid, pointLog);
  const accent = isTeam1 ? "text-accent" : "text-free";

  if (moments.length === 0) {
    return <div className="text-[14px] text-dim text-center py-2">No moments to show.</div>;
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Key moments</span>
        <span className="text-[12px] text-dim">Tap one to find it</span>
      </div>
      <ul className="m-0 p-0 list-none">
        {moments.map((m, i) => {
          const isSelected = selectedPointId === m.id;
          const isError = m.kind === "error";
          const tone = isError ? "text-error" : accent;
          const errSub = isError ? normalizeErrorType(m.errorType) : null;
          const ptLabel = isError
            ? (errSub === "untyped" ? "Error" : `${ERROR_SUBTYPE_BY_ID[errSub].label} error`)
            : (POINT_TYPE_BY_ID[m.pointType]?.label || "Point");
          const badge = PRESSURE_LABEL[pressureTags[m.id]];
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onPointSelect?.(isSelected ? null : m.id)}
                aria-pressed={isSelected}
                className={`w-full flex items-center gap-3 min-h-11 px-2 border-0 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text ${
                  isSelected ? "bg-alt rounded-[12px]" : "bg-transparent"
                } ${i < moments.length - 1 && !isSelected ? "border-b border-line" : ""}`}
              >
                <span className="w-11 shrink-0 text-[13px] text-dim tabular-nums">{fmt(m.timestamp) || "—"}</span>
                <span className="w-14 shrink-0 font-display text-[20px] leading-none">
                  <span className="text-accent">{m.t1}</span>
                  <span className="text-dim">-</span>
                  <span className="text-free">{m.t2}</span>
                </span>
                <span className={`flex-1 min-w-0 truncate text-[14px] font-semibold ${tone}`}>{ptLabel}</span>
                {badge && (
                  <span className={`shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase ${badge.cls}`}>
                    {badge.label}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
