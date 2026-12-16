import React, { useState } from "react";
import {
  Trophy, Check, Volleyball, Undo2, X, Target, Zap, Shield, Hand, HelpCircle, Loader2,
} from "lucide-react";
import { formatDuration, getMatchDuration, getLongestRally } from "../lib/utils";
import { describeTeamById } from "../lib/teamDisplay";
import { TeamBadge } from "./TeamName";
import { AppCard, AppButton } from "./ui-new";
import SegmentedTabs from "./tournament/SegmentedTabs";
import {
  calcLeadStats, calcDynamics, calcMVP, calcPressureTags,
} from "../lib/matchStats";
import { buildMatchStory } from "../lib/matchInsights";
import { useAuth } from "../contexts/AuthContext";
import { POINT_TYPES, ERROR_SUBTYPES, ERROR_SUBTYPE_BY_ID, normalizeErrorType } from "./stats/pointTypes";
import MatchFlow from "./stats/MatchFlow";
import MatchStory from "./stats/MatchStory";
import MatchHighlights from "./stats/MatchHighlights";
import TopPerformers from "./stats/TopPerformers";
import ServeBreakdown from "./stats/ServeBreakdown";
import MatchDynamics from "./stats/MatchDynamics";
import {
  HelpToggle, SectionLabelWithHelp, HelpInlineButton, InfoPanel, HelpDiscoveryHint,
} from "./stats/StatInfo";
import { EXPLANATIONS } from "./stats/explanations";
import { useLocalStorage } from "../hooks/useLocalStorage";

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
  const [pointTypesHelpOpen, setPointTypesHelpOpen] = useState(false);
  const [historyHelpOpen, setHistoryHelpOpen] = useState(false);
  const [helpHintSeen, setHelpHintSeen] = useLocalStorage("arenix-help-hint-seen", false);

  const getPlayer = id => {
    if (id && id.startsWith("free_")) return { id, name: id.slice(5) };
    return players.find(p => p.id === id);
  };
  // Every team reads the same way across the app (lib/teamDisplay): number
  // badge + first names for pairs, "Team 7" + players for bigger teams.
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
  const winnerColor = winnerIsTeam1 ? "text-accent" : "text-free";
  const winnerGradient = winnerIsTeam1
    ? "bg-gradient-to-br from-accent/15 to-surface"
    : "bg-gradient-to-br from-free/15 to-surface";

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
  const story = buildMatchStory({
    pointLog, sets,
    winnerTeam: derivedWinnerTeam,
    s1, s2, t1Ids, t2Ids,
    team1Name: teamInfo(team1Id).title,
    team2Name: teamInfo(team2Id).title,
    firstName, viewerPlayerId,
  });

  const renderStatBar = (pt, v1, v2) => {
    const total = (v1 || 0) + (v2 || 0) || 1;
    const Icon = pt.icon;
    return (
      <div key={pt.id} className="mb-2.5">
        <div className="flex justify-between mb-[3px] items-center">
          <span className="text-[15px] font-bold text-accent truncate">{v1}</span>
          <span className="text-[12px] font-semibold text-dim flex items-center gap-1">
            <Icon size={11} /> {pt.label}
          </span>
          <span className="text-[15px] font-bold text-free truncate">{v2}</span>
        </div>
        <div className="flex h-[6px] rounded-[3px] overflow-hidden bg-alt">
          <div style={{ width: `${(v1 || 0.1) / total * 100}%` }} className="bg-accent" />
          <div style={{ width: `${(v2 || 0.1) / total * 100}%` }} className="bg-free" />
        </div>
      </div>
    );
  };

  return (
    <div>

      {pendingUndo && (
        <div className="bg-error text-white px-4 py-2.5 flex items-center justify-between text-[13px] font-bold rounded-xl mb-3">
          <span>Undo last point?</span>
          <div className="flex gap-4">
            <button onClick={onCancelUndo} className="bg-transparent border-0 text-white/70 cursor-pointer">Cancel</button>
            <button onClick={onConfirmUndo} className="bg-white text-error px-3 py-1 rounded cursor-pointer">Yes</button>
          </div>
        </div>
      )}

      {hasHistory && !pendingUndo && (
        <button
          onClick={onRequestUndo}
          className="flex items-center gap-1.5 text-dim text-[13px] font-semibold mb-3 bg-transparent border-0 cursor-pointer px-0 py-1"
        >
          <Undo2 size={16} />
          <span>Undo last point</span>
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
          onChange={(id) => {
            setTab(id);
            setPointTypesHelpOpen(false);
            setHistoryHelpOpen(false);
          }}
          className="flex-1 min-w-0"
        />
        {onExport && (
          <button
            onClick={onExport}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-surface text-free cursor-pointer border-0 shrink-0"
            aria-label="Copy AI Coach Prompt"
          >
             <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-clipboard"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>
          </button>
        )}
        <HelpToggle on={helpMode} onChange={(val) => {
          setHelpMode(val);
          setHelpHintSeen(true);
          if (!val) {
            setPointTypesHelpOpen(false);
            setHistoryHelpOpen(false);
          }
        }} />
      </div>

      <HelpDiscoveryHint show={!helpHintSeen} onDismiss={() => setHelpHintSeen(true)} />

      {tab === "overview" && (
        <>
          {/* Winner banner */}
          <div className={`${winnerGradient} rounded-[18px] px-4 py-5 mb-4`}>
            {/* Trophy */}
            <div className="flex justify-center mb-3">
              <Trophy size={28} className={winnerColor} />
            </div>

            {/* Two-column score */}
            <div className="flex items-center gap-0.5">
              {/* Team 1 */}
              <div className="flex-1 text-center">
                <div className="flex items-center justify-center gap-1.5 mb-1 min-h-[18px]">
                  <TeamBadge number={teamInfo(team1Id).badge} />
                  <span className="text-[15px] font-bold text-accent truncate">
                    {teamInfo(team1Id).title}
                  </span>
                  {winnerIsTeam1 && (
                    <span className="text-[12px] font-semibold bg-accent text-white px-2 py-0.5 rounded-full leading-tight shrink-0">Win</span>
                  )}
                </div>
                <div className={`font-display text-[56px] leading-none ${winnerIsTeam1 ? "text-accent" : "text-accent/50"}`}>
                  {sets.length === 1 ? sets[0].s1 : t1Sets}
                </div>
                {teamInfo(team1Id).subtitle && (
                  <div className="text-[13px] text-dim mt-1.5 truncate">
                    {teamInfo(team1Id).subtitle}
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="text-[20px] text-dim/40 flex-shrink-0 pb-6">—</div>

              {/* Team 2 */}
              <div className="flex-1 text-center">
                <div className="flex items-center justify-center gap-1.5 mb-1 min-h-[18px]">
                  <TeamBadge number={teamInfo(team2Id).badge} />
                  <span className="text-[15px] font-bold text-free truncate">
                    {teamInfo(team2Id).title}
                  </span>
                  {!winnerIsTeam1 && (
                    <span className="text-[12px] font-semibold bg-free text-white px-2 py-0.5 rounded-full leading-tight shrink-0">Win</span>
                  )}
                </div>
                <div className={`font-display text-[56px] leading-none ${!winnerIsTeam1 ? "text-free" : "text-free/50"}`}>
                  {sets.length === 1 ? sets[0].s2 : t2Sets}
                </div>
                {teamInfo(team2Id).subtitle && (
                  <div className="text-[13px] text-dim mt-1.5 truncate">
                    {teamInfo(team2Id).subtitle}
                  </div>
                )}
              </div>
            </div>

            {/* Multi-set breakdown */}
            {sets.length > 1 && (
              <div className="flex justify-center gap-1.5 mt-3">
                {sets.map((s, i) => (
                  <div key={i} className="bg-bg/70 rounded-[12px] px-3 py-1.5 text-center">
                    <div className="text-[12px] text-dim mb-0.5">Set {i + 1}</div>
                    <div className="flex gap-[3px] items-center justify-center">
                      <span className={`text-[13px] font-bold ${s.winner === 1 ? "text-accent" : "text-accent/60"}`}>{s.s1}</span>
                      <span className="text-[12px] text-dim">-</span>
                      <span className={`text-[13px] font-bold ${s.winner === 2 ? "text-free" : "text-free/60"}`}>{s.s2}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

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
          </div>

          {story && <MatchStory story={story} helpMode={helpMode} />}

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

          {/* Total points — multi-set only; single-set score is in the banner */}
          {sets.length > 1 && (
            <AppCard className="p-4 mb-3">
              <SectionLabelWithHelp
                color="accent"
                helpMode={helpMode}
                explanation={EXPLANATIONS.totalPoints}
              >
                Total points
              </SectionLabelWithHelp>
              <div className="flex justify-between items-center mb-2.5">
                <div className="text-center flex-1">
                  <div className="text-[14px] text-dim">{tName(team1Id)}</div>
                  <div className="font-display text-[52px] text-accent leading-none">{s1.total}</div>
                </div>
                <div className="text-center text-dim text-[14px]">
                  <div className="font-display text-[22px]">–</div>
                  {s1.total + s2.total} total
                </div>
                <div className="text-center flex-1">
                  <div className="text-[14px] text-dim">{tName(team2Id)}</div>
                  <div className="font-display text-[52px] text-free leading-none">{s2.total}</div>
                </div>
              </div>
              <div className="flex gap-2">
                {sets.map((s, i) => (
                  <div key={i} className="flex-1 bg-alt rounded-[12px] p-2 text-center">
                    <div className="text-[14px] text-dim">Set {i + 1}</div>
                    <div className="font-display text-[20px]">{s.s1}–{s.s2}</div>
                    <div className={`text-[14px] font-bold ${s.winner === 1 ? "text-accent" : "text-free"}`}>
                      {tName(s.winner === 1 ? team1Id : team2Id)}
                    </div>
                  </div>
                ))}
              </div>
            </AppCard>
          )}
        </>
      )}

      {tab === "stats" && (
        <>
          {/* Who did what: kept here so the overview stays short (score, chart,
              story, highlights). */}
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

          {allIds.length > 0 && scoringLevel >= 1 && (
            <AppCard className="p-4 mb-3">
              <ServeBreakdown
                pointLog={pointLog}
                allIds={allIds}
                t1Ids={t1Ids}
                getPlayer={getPlayer}
                helpMode={helpMode}
              />
            </AppCard>
          )}
          {scoringLevel >= 3 && (
            <AppCard className="p-4 mb-3">
              <div className="flex justify-between items-center mb-2.5">
                <span className="text-[15px] font-bold text-accent truncate">{tName(team1Id)}</span>
                <span className="text-[14px] font-bold text-dim flex items-center gap-1.5">
                  How points were won
                  <HelpInlineButton
                    helpMode={helpMode}
                    open={pointTypesHelpOpen}
                    onToggle={() => setPointTypesHelpOpen(o => !o)}
                  />
                </span>
                <span className="text-[15px] font-bold text-free truncate">{tName(team2Id)}</span>
              </div>
              <InfoPanel open={helpMode && pointTypesHelpOpen}>
                {EXPLANATIONS.pointTypes}
              </InfoPanel>
              {POINT_TYPES
                .filter(pt => (s1.byType[pt.id] || 0) + (s2.byType[pt.id] || 0) > 0)
                .map(pt => renderStatBar(pt, s1.byType[pt.id], s2.byType[pt.id]))}
              <div className="flex justify-between text-[14px] mt-1.5 pt-1.5 border-t border-line/50">
                <span className="font-bold text-accent">{s1.total}</span>
                <span className="text-dim">total</span>
                <span className="font-bold text-free">{s2.total}</span>
              </div>
            </AppCard>
          )}

          {scoringLevel >= 3 && (
            <AppCard className="p-4 mb-3">
              <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.serveEfficiency}>
                Serve efficiency
              </SectionLabelWithHelp>
              <div className="text-[14px] text-dim mb-2 -mt-1">
                Share of each team's points won on their own serve — above 50% means stronger when serving
              </div>
              <div className="flex gap-2">
                {[
                  { tn: 1, st: s1, tid: team1Id, isTeam1: true  },
                  { tn: 2, st: s2, tid: team2Id, isTeam1: false },
                ].map(({ tn, st, tid, isTeam1 }) => {
                  const tot = st.whileServing + st.whileReceiving || 1;
                  const pct = Math.round(st.whileServing / tot * 100);
                  return (
                    <div
                      key={tn}
                      className={`flex-1 rounded-[12px] px-2.5 py-2.5 text-center ${isTeam1 ? "bg-accent/15" : "bg-free/15"}`}
                    >
                      <div className={`text-[14px] font-bold mb-1.5 ${isTeam1 ? "text-accent" : "text-free"}`}>{tName(tid)}</div>
                      <div className={`font-display text-[28px] mb-1 leading-none ${isTeam1 ? "text-accent" : "text-free"}`}>{pct}%</div>
                      <div className="flex justify-around">
                        <div>
                          <div className="text-[14px] font-bold text-text">{st.whileServing}</div>
                          <div className="text-[12px] text-dim">won serving</div>
                        </div>
                        <div>
                          <div className="text-[14px] font-bold text-text">{st.whileReceiving}</div>
                          <div className="text-[12px] text-dim">won receiving</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </AppCard>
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
          />

          {(matchDuration || longestRally) && (
            <AppCard className="p-4 mb-3">
              <SectionLabelWithHelp helpMode={helpMode} explanation={EXPLANATIONS.timing}>
                Timing
              </SectionLabelWithHelp>
              <div className="flex gap-2">
                {matchDuration && (
                  <div className="flex-1 rounded-[12px] px-2.5 py-2.5 text-center bg-alt">
                    <div className="font-display text-[26px] text-text leading-none mb-1">
                      {matchDuration}
                    </div>
                    <div className="text-[13px] text-dim">Match duration</div>
                  </div>
                )}
                {longestRally && (
                  <div className="flex-1 rounded-[12px] px-2.5 py-2.5 text-center bg-alt">
                    <div className="font-display text-[26px] text-text leading-none mb-1">
                      {longestRally}
                    </div>
                    <div className="text-[13px] text-dim">Longest rally</div>
                  </div>
                )}
              </div>
            </AppCard>
          )}
        </>
      )}

      {tab === "history" && (
        <AppCard className="p-0 overflow-hidden mb-3">
          <div className="px-3.5 pt-3.5 pb-2 text-[18px] font-bold text-text flex items-center justify-between gap-2">
            <span className="flex items-baseline gap-2">
              History
              <span className="text-[13px] font-medium text-dim normal-case tracking-normal">newest first</span>
            </span>
            <HelpInlineButton
              helpMode={helpMode}
              open={historyHelpOpen}
              onToggle={() => setHistoryHelpOpen(o => !o)}
            />
          </div>
          <div className="px-3.5">
            <InfoPanel open={helpMode && historyHelpOpen}>
              {EXPLANATIONS.history}
            </InfoPanel>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 border-b border-line/50 text-[13px] text-dim">
            {POINT_TYPES.filter(pt => pt.id !== "error").map(pt => {
              const Icon = pt.icon;
              return (
                <span key={pt.id} className="flex items-center gap-1">
                  <Icon size={12} className="flex-shrink-0" />
                  {pt.label}
                </span>
              );
            })}
            <span className="flex items-center gap-1 text-error">
              <X size={12} className="flex-shrink-0" />
              Error
            </span>
            <span className="flex items-center gap-1">
              <Volleyball size={12} className="flex-shrink-0" />
              = who served
            </span>
          </div>
          {[...log].reverse().map((entry) => {
            if (!entry.team) return (
              <div key={entry.id} className="py-2 px-3.5 text-[14px] font-bold text-accent text-center border-b border-line/50">
                {entry.msg}
              </div>
            );
            const isTeam1    = entry.team === 1;
            const teamColor  = isTeam1 ? "text-accent" : "text-free";
            const teamBg     = isTeam1 ? "bg-accent/15" : "bg-free/15";
            const isError    = entry.pointType === "error";
            const ptType     = POINT_TYPES.find(pt => pt.id === entry.pointType);
            const PtIcon     = ptType?.icon;
            const srvIsTeam1 = entry.serverTeam === 1;
            const errSubtype = isError ? ERROR_SUBTYPE_BY_ID[normalizeErrorType(entry.errorType)] : null;
            const ErrIcon    = errSubtype?.icon;
            return (
              <div key={entry.id} className="flex items-center px-3.5 py-2 gap-2 border-b border-line/50 last:border-b-0">
                <span className="text-[14px] font-bold w-9 flex-shrink-0 text-right">
                  <span className={isTeam1 ? "text-accent" : "text-dim"}>{entry.t1}</span>
                  <span className="text-dim">–</span>
                  <span className={!isTeam1 ? "text-free" : "text-dim"}>{entry.t2}</span>
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] text-text truncate flex items-center gap-1">
                    {isError ? (
                      <>
                        <X size={13} className="flex-shrink-0 text-error" />
                        {ErrIcon && <ErrIcon size={13} className="flex-shrink-0 text-error" />}
                        {entry.errorPlayerId && <span className="text-dim truncate">{playerName(entry.errorPlayerId)}</span>}
                      </>
                    ) : (
                      <>
                        {PtIcon
                          ? <PtIcon size={13} className={`flex-shrink-0 ${isTeam1 ? "text-accent" : "text-free"}`} />
                          : <Volleyball size={13} className={`flex-shrink-0 ${isTeam1 ? "text-accent" : "text-free"}`} />
                        }
                        {entry.scoringPlayerId && <span className="text-dim truncate">{playerName(entry.scoringPlayerId)}</span>}
                      </>
                    )}
                  </div>
                  <div className="text-[13px] text-dim flex items-center gap-1">
                    <Volleyball size={11} className={`flex-shrink-0 ${srvIsTeam1 ? "text-accent" : "text-free"}`} />
                    {playerName(entry.serverPlayerId)}
                  </div>
                </div>
                <span className={`text-[13px] font-semibold ${teamColor} ${teamBg} px-1.5 py-0.5 rounded-full flex-shrink-0 max-w-[45%] truncate`}>
                  {tName(isTeam1 ? team1Id : team2Id)}
                </span>
              </div>
            );
          })}
        </AppCard>
      )}

      {onSaveResult && activeTourMatchId && (() => {
        const winnerTeamId = winner === 1 ? team1Id : team2Id;
        const finalS1 = sets.reduce((acc, s) => acc + (s.winner === 1 ? 1 : 0), 0);
        const finalS2 = sets.reduce((acc, s) => acc + (s.winner === 2 ? 1 : 0), 0);
        return (
          <AppButton
            variant="success"
            disabled={isSaving}
            onClick={() => !isSaving && onSaveResult(activeTourMatchId, finalS1, finalS2, winnerTeamId, log, sets)}
            className="mb-2.5"
          >
            {isSaving ? (
              <span className="flex items-center gap-2">
                <Loader2 size={16} className="animate-spin" />
                Saving…
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Check size={16} /> Save result
              </span>
            )}
          </AppButton>
        );
      })()}
      {reset && (
        <AppButton variant="accent" onClick={reset}>
          New match
        </AppButton>
      )}

    </div>
  );
};

export default GameStats;
