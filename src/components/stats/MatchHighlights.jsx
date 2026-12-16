import { formatDuration } from "../../lib/utils";
import {
  calcLeadMoments, calcLeadChangeList,
} from "../../lib/matchStats";
import { StatExpandRow, MomentList, PlayerMomentList } from "./ExpandableStatCard";
import { SectionLabelWithHelp } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";

/**
 * Highlights (Marcador list): who was the MVP, the biggest lead and how often
 * the lead changed hands. Each line opens in place to list the points behind
 * it; tapping one of those points calls `onPointSelect(pointId)`, which the
 * parent uses to show it on the score chart.
 *
 * Props:
 *   pointLog          array
 *   mvp               { pid, net } | null
 *   leadStats         { maxLead, maxLeadTeam, changes }
 *   t1Ids             string[]
 *   getPlayer         fn(id)
 *   getTeam           fn(id)
 *   team1Id           string
 *   team2Id           string
 *   selectedPointId   string|null  — point currently shown on the chart
 *   onPointSelect     fn(id|null)  — show a point on the chart
 *   pressureTags      { [pointId]: tag } from calcPressureTags
 */
const HINT = "Tap to see it on the chart";

export default function MatchHighlights({
  pointLog, mvp, leadStats, t1Ids, getPlayer, getTeam, team1Id, team2Id,
  selectedPointId, onPointSelect, pressureTags,
  helpMode = false, scoringLevel = 3,
}) {
  const tName = id => getTeam(id)?.name || "?";
  const firstName = id => (getPlayer(id)?.name || "?").split(" ")[0];

  const startTs = pointLog[0]?.timestamp;
  const fmt = (ts) => (startTs && ts) ? formatDuration(ts - startTs) : null;

  const mvpIsTeam1 = mvp ? t1Ids.includes(mvp.pid) : false;
  const teamColor = (n) => n === 1 ? "text-accent" : n === 2 ? "text-free" : "text-text";

  const { maxLead, maxLeadTeam, changes } = leadStats;
  const changesTitle = changes === 0
    ? "One team led all the way"
    : changes >= 4 ? "Back and forth" : "A few swings";

  const showMvp = scoringLevel >= 2;

  return (
    <>
      <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.matchHighlights}>
        Highlights
      </SectionLabelWithHelp>

      <div className="bg-surface rounded-[18px] px-4 mb-4">
        {showMvp && (
          <StatExpandRow
            label="MVP"
            title={mvp ? firstName(mvp.pid) : "No player data"}
            titleClass={mvp ? teamColor(mvpIsTeam1 ? 1 : 2) : "text-dim"}
            value={mvp ? `${mvp.net > 0 ? "+" : ""}${mvp.net}` : null}
            unit="net"
            ariaLabel="Show the MVP's points"
          >
            {mvp && (
              <PlayerMomentList
                pid={mvp.pid}
                isTeam1={mvpIsTeam1}
                pointLog={pointLog}
                fmt={fmt}
                selectedPointId={selectedPointId}
                onPointSelect={onPointSelect}
                pressureTags={pressureTags}
                hint={HINT}
              />
            )}
          </StatExpandRow>
        )}

        <StatExpandRow
          label="Biggest lead"
          title={maxLead > 0 ? tName(maxLeadTeam === 1 ? team1Id : team2Id) : "Always level"}
          titleClass={maxLead > 0 ? teamColor(maxLeadTeam) : "text-dim"}
          value={maxLead > 0 ? `+${maxLead}` : null}
          ariaLabel="Show when the biggest lead happened"
        >
          {maxLead > 0 && (
            <LeadMomentsDetail
              pointLog={pointLog}
              tName={tName}
              team1Id={team1Id}
              team2Id={team2Id}
              fmt={fmt}
              selectedPointId={selectedPointId}
              onPointSelect={onPointSelect}
            />
          )}
        </StatExpandRow>

        <StatExpandRow
          label="Lead changes"
          title={changesTitle}
          value={changes}
          last
          ariaLabel="Show every lead change"
        >
          {changes > 0 && (
            <LeadChangesDetail
              pointLog={pointLog}
              tName={tName}
              team1Id={team1Id}
              team2Id={team2Id}
              fmt={fmt}
              selectedPointId={selectedPointId}
              onPointSelect={onPointSelect}
            />
          )}
        </StatExpandRow>
      </div>
    </>
  );
}

// ── Biggest lead detail ────────────────────────────────────────────────────

function LeadMomentsDetail({ pointLog, tName, team1Id, team2Id, fmt, selectedPointId, onPointSelect }) {
  const moments = calcLeadMoments(pointLog);
  if (moments.length === 0) return null;
  const items = moments.map(m => ({
    id: m.pointId,
    t1: m.t1,
    t2: m.t2,
    what: `+${m.lead} ${tName(m.team === 1 ? team1Id : team2Id)}`,
    tone: m.team === 1 ? "accent" : "free",
    time: fmt(m.timestamp),
  }));
  return (
    <MomentList
      items={items}
      title={moments.length === 1 ? "Reached once" : `Reached ${moments.length} times`}
      aside={HINT}
      selectedId={selectedPointId}
      onSelect={onPointSelect}
    />
  );
}

// ── Lead changes detail ────────────────────────────────────────────────────

function LeadChangesDetail({ pointLog, tName, team1Id, team2Id, fmt, selectedPointId, onPointSelect }) {
  const changes = calcLeadChangeList(pointLog);
  if (changes.length === 0) return null;
  const items = changes.map(c => ({
    id: c.pointId,
    t1: c.t1,
    t2: c.t2,
    what: `${tName(c.toTeam === 1 ? team1Id : team2Id)} took the lead`,
    tone: c.toTeam === 1 ? "accent" : "free",
    time: fmt(c.timestamp),
  }));
  return (
    <MomentList
      items={items}
      title={`${changes.length} lead ${changes.length === 1 ? "change" : "changes"}`}
      aside={HINT}
      selectedId={selectedPointId}
      onSelect={onPointSelect}
    />
  );
}
