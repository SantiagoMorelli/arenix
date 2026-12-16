import { Trophy, Check, Undo2, Loader2 } from "lucide-react";
import { AppButton } from "./ui-new";
import { buildResultFraming } from "../lib/matchInsights";
import { useAuth } from "../contexts/AuthContext";
import { TONES, ICONS } from "./stats/storyTheme";
import { describeTeamById } from "../lib/teamDisplay";
import { TeamBadge } from "./TeamName";

/**
 * Lightweight "match finished" screen shown the moment the final point lands
 * (LiveScoreboard's winner branch). Deliberately minimal — no charts, no
 * tabs, no stat tables — so the save moment renders instantly on court:
 * winner + score, the Match Story one-liner, undo (mis-tapped match point),
 * and Save result. Full stats live on the match card after saving
 * (MatchStatsOverlay → GameStats).
 */
const MatchFinishedScreen = ({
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
}) => {
  const getPlayer = id => {
    if (id && id.startsWith("free_")) return { id, name: id.slice(5) };
    return players.find(p => p.id === id);
  };
  const firstName  = id => (getPlayer(id)?.name || "?").split(" ")[0];
  // Same team display as the rest of the app (lib/teamDisplay), first names.
  const teamInfo   = id => describeTeamById(teams, id, players, { nameOf: firstName });

  const teamPlayerIds = (teamId) => {
    const team = teams.find(tm => tm.id === teamId);
    if (!team) return [];
    if (team.players && team.players.length > 0) return team.players;
    return [team.player1, team.player2].filter(Boolean);
  };

  const pointLog = log.filter(e => e.team);
  const derivedWinnerTeam = t1Sets > t2Sets ? 1 : t2Sets > t1Sets ? 2 : (winner === 1 ? 1 : 2);
  const winnerIsTeam1 = derivedWinnerTeam === 1;
  const winnerColor = winnerIsTeam1 ? "text-accent" : "text-free";

  const t1Ids = teamPlayerIds(team1Id);
  const t2Ids = teamPlayerIds(team2Id);
  const allIds = [...t1Ids, ...t2Ids];

  const { session } = useAuth();
  const authUserId = session?.user?.id ?? null;
  const viewerPlayerId = authUserId
    ? (players.find(p => p.userId === authUserId && allIds.includes(p.id))?.id ?? null)
    : null;
  const result = buildResultFraming({
    pointLog, sets,
    winnerTeam: derivedWinnerTeam,
    t1Ids, t2Ids,
    team1Name: teamInfo(team1Id).title,
    team2Name: teamInfo(team2Id).title,
    viewerPlayerId,
  });
  const framing = result?.framing;
  const framingTone = framing ? (TONES[framing.tone] ?? TONES.dim) : null;
  const FramingIcon = framing ? (ICONS[framing.icon] ?? Trophy) : null;

  const winnerName = teamInfo(derivedWinnerTeam === 1 ? team1Id : team2Id).title;
  const scoreOf = (teamNum) => sets.length === 1
    ? (teamNum === 1 ? sets[0].s1 : sets[0].s2)
    : (teamNum === 1 ? t1Sets : t2Sets);

  const teamColumn = (teamNum) => {
    const isWinner = derivedWinnerTeam === teamNum;
    const tone = teamNum === 1 ? "text-accent" : "text-free";
    const pill = teamNum === 1 ? "bg-accent" : "bg-free";
    const teamId = teamNum === 1 ? team1Id : team2Id;
    return (
      <div className="flex-1 min-w-0 text-center">
        <div className="flex items-center justify-center gap-1.5 min-h-[24px]">
          <TeamBadge number={teamInfo(teamId).badge} />
          <span className={`text-[16px] font-bold truncate md:text-[19px] ${tone}`}>{teamInfo(teamId).title}</span>
          {isWinner && (
            <span className={`text-[12px] font-bold ${pill} text-white px-2 py-0.5 rounded-full leading-none shrink-0`}>Win</span>
          )}
        </div>
        <div className={`font-display text-[80px] leading-none mt-1 md:text-[120px] md:mt-2 ${isWinner ? tone : "text-dim"}`}>
          {scoreOf(teamNum)}
        </div>
        {teamInfo(teamId).subtitle && (
          <div className="text-[14px] text-dim mt-1 truncate md:text-[16px] md:mt-2">
            {teamInfo(teamId).subtitle}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-[440px] w-full mx-auto md:max-w-[640px] md:my-auto">

      {pendingUndo && (
        <div className="bg-error text-white rounded-[16px] pl-4 pr-1.5 py-1.5 flex items-center gap-2 mb-4">
          <span className="flex-1 text-[16px] font-bold">Undo last point?</span>
          <button onClick={onCancelUndo} className="h-10 px-4 rounded-full bg-transparent border-0 text-white/80 text-[15px] font-semibold cursor-pointer hover:text-white">Cancel</button>
          <button onClick={onConfirmUndo} className="h-10 px-5 rounded-full bg-white text-error text-[15px] font-bold border-0 cursor-pointer hover:opacity-90">Yes</button>
        </div>
      )}

      {hasHistory && !pendingUndo && (
        <button
          onClick={onRequestUndo}
          className="h-11 px-4 rounded-full bg-surface text-text text-[15px] font-semibold border-0 cursor-pointer inline-flex items-center gap-1.5 mb-4 hover:bg-alt"
        >
          <Undo2 size={18} />
          <span>Undo last point</span>
        </button>
      )}

      {/* Title */}
      <div className="pb-5">
        <div className="text-[14px] text-dim mb-0.5">Match finished</div>
        <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight flex items-center gap-2 md:text-[34px]">
          <Trophy size={26} className={`shrink-0 ${winnerColor}`} />
          <span className="truncate">{winnerName} win</span>
        </h1>
      </div>

      {/* Score card */}
      <div className="bg-surface rounded-[18px] px-3 py-4 mb-3 md:px-6 md:py-7">
        <div className="flex items-start gap-1 md:gap-4">
          {teamColumn(1)}
          <div className="font-display text-[32px] text-dim/50 flex-shrink-0 pt-12 md:text-[44px] md:pt-[66px]">–</div>
          {teamColumn(2)}
        </div>

        {/* Multi-set breakdown */}
        {sets.length > 1 && (
          <div className="flex justify-center gap-2 mt-4 md:gap-3 md:mt-6">
            {sets.map((s, i) => (
              <div key={i} className="bg-alt/60 rounded-[12px] px-3 py-1.5 text-center md:px-5 md:py-2">
                <div className="text-[12px] text-dim">Set {i + 1}</div>
                <div className="flex gap-1 items-center justify-center font-display text-[22px] leading-tight">
                  <span className={s.winner === 1 ? "text-accent" : "text-dim"}>{s.s1}</span>
                  <span className="text-dim">-</span>
                  <span className={s.winner === 2 ? "text-free" : "text-dim"}>{s.s2}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Match Story one-liner */}
      {framing && (
        <div className="bg-surface rounded-[18px] px-4 py-3.5 mb-3">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center flex-shrink-0 ${framingTone.chip}`}>
              <FramingIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[17px] font-bold text-text leading-snug">{framing.headline}</div>
              <div className="text-[14px] text-dim leading-snug mt-0.5">{framing.detail}</div>
            </div>
          </div>
        </div>
      )}

      <div className="text-[14px] text-dim text-center my-4">
        {onSaveResult && activeTourMatchId
          ? "Full stats will be on the match card after saving."
          : "Full stats will be on the match card."}
      </div>

      {onSaveResult && activeTourMatchId && (() => {
        const winnerTeamId = winner === 1 ? team1Id : team2Id;
        const finalS1 = sets.reduce((acc, s) => acc + (s.winner === 1 ? 1 : 0), 0);
        const finalS2 = sets.reduce((acc, s) => acc + (s.winner === 2 ? 1 : 0), 0);
        return (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => !isSaving && onSaveResult(activeTourMatchId, finalS1, finalS2, winnerTeamId, log, sets)}
            className="w-full h-14 rounded-[16px] bg-success text-white text-[17px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 mb-2.5 disabled:opacity-60 disabled:cursor-not-allowed enabled:hover:opacity-90"
          >
            {isSaving ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <Check size={20} strokeWidth={2.5} /> Save result
              </>
            )}
          </button>
        );
      })()}
      {reset && (
        <AppButton variant="accent" onClick={reset} className="h-14 rounded-[16px]">
          New match
        </AppButton>
      )}

    </div>
  );
};

export default MatchFinishedScreen;
