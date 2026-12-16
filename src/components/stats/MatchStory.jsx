import { MarcadorFigure } from "../Marcador";
import { InfoPanel } from "./StatInfo";
import { EXPLANATIONS } from "./explanations";
import { TONES, STORY_KINDS } from "./storyTheme";

/**
 * How the match went, in words (Marcador style). Renders the story object
 * produced by `buildMatchStory` (src/lib/matchInsights.js):
 *   - one card: a kicker naming the kind of match (comeback, nail-biter…),
 *     the headline in Bebas, one plain sentence, then up to `maxInsights`
 *     short findings as list rows;
 *   - when the viewer played, a "How you played" card with 2–4 big numbers
 *     and the takeaway.
 * It sits straight under the scoreboard and reads as its caption, so it has
 * no section title (its note shows in help mode). `showKind={false}` drops
 * the kicker when the scoreboard above already names the kind of match.
 * The score itself is on the scoreboard, so it is not repeated here.
 */

export default function MatchStory({ story, helpMode = false, showKind = true, maxInsights = 4 }) {
  if (!story) return null;
  const { framing, personal } = story;
  const insights = story.insights.slice(0, maxInsights);
  const tone = TONES[framing.tone] ?? TONES.dim;

  return (
    <>
      <InfoPanel open={helpMode}>{EXPLANATIONS.matchStory}</InfoPanel>

      <div className="bg-surface rounded-[18px] px-4 mb-4">
        <div className="py-4">
          {showKind && (
            <span className={`block mb-1 text-[12px] font-semibold tracking-[0.08em] uppercase ${tone.text}`}>
              {STORY_KINDS[framing.id] || "Result"}
            </span>
          )}
          <h3 className="m-0 font-display font-normal text-[30px] leading-none text-text">
            {framing.headline}
          </h3>
          <p className="m-0 mt-2 text-[15px] text-dim leading-snug">
            {framing.detail}
          </p>
        </div>

        {insights.map(insight => (
          <div key={insight.id} className="py-3 border-t border-line">
            <span className="block text-[16px] font-semibold text-text leading-snug">{insight.headline}</span>
            <span className="block text-[14px] text-dim leading-snug mt-0.5">{insight.detail}</span>
          </div>
        ))}
      </div>

      {personal && <HowYouPlayed personal={personal} />}
    </>
  );
}

function HowYouPlayed({ personal }) {
  const figures = personal.slim
    ? [
        { value: personal.serve.count, label: "Serves" },
        { value: `${personal.serve.pct}%`, label: "Serves won" },
      ]
    : [
        { value: personal.pts, label: "Points", tone: "accent" },
        { value: `${personal.contributionPct}%`, label: "Of team" },
        ...(personal.serve.count > 0
          ? [{ value: `${personal.serve.pct}%`, label: "Serves won" }]
          : []),
        ...(personal.showErrors
          ? [{ value: personal.errors, label: "Mistakes", tone: personal.errors > personal.pts ? "error" : undefined }]
          : []),
      ];

  return (
    <div className="bg-surface rounded-[18px] px-4 py-4 mb-4">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-accent">How you played</span>
        {personal.isTopScorer && (
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-success">Top scorer</span>
        )}
      </div>

      <div className="flex gap-3">
        {figures.map(f => (
          <MarcadorFigure key={f.label} value={f.value} label={f.label} tone={f.tone} />
        ))}
      </div>

      {personal.takeaway && (
        <p className="m-0 mt-3 pt-3 border-t border-line text-[15px] text-text leading-snug">
          {personal.takeaway}
        </p>
      )}
    </div>
  );
}
