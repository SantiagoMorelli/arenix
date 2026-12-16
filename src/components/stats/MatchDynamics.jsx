import { formatDuration } from "../../lib/utils";
import {
  calcBestStreakRun, calcTiedMoments, calcClutchMoments,
} from "../../lib/matchStats";
import { POINT_TYPE_BY_ID } from "./pointTypes";
import { StatExpandRow, MomentList } from "./ExpandableStatCard";
import { SectionLabelWithHelp } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";

/**
 * Match dynamics (Marcador list, Stats tab): best streak, times tied and
 * close points, each a line with its number in Bebas that opens in place to
 * list the points behind it. Lines with nothing behind them don't open.
 *
 * Props:
 *   pointLog   array
 *   s1, s2     team stat blobs (used for the Best Streak headline + label)
 *   getTeam    fn(id)
 *   getPlayer  fn(id)
 *   team1Id    string
 *   team2Id    string
 *   dynStats   { timesTied, closePoints }
 *   children   optional extra lines for the same card (e.g. timing rows)
 */
export default function MatchDynamics({
  pointLog, s1, s2, getTeam, getPlayer, team1Id, team2Id, dynStats,
  helpMode = false, children,
}) {
  const tName = id => getTeam(id)?.name || "?";
  const firstName = id => (getPlayer(id)?.name || "—").split(" ")[0];

  const startTs = pointLog[0]?.timestamp;
  const fmt = (ts) => (startTs && ts) ? formatDuration(ts - startTs) : null;

  const bestStreak = Math.max(s1.bestStreak, s2.bestStreak);
  const streakIsTeam1 = s1.bestStreak >= s2.bestStreak;

  const tiedTitle = dynStats.timesTied > 5
    ? "Neck and neck"
    : dynStats.timesTied >= 2 ? "Some tension"
    : dynStats.timesTied === 1 ? "Level once" : "Never level";

  const hasExtra = !!children;

  return (
    <>
      <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.matchDynamics}>
        Match dynamics
      </SectionLabelWithHelp>

      <div className="bg-surface rounded-[18px] px-4 mb-4">
        <StatExpandRow
          label="Best streak"
          title={bestStreak > 0 ? tName(streakIsTeam1 ? team1Id : team2Id) : "No points yet"}
          titleClass={bestStreak > 0 ? (streakIsTeam1 ? "text-accent" : "text-free") : "text-dim"}
          value={bestStreak}
          unit="in a row"
          ariaLabel="Show the best streak"
        >
          {bestStreak > 0 && (
            <BestStreakDetail
              pointLog={pointLog}
              tName={tName}
              team1Id={team1Id}
              team2Id={team2Id}
              firstName={firstName}
              fmt={fmt}
            />
          )}
        </StatExpandRow>

        <StatExpandRow
          label="Times tied"
          title={tiedTitle}
          value={dynStats.timesTied}
          ariaLabel="Show every tie"
        >
          {dynStats.timesTied > 0 && (
            <TiedDetail pointLog={pointLog} firstName={firstName} fmt={fmt} />
          )}
        </StatExpandRow>

        <StatExpandRow
          label="Close points"
          title="Score within 2 points"
          value={dynStats.closePoints}
          last={!hasExtra}
          ariaLabel="Show the close points"
        >
          {dynStats.closePoints > 0 && (
            <ClutchDetail
              pointLog={pointLog}
              tName={tName}
              team1Id={team1Id}
              team2Id={team2Id}
              firstName={firstName}
              fmt={fmt}
            />
          )}
        </StatExpandRow>

        {children}
      </div>
    </>
  );
}

const ptLabel = (e) => POINT_TYPE_BY_ID[e.pointType]?.label || "Point";

// ── Best Streak detail ─────────────────────────────────────────────────────

function BestStreakDetail({ pointLog, tName, team1Id, team2Id, firstName, fmt }) {
  const run = calcBestStreakRun(pointLog);
  if (run.length === 0) return null;
  const tone = run.team === 1 ? "accent" : "free";
  const items = run.points.map(p => ({
    id: p.id,
    t1: p.t1,
    t2: p.t2,
    what: p.scoringPlayerId ? `${ptLabel(p)} · ${firstName(p.scoringPlayerId)}` : ptLabel(p),
    tone,
    time: fmt(p.timestamp),
  }));
  return (
    <MomentList
      items={items}
      title={`${tName(run.team === 1 ? team1Id : team2Id)} · ${run.length} straight`}
    />
  );
}

// ── Tied detail ────────────────────────────────────────────────────────────

function TiedDetail({ pointLog, firstName, fmt }) {
  const moments = calcTiedMoments(pointLog);
  if (moments.length === 0) return null;
  const items = moments.map(m => {
    const by = m.scoringPlayerId ? firstName(m.scoringPlayerId)
             : m.errorPlayerId   ? firstName(m.errorPlayerId)
             : null;
    return {
      id: m.id,
      t1: m.t1,
      t2: m.t2,
      what: by ? `Tied by ${by}` : "Tied",
      tone: m.team === 1 ? "accent" : "free",
      time: fmt(m.timestamp),
    };
  });
  return (
    <MomentList
      items={items}
      title={`Tied ${moments.length} ${moments.length === 1 ? "time" : "times"}`}
    />
  );
}

// ── Close points detail ────────────────────────────────────────────────────

function ClutchDetail({ pointLog, tName, team1Id, team2Id, firstName, fmt }) {
  const moments = calcClutchMoments(pointLog);
  if (moments.length === 0) return null;
  const items = moments.map(m => ({
    id: m.id,
    t1: m.t1,
    t2: m.t2,
    what: `${ptLabel(m)} · ${m.scoringPlayerId ? firstName(m.scoringPlayerId) : tName(m.team === 1 ? team1Id : team2Id)}`,
    tone: m.team === 1 ? "accent" : "free",
    time: fmt(m.timestamp),
  }));
  return (
    <MomentList
      items={items}
      title={`${moments.length} close ${moments.length === 1 ? "point" : "points"}`}
    />
  );
}
