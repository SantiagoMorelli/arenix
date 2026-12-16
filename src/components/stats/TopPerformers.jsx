import { AppCard } from "../ui-new";
import { formatDuration } from "../../lib/utils";
import ExpandableStatCard from "./ExpandableStatCard";
import PlayerMoments from "./PlayerMoments";
import { SectionLabelWithHelp } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";
import { ERROR_SUBTYPES, normalizeErrorType } from "./pointTypes";

/**
 * Top Performers card. Each player row is an ExpandableStatCard:
 *   collapsed = name + MVP/net + what they scored in words + PTS big
 *   expanded  = key-moments timeline (every point scored/errored with its
 *               point/error type and pressure badge, tappable → Match Flow
 *               highlight)
 */

const STAT_TYPES = [
  { key: "ace",   label: "Ace"   },
  { key: "spike", label: "Spike" },
  { key: "block", label: "Block" },
  { key: "tip",   label: "Tip"   },
];

export default function TopPerformers({
  pointLog, s1, s2, t1Ids, t2Ids, mvp, getPlayer, getTeam, team1Id, team2Id,
  selectedPointId, onPointSelect, pressureTags,
  helpMode = false,
}) {
  const tName = id => getTeam(id)?.name || "?";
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

  const renderTeamSection = (ids, stat, isTeam1) => {
    if (ids.length === 0) return null;
    const teamColor = isTeam1 ? "text-accent" : "text-free";

    return (
      <>
        <div className={`text-[12px] font-semibold tracking-[0.08em] uppercase ${teamColor} mb-0.5 mt-3 first:mt-0`}>
          {tName(isTeam1 ? team1Id : team2Id)}
        </div>
        {ids.map(pid => (
          <ExpandableStatCard
            key={pid}
            ariaLabel={`Show stats for ${firstName(pid)}`}
            chevronColor={isTeam1 ? "text-accent/60" : "text-free/60"}
            className="border-b border-line/50 last:border-b-0"
            header={renderRow(pid, stat, isTeam1, mvp?.pid === pid, firstName, errorsByType(pid))}
          >
            <div className="bg-bg/60 rounded-[14px] px-3 py-2.5 mb-2">
              <PlayerMoments
                pid={pid}
                pointLog={pointLog}
                isTeam1={isTeam1}
                fmt={fmt}
                selectedPointId={selectedPointId}
                onPointSelect={onPointSelect}
                pressureTags={pressureTags}
              />
            </div>
          </ExpandableStatCard>
        ))}
      </>
    );
  };

  return (
    <AppCard className="px-3.5 py-3 mb-3">
      <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.topPerformers}>
        Top performers
      </SectionLabelWithHelp>
      {renderTeamSection(t1Ids, s1, true)}
      {renderTeamSection(t2Ids, s2, false)}
    </AppCard>
  );
}

// ── Row ────────────────────────────────────────────────────────────────────

/**
 * One player, scoreboard style: name (MVP mark, net points), what they scored
 * and erred in words, and their points as a big number.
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
    <div className="flex items-center gap-3 py-2.5">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[16px] font-semibold text-text truncate">{firstName(pid)}</span>
          {isMVP && <span className={`shrink-0 text-[12px] font-bold tracking-[0.08em] uppercase ${teamColor}`}>MVP</span>}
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
        <span className={`font-display text-[30px] leading-none ${teamColor}`}>{pts}</span>
        <span className="text-[12px] text-dim">pts</span>
      </div>
    </div>
  );
}
