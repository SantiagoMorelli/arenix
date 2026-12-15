import { Flame, Target, Zap, Shield, Hand } from "lucide-react";
import { AppCard } from "../ui-new";
import { formatDuration } from "../../lib/utils";
import ExpandableStatCard from "./ExpandableStatCard";
import PlayerMoments from "./PlayerMoments";
import { SectionLabelWithHelp } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";
import { ERROR_SUBTYPES, normalizeErrorType } from "./pointTypes";

/**
 * Top Performers card. Each player row is an ExpandableStatCard:
 *   collapsed = avatar + name + relative bar + secondary icons + PTS big + ERR
 *   expanded  = key-moments timeline (every point scored/errored with its
 *               point/error type and pressure badge, tappable → Match Flow
 *               highlight)
 */

const STAT_TYPES = [
  { key: "ace",   label: "Ace",   Icon: Target, textCls: "text-success",  bgCls: "bg-success/80"  },
  { key: "spike", label: "Spike", Icon: Zap,    textCls: "text-accent",   bgCls: "bg-accent/80"   },
  { key: "block", label: "Block", Icon: Shield, textCls: "text-free",     bgCls: "bg-free/80"     },
  { key: "tip",   label: "Tip",   Icon: Hand,   textCls: "text-dim",      bgCls: "bg-dim/60"      },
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
    const maxPts = Math.max(...ids.map(id => stat.playerPts[id] || 0), 1);

    return (
      <>
        <div className={`text-[13px] font-bold ${teamColor} mb-0.5 mt-2 first:mt-0 pl-[42px]`}>
          {tName(isTeam1 ? team1Id : team2Id)}
        </div>
        {ids.map(pid => (
          <ExpandableStatCard
            key={pid}
            ariaLabel={`Show stats for ${firstName(pid)}`}
            chevronColor={isTeam1 ? "text-accent/60" : "text-free/60"}
            className="border-b border-line/50 last:border-b-0"
            header={renderRow(pid, stat, isTeam1, mvp?.pid === pid, firstName, maxPts, errorsByType(pid), getPlayer(pid)?.avatarUrl)}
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

function renderRow(pid, stat, isTeam1, isMVP, firstName, maxPts, errBt = {}, photoUrl = null) {
  const pts = stat.playerPts[pid] || 0;
  const bt  = stat.playerByType[pid] || {};
  const err = stat.playerErrors[pid] || 0;

  const barPct    = maxPts > 0 ? Math.round((pts / maxPts) * 100) : 0;
  const initials  = firstName(pid).slice(0, 2).toUpperCase();
  const avatarBg  = isTeam1 ? "bg-accent/20 text-accent" : "bg-free/20 text-free";
  const ringCls   = isTeam1 ? "ring-accent/30" : "ring-free/30";
  const teamColor = isTeam1 ? "text-accent" : "text-free";
  const barFill   = isTeam1 ? "bg-accent/50" : "bg-free/50";

  const secondary = STAT_TYPES
    .map(s => ({ ...s, value: bt[s.key] || 0 }))
    .filter(s => s.value > 0);

  const errSecondary = ERROR_SUBTYPES
    .map(s => ({ ...s, value: errBt[s.id] || 0 }))
    .filter(s => s.value > 0);

  // Net points (pts − errors) — same measure the MVP is picked by.
  const net = pts - err;
  const netCls = net > 0
    ? "bg-success/15 text-success"
    : net < 0 ? "bg-error/15 text-error" : "bg-alt text-dim";

  return (
    <div className="flex items-center gap-2.5 py-2.5">
      {/* Avatar */}
      {photoUrl?.startsWith("http") ? (
        <img src={photoUrl} alt="" loading="lazy" className={`w-8 h-8 rounded-full object-cover flex-shrink-0 ring-1 ${ringCls}`} />
      ) : (
        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-[14px] font-bold ring-1 ${ringCls} ${avatarBg}`}>
          {initials}
        </div>
      )}

      {/* Name + bar + secondary stats */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1 mb-1">
          <span className="text-[14px] font-semibold text-text truncate">{firstName(pid)}</span>
          {isMVP && <Flame size={13} className={`flex-shrink-0 ${teamColor}`} />}
          <span className={`flex-shrink-0 text-[13px] font-bold px-1 py-px rounded-full ${netCls}`}>
            {net > 0 ? "+" : ""}{net} net
          </span>
        </div>
        <div className="h-[3px] bg-alt rounded-full mb-1.5 overflow-hidden">
          <div className={`h-full rounded-full ${barFill}`} style={{ width: `${barPct}%` }} />
        </div>
        {(secondary.length > 0 || errSecondary.length > 0) && (
          <div className="flex items-center gap-2">
            {secondary.map(s => (
              <span key={s.key} className={`flex items-center gap-0.5 ${s.textCls}`}>
                <s.Icon size={11} />
                <span className="text-[14px] font-semibold">{s.value}</span>
              </span>
            ))}
            {secondary.length > 0 && errSecondary.length > 0 && (
              <span className="w-px h-2 bg-line" />
            )}
            {errSecondary.map(s => (
              <span key={`err-${s.id}`} className="flex items-center gap-0.5 text-error">
                <s.icon size={11} />
                <span className="text-[14px] font-semibold">{s.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* PTS — dominant */}
      <div className="flex-shrink-0 text-right min-w-[30px]">
        <div className={`font-display text-[22px] leading-none ${teamColor}`}>{pts}</div>
        <div className="text-[12px] text-dim">pts</div>
      </div>

      {/* ERR — only when non-zero */}
      {err > 0 && (
        <div className="flex-shrink-0 text-right min-w-[24px]">
          <div className="font-display text-[18px] leading-none text-error">{err}</div>
          <div className="text-[12px] text-dim">err</div>
        </div>
      )}
    </div>
  );
}


