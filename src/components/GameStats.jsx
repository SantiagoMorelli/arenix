import { useState } from "react";
import { formatDuration, getMatchDuration, getLongestRally } from "../lib/utils";
import { describeTeamById } from "../lib/teamDisplay";
import { AppButton } from "./ui-new";
import SegmentedTabs from "./tournament/SegmentedTabs";
import { MarcadorMenu, MarcadorTitle } from "./Marcador";
import {
  calcLeadStats, calcDynamics, calcMVP, calcPressureTags,
} from "../lib/matchStats";
import { buildMatchStory } from "../lib/matchInsights";
import { useAuth } from "../contexts/AuthContext";
import { POINT_TYPES, ERROR_SUBTYPE_BY_ID, normalizeErrorType } from "./stats/pointTypes";
import { TONES, STORY_KINDS } from "./stats/storyTheme";
import MatchFlow from "./stats/MatchFlow";
import MatchStory from "./stats/MatchStory";
import MatchHighlights from "./stats/MatchHighlights";
import TopPerformers from "./stats/TopPerformers";
import ServeBreakdown from "./stats/ServeBreakdown";
import MatchDynamics from "./stats/MatchDynamics";
import { StatExpandRow } from "./stats/ExpandableStatCard";
import {
  SectionLabelWithHelp, InfoPanel, HelpDiscoveryHint,
} from "./stats/StatInfo";
import { EXPLANATIONS } from "./stats/explanations";
import { useLocalStorage } from "../hooks/useLocalStorage";

/**
 * A played match's details (tournament and free play), Marcador style.
 * Overview answers what a player opens it for, top-down: who won and what
 * kind of match it was (scoreboard, "Final · Nail-biter"), why in a few
 * plain lines (match story, no title of its own), then the MVP and the two
 * numbers that shaped it (biggest lead, lead changes). The score chart is
 * one tap away inside the scoreboard. Stats holds the deeper lists (players,
 * how points were won, serving, dynamics), each line opening in place.
 * History is every point. Explain and the AI coach prompt sit in ⋯.
 */

// Story findings the Highlights card already shows as a number (lead changes).
const STORY_DUPLICATES = new Set(["seesaw", "wire-to-wire"]);
const GameStats = ({
  winner,
  team1Id, team2Id,
  sets, t1Sets, t2Sets,
  log,
  teams, players,
  onSaveResult, activeTourMatchId,
  isSaving,
  reset,
  hasHistory,
  onRequestUndo,
  pendingUndo,
  onConfirmUndo,
  onCancelUndo,
  onExport,
  scoringLevel = 3,
}) => {
  const [tab, setTab] = useState("overview");
  const [selectedPointId, setSelectedPointId] = useState(null);
  const [helpMode, setHelpMode] = useState(false);
  const [helpHintSeen, setHelpHintSeen] = useLocalStorage("arenix-help-hint-seen", false);

  const getPlayer = id => {
    if (id && id.startsWith("free_")) return { id, name: id.slice(5) };
    return players.find(p => p.id === id);
  };
  // Every team reads the same way across the app (lib/teamDisplay): by its
  // players' first names, never by a team number.
  const teamInfo = id => describeTeamById(teams, id, players, {
    nameOf: pid => (getPlayer(pid)?.name || "").split(" ")[0],
  });
  const tName      = id => teamInfo(id).text;
  // Child stat cards read team.name: hand them the same one-line form.
  const getTeam = id => {
    const team = teams.find(tm => tm.id === id);
    return team ? { ...team, name: tName(id) } : team;
  };
  const playerName = id => getPlayer(id)?.name || "?";
  const firstName  = id => playerName(id).split(" ")[0];

  const teamPlayerIds = (teamId) => {
    const team = teams.find(tm => tm.id === teamId);
    if (!team) return [];
    if (team.players && team.players.length > 0) return team.players;
    return [team.player1, team.player2].filter(Boolean);
  };

  const pointLog = log.filter(e => e.team);
  const matchDuration = formatDuration(getMatchDuration(pointLog));
  const longestRally  = formatDuration(getLongestRally(pointLog));

  const statFor = (tn) => {
    const pts = pointLog.filter(e => e.team === tn);
    const byType = {};
    ["ace","spike","block","tip","error"].forEach(id => { byType[id] = pts.filter(e => e.pointType === id).length; });
    const whileServing   = pts.filter(e => e.serverTeam === tn).length;
    const whileReceiving = pts.filter(e => e.serverTeam !== tn).length;
    let bestStreak = 0, cur = 0;
    pointLog.forEach(e => { if (e.team === tn) { cur++; bestStreak = Math.max(bestStreak, cur); } else cur = 0; });
    const team = tn === 1 ? getTeam(team1Id) : getTeam(team2Id);
    const tid = tn === 1 ? team1Id : team2Id;
    const playerPts = {};
    const playerByType = {};
    const playerErrors = {};
    if (team) teamPlayerIds(tid).forEach(pid => {
      const pScored = pts.filter(e => e.scoringPlayerId === pid);
      playerByType[pid] = {
        ace:   pScored.filter(e => e.pointType === "ace").length,
        spike: pScored.filter(e => e.pointType === "spike").length,
        block: pScored.filter(e => e.pointType === "block").length,
        tip:   pScored.filter(e => e.pointType === "tip").length,
      };
      playerPts[pid] = pScored.length;
      playerErrors[pid] = pointLog.filter(e => e.errorPlayerId === pid).length;
    });
    const unattributed = pts.filter(e => !e.scoringPlayerId).length;
    const errsMade = pointLog.filter(e => e.team !== tn && e.pointType === "error");
    const errsMadeCount = errsMade.length;
    const byErrorType = {};
    errsMade.forEach(e => {
      const sub = normalizeErrorType(e.errorType);
      byErrorType[sub] = (byErrorType[sub] || 0) + 1;
    });
    return { total: pts.length, byType, whileServing, whileReceiving, bestStreak, playerPts, playerByType, playerErrors, unattributed, errsMadeCount, byErrorType };
  };

  const s1 = statFor(1), s2 = statFor(2);
  const derivedWinnerTeam = t1Sets > t2Sets ? 1 : t2Sets > t1Sets ? 2 : (winner === 1 ? 1 : 2);
  const winnerIsTeam1 = derivedWinnerTeam === 1;

  const t1Ids = teamPlayerIds(team1Id);
  const t2Ids = teamPlayerIds(team2Id);
  const allIds = [...t1Ids, ...t2Ids];
  const mvp = scoringLevel >= 2 ? calcMVP(allIds, s1, s2, t1Ids) : null;
  const leadStats = calcLeadStats(pointLog);
  const dynStats  = calcDynamics(pointLog);
  const pressureTags = calcPressureTags(pointLog);

  const { session } = useAuth();
  const authUserId = session?.user?.id ?? null;
  const viewerPlayerId = authUserId
    ? (players.find(p => p.userId === authUserId && allIds.includes(p.id))?.id ?? null)
    : null;
  const fullStory = buildMatchStory({
    pointLog, sets,
    winnerTeam: derivedWinnerTeam,
    s1, s2, t1Ids, t2Ids,
    team1Name: teamInfo(team1Id).title,
    team2Name: teamInfo(team2Id).title,
    firstName, viewerPlayerId,
  });
  const story = fullStory && {
    ...fullStory,
    insights: fullStory.insights.filter(i => !STORY_DUPLICATES.has(i.id)),
  };
  const storyTone = story ? (TONES[story.framing.tone] ?? TONES.dim).text : "text-dim";

  // One line per point type: team 1's count (orange), the type, team 2's
  // count (blue), and a split bar under it.
  const renderStatBar = (pt, v1, v2, last) => {
    const total = (v1 || 0) + (v2 || 0) || 1;
    return (
      <div key={pt.id} className={`py-3 ${last ? "" : "border-b border-line"}`}>
        <div className="flex justify-between mb-2 items-center gap-3">
          <span className="font-display text-[28px] leading-none text-accent w-10">{v1 || 0}</span>
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim text-center">{pt.label}</span>
          <span className="font-display text-[28px] leading-none text-free w-10 text-right">{v2 || 0}</span>
        </div>
        <div className="flex h-[6px] gap-[2px] rounded-full overflow-hidden bg-alt">
          {v1 > 0 && <div style={{ width: `${v1 / total * 100}%` }} className="bg-accent" />}
          {v2 > 0 && <div style={{ width: `${v2 / total * 100}%` }} className="bg-free" />}
        </div>
      </div>
    );
  };

  const toggleHelp = () => {
    setHelpMode(v => !v);
    setHelpHintSeen(true);
  };

  const shownPointTypes = POINT_TYPES
    .filter(pt => (s1.byType[pt.id] || 0) + (s2.byType[pt.id] || 0) > 0);

  return (
    <div>

      {pendingUndo && (
        <div className="bg-surface rounded-[18px] pl-4 pr-3 py-3 mb-3 flex items-center gap-2">
          <span className="flex-1 min-w-0 text-[15px] font-semibold text-text">Undo the last point?</span>
          <button
            type="button"
            onClick={onCancelUndo}
            className="h-11 px-4 rounded-[12px] border-0 bg-alt text-text text-[15px] font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirmUndo}
            className="h-11 px-4 rounded-[12px] border-0 bg-error text-white text-[15px] font-bold cursor-pointer"
          >
            Undo
          </button>
        </div>
      )}

      {hasHistory && !pendingUndo && (
        <button
          type="button"
          onClick={onRequestUndo}
          className="h-11 mb-1 text-accent text-[15px] font-semibold bg-transparent border-0 cursor-pointer px-0"
        >
          Undo last point
        </button>
      )}

      <div className="flex items-center gap-2 mb-3">
        <SegmentedTabs
          items={[
            { id: "overview", label: "Overview" },
            { id: "stats",    label: "Stats" },
            { id: "history",  label: "History" },
          ]}
          active={tab}
          onChange={setTab}
          className="flex-1 min-w-0"
        />
        <MarcadorMenu
          ariaLabel="More match options"
          items={[
            { label: helpMode ? "Hide explanations" : "Explain the stats", onClick: toggleHelp },
            { label: "Copy AI coach prompt", onClick: onExport, hidden: !onExport },
          ]}
        />
      </div>

      <HelpDiscoveryHint
        show={!helpHintSeen}
        onDismiss={() => setHelpHintSeen(true)}
        text="New to volleyball stats? Open ⋯ at the top and pick Explain the stats."
      />

      {tab === "overview" && (
        <>
          {/* Scoreboard: the kind of match in the kicker, one line per team,
              the winner marked in words and in full colour. Team colours
              (orange / blue) match the charts. The score chart is the last
              line, one tap away. */}
          <div className="bg-surface rounded-[18px] px-4 pt-3 mb-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">
                Final
                {story && story.framing.id !== "solid" && (
                  <span className={storyTone}> · {STORY_KINDS[story.framing.id]}</span>
                )}
              </span>
              {sets.length > 1 && (
                <span className="text-[12px] font-semibold text-dim">Points {s1.total}–{s2.total}</span>
              )}
            </div>
            {[
              { id: team1Id, won: winnerIsTeam1, color: "text-accent", score: sets.length === 1 ? sets[0].s1 : t1Sets, key: "s1" },
              { id: team2Id, won: !winnerIsTeam1, color: "text-free", score: sets.length === 1 ? sets[0].s2 : t2Sets, key: "s2" },
            ].map((side, i) => {
              const d = teamInfo(side.id);
              return (
                <div key={side.key} className={`flex items-center gap-3 py-2.5 ${i === 0 ? "border-b border-line" : ""}`}>
                  <span className="flex-1 min-w-0">
                    {side.won && <span className={`block text-[12px] font-semibold tracking-[0.08em] uppercase ${side.color}`}>Winner</span>}
                    <span className={`block truncate text-[17px] ${side.won ? `font-bold ${side.color}` : "font-semibold text-text"}`}>{d.title}</span>
                    {d.subtitle && <span className="block truncate text-[13px] text-dim">{d.subtitle}</span>}
                  </span>
                  {sets.length > 1 && (
                    <span className="flex gap-2 shrink-0">
                      {sets.map((st, si) => (
                        <span key={si} className={`font-display text-[20px] leading-none w-5 text-center ${st.winner === i + 1 ? "text-text" : "text-dim"}`}>
                          {st[side.key]}
                        </span>
                      ))}
                    </span>
                  )}
                  <span className={`shrink-0 w-12 text-right font-display text-[44px] leading-none ${side.won ? side.color : "text-dim"}`}>
                    {side.score}
                  </span>
                </div>
              );
            })}

            {pointLog.length > 0 && (
              <MatchFlow
                pointLog={pointLog}
                getPlayer={getPlayer}
                getTeam={getTeam}
                team1Id={team1Id}
                team2Id={team2Id}
                setsCount={sets.length}
                selectedId={selectedPointId}
                setSelectedId={setSelectedPointId}
                helpMode={helpMode}
              />
            )}
            {pointLog.length === 0 && <div className="h-2" />}
          </div>

          {story && <MatchStory story={story} helpMode={helpMode} showKind={false} maxInsights={3} />}

          <MatchHighlights
            pointLog={pointLog}
            mvp={mvp}
            leadStats={leadStats}
            t1Ids={t1Ids}
            getPlayer={getPlayer}
            getTeam={getTeam}
            team1Id={team1Id}
            team2Id={team2Id}
            selectedPointId={selectedPointId}
            onPointSelect={setSelectedPointId}
            pressureTags={pressureTags}
            helpMode={helpMode}
            scoringLevel={scoringLevel}
          />
        </>
      )}

      {tab === "stats" && (
        <>
          {/* Who played best first; then how the points came, serving and
              the shape of the match. Every line opens for the detail. */}
          {scoringLevel >= 2 && (
            <TopPerformers
              pointLog={pointLog}
              s1={s1}
              s2={s2}
              t1Ids={t1Ids}
              t2Ids={t2Ids}
              mvp={mvp}
              getPlayer={getPlayer}
              getTeam={getTeam}
              team1Id={team1Id}
              team2Id={team2Id}
              selectedPointId={selectedPointId}
              onPointSelect={setSelectedPointId}
              pressureTags={pressureTags}
              helpMode={helpMode}
            />
          )}

          {scoringLevel >= 3 && shownPointTypes.length > 0 && (
            <>
              <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.pointTypes}>
                How points were won
              </SectionLabelWithHelp>
              <div className="bg-surface rounded-[18px] px-4 mb-4">
                <div className="flex justify-between items-baseline gap-3 pt-3">
                  <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-accent truncate">{tName(team1Id)}</span>
                  <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-free truncate text-right">{tName(team2Id)}</span>
                </div>
                {/* No "Total points" line: the scoreboard already shows it. */}
                {shownPointTypes.map((pt, i) => renderStatBar(pt, s1.byType[pt.id], s2.byType[pt.id], i === shownPointTypes.length - 1))}
              </div>
            </>
          )}

          {allIds.length > 0 && scoringLevel >= 1 && (
            <>
              <MarcadorTitle>Serving</MarcadorTitle>
              <div className="bg-surface rounded-[18px] px-4 mb-4">
                {scoringLevel >= 3 && (
                  <div className="border-b border-line pb-1">
                    <span className="block pt-3 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Points won on own serve</span>
                    <InfoPanel open={helpMode}>{EXPLANATIONS.serveEfficiency}</InfoPanel>
                    {[
                      { tn: 1, st: s1, tid: team1Id, color: "text-accent" },
                      { tn: 2, st: s2, tid: team2Id, color: "text-free" },
                    ].map(({ tn, st, tid, color }, i) => {
                      const tot = st.whileServing + st.whileReceiving || 1;
                      const pct = Math.round(st.whileServing / tot * 100);
                      return (
                        <div key={tn} className={`flex items-center gap-3 py-3 pr-[30px] ${i === 0 ? "border-b border-line" : ""}`}>
                          <span className="flex-1 min-w-0">
                            <span className={`block truncate text-[16px] font-semibold ${color}`}>{tName(tid)}</span>
                            <span className="block text-[13px] text-dim">{st.whileServing} on serve · {st.whileReceiving} on receive</span>
                          </span>
                          <span className="font-display text-[30px] leading-none shrink-0 text-text">{pct}%</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <ServeBreakdown
                  pointLog={pointLog}
                  allIds={allIds}
                  t1Ids={t1Ids}
                  getPlayer={getPlayer}
                  helpMode={helpMode}
                />
              </div>
            </>
          )}

          <MatchDynamics
            pointLog={pointLog}
            s1={s1}
            s2={s2}
            getTeam={getTeam}
            getPlayer={getPlayer}
            team1Id={team1Id}
            team2Id={team2Id}
            dynStats={dynStats}
            helpMode={helpMode}
          >
            {matchDuration && (
              <StatExpandRow label="Timing" title="Match length" value={matchDuration} last={!longestRally} />
            )}
            {longestRally && (
              <StatExpandRow label="Timing" title="Longest rally" value={longestRally} last />
            )}
          </MatchDynamics>
        </>
      )}

      {tab === "history" && (
        <div className="mb-4">
          <MarcadorTitle aside="Newest first">History</MarcadorTitle>
          <InfoPanel open={helpMode}>{EXPLANATIONS.history}</InfoPanel>
          <div className="bg-surface rounded-[18px] px-4">
            {[...log].reverse().map((entry) => {
              if (!entry.team) return (
                <div key={entry.id} className="py-2.5 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim text-center border-b border-line last:border-b-0">
                  {entry.msg}
                </div>
              );
              const isTeam1 = entry.team === 1;
              const color   = isTeam1 ? "text-accent" : "text-free";
              const isError = entry.pointType === "error";
              const ptLabel = POINT_TYPES.find(pt => pt.id === entry.pointType)?.label;
              const errSub  = isError ? ERROR_SUBTYPE_BY_ID[normalizeErrorType(entry.errorType)] : null;
              const what = isError
                ? [entry.errorPlayerId ? `${playerName(entry.errorPlayerId)}'s` : null,
                   errSub && !["other", "untyped"].includes(errSub.id) ? `${errSub.label.toLowerCase()} error` : "error"]
                    .filter(Boolean).join(" ")
                : [ptLabel, entry.scoringPlayerId ? playerName(entry.scoringPlayerId) : null].filter(Boolean).join(" · ") || "Point";
              return (
                <div key={entry.id} className="flex items-center gap-3 py-3 border-b border-line last:border-b-0">
                  <span className="font-display text-[24px] leading-none w-[60px] shrink-0 whitespace-nowrap">
                    <span className={isTeam1 ? "text-accent" : "text-dim"}>{entry.t1}</span>
                    <span className="text-dim">–</span>
                    <span className={!isTeam1 ? "text-free" : "text-dim"}>{entry.t2}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className={`block truncate text-[15px] font-semibold ${color}`}>{tName(isTeam1 ? team1Id : team2Id)}</span>
                    <span className={`block truncate text-[13px] ${isError ? "text-error" : "text-dim"}`}>{what}</span>
                  </span>
                  {entry.serverPlayerId && (
                    <span className="shrink-0 text-right max-w-[30%] min-w-0 flex flex-col">
                      <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Serve</span>
                      <span className="text-[13px] text-text font-semibold truncate">{playerName(entry.serverPlayerId)}</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {onSaveResult && activeTourMatchId && (() => {
        const winnerTeamId = winner === 1 ? team1Id : team2Id;
        const finalS1 = sets.reduce((acc, s) => acc + (s.winner === 1 ? 1 : 0), 0);
        const finalS2 = sets.reduce((acc, s) => acc + (s.winner === 2 ? 1 : 0), 0);
        return (
          <AppButton
            disabled={isSaving}
            onClick={() => !isSaving && onSaveResult(activeTourMatchId, finalS1, finalS2, winnerTeamId, log, sets)}
            className="mb-2.5"
          >
            {isSaving ? "Saving…" : "Save result"}
          </AppButton>
        );
      })()}
      {reset && (
        <AppButton variant={onSaveResult && activeTourMatchId ? "outline" : "accent"} onClick={reset}>
          New match
        </AppButton>
      )}

    </div>
  );
};

export default GameStats;
