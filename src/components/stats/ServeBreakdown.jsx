import { useState } from "react";
import ExpandableStatCard, { ScoreText } from "./ExpandableStatCard";
import SegmentStrip from "./SegmentStrip";
import SplitBar from "./SplitBar";
import { formatDuration } from "../../lib/utils";
import { calcServeStats, calcServeTimeline } from "../../lib/matchStats";
import { POINT_TYPE_BY_ID } from "./pointTypes";
import { InfoPanel } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";

/**
 * Serves by player (Marcador list). Each line: the player's name in their
 * team's colour, how many serves / aces / serve errors in words, and the
 * share of their serves their team won as a big Bebas number (green 60%+,
 * red under 40%). Opening a line shows how the serves ended (one split bar
 * with a word legend) and every serve in order (solid won, hollow lost);
 * tap a serve to read it.
 *
 * It renders its own small "Serves by player" heading and goes inside the
 * card that holds the Serving section (GameStats owns the section title).
 */
export default function ServeBreakdown({ pointLog, allIds, t1Ids, getPlayer, helpMode = false }) {
  if (allIds.length === 0) return null;
  const firstName = id => (getPlayer(id)?.name || "?").split(" ")[0];
  const startTs = pointLog[0]?.timestamp;

  return (
    <div>
      <span className="block pt-3 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Serves by player</span>
      <InfoPanel open={helpMode}>{EXPLANATIONS.serveBreakdown}</InfoPanel>
      {allIds.map((pid, i) => {
        const isTeam1 = t1Ids.includes(pid);
        const sv = calcServeStats(pointLog, pid);
        return (
          <ExpandableStatCard
            key={pid}
            className={i === allIds.length - 1 ? "" : "border-b border-line"}
            ariaLabel={`Show serve detail for ${firstName(pid)}`}
            header={<PlayerServeRow sv={sv} isTeam1={isTeam1} name={firstName(pid)} />}
          >
            {sv.count > 0 ? (
              <ServeDetail
                pid={pid}
                pointLog={pointLog}
                startTs={startTs}
                stats={sv}
              />
            ) : (
              <div className="bg-alt rounded-[14px] px-3.5 py-3 text-[14px] text-dim">No serves recorded.</div>
            )}
          </ExpandableStatCard>
        );
      })}
    </div>
  );
}

// ── Collapsed row ──────────────────────────────────────────────────────────

function PlayerServeRow({ sv, isTeam1, name }) {
  const nameColor = isTeam1 ? "text-accent" : "text-free";
  const pctColor  = sv.pct >= 60 ? "text-success" : sv.pct >= 40 ? "text-text" : "text-error";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  return (
    <div className="flex items-center gap-3 py-3">
      <div className="flex-1 min-w-0">
        <span className={`block text-[16px] font-semibold truncate ${nameColor}`}>{name}</span>
        <span className="block text-[13px] text-dim truncate">
          {sv.count > 0 ? plural(sv.count, "serve") : "No serves"}
          {sv.aces > 0 && ` · ${plural(sv.aces, "ace")}`}
          {sv.errors > 0 && <span className="text-error"> · {plural(sv.errors, "error")}</span>}
        </span>
      </div>
      <div className="shrink-0 flex items-baseline gap-1">
        {sv.count > 0 ? (
          <>
            <span className={`font-display text-[30px] leading-none ${pctColor}`}>{sv.pct}%</span>
            <span className="text-[13px] text-dim">won</span>
          </>
        ) : (
          <span className="font-display text-[30px] leading-none text-dim">–</span>
        )}
      </div>
    </div>
  );
}

// ── Expanded detail ────────────────────────────────────────────────────────

function ServeDetail({ pid, pointLog, startTs, stats }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const timeline = calcServeTimeline(pid, pointLog);

  // Won = solid green, lost = hollow red: fill tells them apart, not colour alone.
  const stripItems = timeline.map((s, i) => ({
    key: s.id,
    colorClass: s.won ? "bg-success" : "bg-transparent border-2 border-error",
    ariaLabel: `Serve ${i + 1}, ${s.won ? "won" : "lost"} at ${s.t1}-${s.t2}`,
  }));

  const selectedIdx = timeline.findIndex(s => s.id === selectedKey);
  const selected = selectedIdx >= 0 ? timeline[selectedIdx] : null;

  const segments = [
    { value: stats.aces,       color: "bg-success",    label: "Aces" },
    { value: stats.inPlayWon,  color: "bg-success/45", label: "Won rally" },
    { value: stats.inPlayLost, color: "bg-error/45",   label: "Lost rally" },
    { value: stats.errors,     color: "bg-error",      label: "Errors" },
  ].filter(seg => seg.value > 0);

  const ptLabel = selected
    ? (POINT_TYPE_BY_ID[selected.pointType]?.label || selected.pointTypeLabel || "Point")
    : null;

  return (
    <div className="bg-alt rounded-[14px] px-3.5 py-3 flex flex-col gap-4">
      <div>
        <span className="block mb-2 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">How the serves ended</span>
        <SplitBar segments={segments} />
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3 mb-2">
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Serve by serve</span>
          <span className="flex items-center gap-3 text-[12px] font-semibold text-text">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-[3px] bg-success" />Won</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-[3px] border-2 border-error" />Lost</span>
          </span>
        </div>
        <SegmentStrip
          items={stripItems}
          selectedKey={selectedKey}
          onSelect={setSelectedKey}
          size="md"
        />
        {!selected && <span className="block mt-2 text-[12px] text-dim">Tap a serve to see it</span>}
        {selected && (
          <div className="flex items-center gap-3 mt-3 pt-3 border-t border-line">
            <ScoreText t1={selected.t1} t2={selected.t2} className="text-[22px] shrink-0" />
            <span className="flex-1 min-w-0 flex flex-col">
              <span className={`text-[15px] font-semibold ${selected.won ? "text-success" : "text-error"}`}>
                Serve {selectedIdx + 1} · {selected.won ? "Won" : "Lost"}
              </span>
              <span className="text-[13px] text-dim truncate">{ptLabel}</span>
            </span>
            {startTs && selected.timestamp ? (
              <span className="shrink-0 text-[13px] text-dim tabular-nums">{formatDuration(selected.timestamp - startTs)}</span>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
