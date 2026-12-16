import { formatDuration } from "../../lib/utils";
import ExpandableStatCard, { PlayerMomentList } from "./ExpandableStatCard";
import { SectionLabelWithHelp } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";
import { ERROR_SUBTYPES, normalizeErrorType } from "./pointTypes";

/**
 * Top performers (Marcador list): every player of the match in one ranked
 * list, most points first, so "who played best" reads top-down. Each line is
 * an expand row:
 *   collapsed = name (team colour) + MVP + net, what they scored and erred in
 *               words, points as a big Bebas number
 *   expanded  = every point they won or gave away, with its pressure tag;
 *               tapping one highlights it on the score chart
 */

const STAT_TYPES = [
  { key: "ace",   label: "Ace"   },
  { key: "spike", label: "Spike" },
  { key: "block", label: "Block" },
  { key: "tip",   label: "Tip"   },
];

export default function TopPerformers({
  pointLog, s1, s2, t1Ids, t2Ids, mvp, getPlayer,
  selectedPointId, onPointSelect, pressureTags,
  helpMode = false,
}) {
  const firstName = id => (getPlayer(id)?.name || "?").split(" ")[0];

  const startTs = pointLog[0]?.timestamp;
  const fmt = (ts) => (startTs && ts) ? formatDuration(ts - startTs) : null;

  // Per-player error breakdown by subtype (spike/tip/serve/other/untyped).
  const errorsByType = (pid) => {
    const out = {};
    pointLog.forEach(e => {
      if (e.errorPlayerId === pid) {
        const sub = normalizeErrorType(e.errorType);
        out[sub] = (out[sub] || 0) + 1;
      }
    });
    return out;
  };

  const rows = [
    ...t1Ids.map(pid => ({ pid, stat: s1, isTeam1: true })),
    ...t2Ids.map(pid => ({ pid, stat: s2, isTeam1: false })),
  ].map(r => {
    const pts = r.stat.playerPts[r.pid] || 0;
    const err = r.stat.playerErrors[r.pid] || 0;
    return { ...r, pts, net: pts - err };
  }).sort((a, b) => b.pts - a.pts || b.net - a.net);

  if (rows.length === 0) return null;

  return (
    <>
      <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.topPerformers}>
        Top performers
      </SectionLabelWithHelp>
      <div className="bg-surface rounded-[18px] px-4 mb-4">
        {rows.map(({ pid, stat, isTeam1 }, i) => (
          <ExpandableStatCard
            key={pid}
            ariaLabel={`Show every point of ${firstName(pid)}`}
            className={i === rows.length - 1 ? "" : "border-b border-line"}
            header={renderRow(pid, stat, isTeam1, mvp?.pid === pid, firstName, errorsByType(pid))}
          >
            <PlayerMomentList
              pid={pid}
              pointLog={pointLog}
              isTeam1={isTeam1}
              fmt={fmt}
              selectedPointId={selectedPointId}
              onPointSelect={onPointSelect}
              pressureTags={pressureTags}
            />
          </ExpandableStatCard>
        ))}
      </div>
    </>
  );
}

// ── Row ────────────────────────────────────────────────────────────────────

/**
 * One player, scoreboard style: name in their team's colour (MVP mark, net
 * points), what they scored and erred in words, and their points as a big
 * number.
 */
function renderRow(pid, stat, isTeam1, isMVP, firstName, errBt = {}) {
  const pts = stat.playerPts[pid] || 0;
  const bt  = stat.playerByType[pid] || {};
  const err = stat.playerErrors[pid] || 0;
  const teamColor = isTeam1 ? "text-accent" : "text-free";

  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const scored = STAT_TYPES
    .filter(st => (bt[st.key] || 0) > 0)
    .map(st => plural(bt[st.key], st.label.toLowerCase()));
  const errs = ERROR_SUBTYPES
    .filter(st => (errBt[st.id] || 0) > 0)
    .map(st => ["other", "untyped"].includes(st.id)
      ? plural(errBt[st.id], "error")
      : plural(errBt[st.id], `${st.label.toLowerCase()} error`));

  const net = pts - err;

  return (
    <div className="flex items-center gap-3 py-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`text-[16px] font-semibold truncate ${teamColor}`}>{firstName(pid)}</span>
          {isMVP && <span className="shrink-0 text-[12px] font-bold tracking-[0.08em] uppercase text-text">MVP</span>}
          <span className={`shrink-0 text-[13px] font-semibold ${net > 0 ? "text-success" : net < 0 ? "text-error" : "text-dim"}`}>
            {net > 0 ? "+" : ""}{net} net
          </span>
        </div>
        {(scored.length > 0 || errs.length > 0) && (
          <div className="text-[13px] text-dim truncate">
            {scored.join(" · ")}
            {scored.length > 0 && errs.length > 0 && " · "}
            {errs.length > 0 && <span className="text-error">{errs.join(" · ")}</span>}
          </div>
        )}
      </div>
      <div className="shrink-0 flex items-baseline gap-1">
        <span className="font-display text-[30px] leading-none text-text">{pts}</span>
        <span className="text-[13px] text-dim">pts</span>
      </div>
    </div>
  );
}
