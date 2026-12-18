import { Trophy, Check, Undo2, Loader2 } from "lucide-react";
import { AppButton } from "./ui-new";
import { buildResultFraming } from "../lib/matchInsights";
import { useAuth } from "../contexts/AuthContext";
import { TONES, ICONS } from "./stats/storyTheme";
import { describeTeamById } from "../lib/teamDisplay";
import { MarcadorList, MarcadorStatRow } from "./Marcador";

/**
 * Lightweight "match finished" screen shown the moment the final point lands
 * (LiveScoreboard's winner branch). Deliberately minimal — no charts, no
 * tabs, no stat tables — so the save moment renders instantly on court.
 * Marcador order: who won and the final score first and big, then the Match
 * Story line and the set-by-set scores (shown, as before), and Save
 * result at the bottom. Undo (mis-tapped match point) is a small text action
 * at the top. Full stats live on the match card after saving
 * (MatchStatsOverlay → GameStats).
 *
 * `tone` = 'accent' (league) | 'free' (free play) colours the winner's score
 * and the Save button.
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
  tone = "accent",
  onExtend = null,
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
  const toneText = tone === "free" ? "text-free" : "text-accent";
  const winnerColor = derivedWinnerTeam === 1 ? "text-accent" : "text-free";
  const toneBg = tone === "free" ? "bg-free text-on-free" : "bg-accent text-on-accent";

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

  const multiSet = sets.length > 1;
  const nameOf = (teamNum) => teamInfo(teamNum === 1 ? team1Id : team2Id).title;
  const loserTeam = derivedWinnerTeam === 1 ? 2 : 1;

  // One scoreboard line: team name (players under a chosen team name) and
  // the big Bebas score. Winner first, bold, with the score in colour.
  const scoreLine = (teamNum, isWinner, last) => {
    const info = teamInfo(teamNum === 1 ? team1Id : team2Id);
    return (
      <div className={`flex items-center gap-3 py-3 ${last ? "" : "border-b border-line"}`}>
        <div className="flex-1 min-w-0">
          <div className={`text-[17px] truncate md:text-[20px] ${isWinner ? "font-bold text-text" : "font-semibold text-dim"}`}>
            {info.title}
          </div>
          {info.subtitle && (
            <div className="text-[14px] text-dim truncate">{info.subtitle}</div>
          )}
        </div>
        <span className={`font-display leading-none text-[64px] md:text-[88px] ${isWinner ? toneText : "text-dim"}`}>
          {scoreOf(teamNum)}
        </span>
      </div>
    );
  };

  const canSave = onSaveResult && activeTourMatchId;

  return (
    <div className="max-w-[440px] w-full mx-auto md:max-w-[640px] md:my-auto">

      {pendingUndo && (
        <div className="bg-error text-white rounded-[16px] pl-4 pr-1.5 py-1.5 flex items-center gap-2 mb-4">
          <span className="flex-1 min-w-0 text-[16px] font-bold leading-tight">Undo last point?</span>
          <button type="button" onClick={onCancelUndo} className="shrink-0 whitespace-nowrap h-11 px-3.5 rounded-full bg-transparent border-0 text-white text-[15px] font-semibold cursor-pointer hover:opacity-85">Cancel</button>
          <button type="button" onClick={onConfirmUndo} className="shrink-0 whitespace-nowrap h-11 px-5 rounded-full bg-white text-error text-[15px] font-bold border-0 cursor-pointer hover:opacity-90">Yes, undo</button>
        </div>
      )}

      {/* Kicker + the one quiet action (undo a mis-tapped match point) */}
      <div className="flex items-center justify-between gap-3 min-h-11">
        <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Match finished</span>
        {hasHistory && !pendingUndo && (
          <button
            type="button"
            onClick={onRequestUndo}
            className={`h-11 px-1 shrink-0 whitespace-nowrap bg-transparent border-0 cursor-pointer text-[15px] font-semibold inline-flex items-center gap-1.5 ${toneText} active:opacity-70`}
          >
            <Undo2 size={18} className="shrink-0" /> Undo last point
          </button>
        )}
      </div>

      {/* Who won, first and big */}
      <h1 className="m-0 font-display font-normal text-[44px] leading-none text-text break-words md:text-[52px]">
        <Trophy size={34} className={`inline-block shrink-0 align-baseline mr-2.5 ${winnerColor}`} />{winnerName} win
      </h1>

      {/* Final score: winner on top */}
      <div className="bg-surface rounded-[18px] px-4 pt-3 pb-1 mt-4">
        <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">
          {multiSet ? "Sets won" : "Final score"}
        </span>
        {scoreLine(derivedWinnerTeam, true, false)}
        {scoreLine(loserTeam, false, true)}
      </div>

      {/* Match story and set-by-set scores */}
      {(framing || multiSet) && (
        <MarcadorList className="mt-3">
          {framing && (
            <div className={`py-3 ${multiSet ? 'border-b border-line' : ''}`}>
              <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Match story</span>
              <span className="block text-[16px] font-semibold text-text">
                <FramingIcon size={18} className={`inline-block shrink-0 align-[-0.2em] mr-1.5 ${framingTone.text}`} />{framing.headline}
              </span>
              <p className="m-0 mt-0.5 text-[15px] text-dim leading-snug">{framing.detail}</p>
            </div>
          )}
          {multiSet && sets.map((s, i) => {
            const w = s.winner === 1 ? 1 : 2;
            const hi = Math.max(s.s1, s.s2);
            const lo = Math.min(s.s1, s.s2);
            return (
              <MarcadorStatRow
                key={i}
                label={`Set ${i + 1}`}
                name={nameOf(w)}
                value={`${hi}–${lo}`}
                last={i === sets.length - 1}
              />
            );
          })}
        </MarcadorList>
      )}

      <div className="text-[14px] text-dim text-center my-4">
        {canSave
          ? "Full stats show on the match card after saving."
          : "Full stats show on the match card."}
      </div>

      {canSave && (() => {
        const winnerTeamId = winner === 1 ? team1Id : team2Id;
        const finalS1 = sets.reduce((acc, s) => acc + (s.winner === 1 ? 1 : 0), 0);
        const finalS2 = sets.reduce((acc, s) => acc + (s.winner === 2 ? 1 : 0), 0);
        return (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => !isSaving && onSaveResult(activeTourMatchId, finalS1, finalS2, winnerTeamId, log, sets)}
            className={`w-full h-14 rounded-[16px] ${toneBg} text-[17px] font-bold border-0 cursor-pointer flex items-center justify-center gap-2 mb-2.5 disabled:opacity-60 disabled:cursor-not-allowed enabled:hover:opacity-90`}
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
      {/* One-set match, not saved yet: keep going as best of 3 (set 1 counts) */}
      {canSave && onExtend && !isSaving && (
        <>
          <button
            type="button"
            onClick={onExtend}
            className="w-full h-14 rounded-[16px] bg-surface text-text text-[17px] font-bold border-0 cursor-pointer hover:bg-alt active:bg-alt"
          >
            Play best of 3 instead
          </button>
          <p className="m-0 mt-2 mb-2.5 text-[13px] text-dim text-center">Set 1 counts. Goes to the break before set 2.</p>
        </>
      )}
      {reset && (
        <AppButton variant="accent" onClick={reset} className="h-14 rounded-[16px]">
          New match
        </AppButton>
      )}

    </div>
  );
};

export default MatchFinishedScreen;
