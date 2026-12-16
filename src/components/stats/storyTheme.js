import {
  Trophy, Flame, Gift, Star, Zap, Target, Repeat, TrendingUp,
  AlertTriangle, Sparkles, Flag, HeartCrack,
} from "lucide-react";

/**
 * Tone (and legacy icon) maps for the Match Story. The insight engine
 * (src/lib/matchInsights.js) emits string keys so it stays React-free;
 * these maps resolve them to static Tailwind classes (literal strings keep
 * them analyzable by the Tailwind JIT).
 *
 * In the Marcador style the story is told in words: MatchStory only uses
 * `text` (the colour of the kicker over the headline). `chip`, `card`,
 * `label` and ICONS stay for MatchFinishedScreen, which still reads them.
 */

export const ICONS = {
  trophy:   Trophy,
  flame:    Flame,
  gift:     Gift,
  star:     Star,
  zap:      Zap,
  target:   Target,
  repeat:   Repeat,
  trendUp:  TrendingUp,
  alert:    AlertTriangle,
  sparkles: Sparkles,
  flag:     Flag,
  heart:    HeartCrack,
};

export const TONES = {
  success: { text: "text-success", chip: "bg-success/15 text-success", card: "bg-gradient-to-br from-success/15 to-surface border-success/40", label: "success" },
  error:   { text: "text-error",   chip: "bg-error/15 text-error",     card: "bg-gradient-to-br from-error/15 to-surface border-error/40",     label: "dim" },
  accent:  { text: "text-accent",  chip: "bg-accent/15 text-accent",   card: "bg-gradient-to-br from-accent/15 to-surface border-accent/40",   label: "accent" },
  free:    { text: "text-free",    chip: "bg-free/15 text-free",       card: "bg-gradient-to-br from-free/15 to-surface border-free/40",       label: "free" },
  dim:     { text: "text-dim",     chip: "bg-alt text-dim",            card: "bg-gradient-to-br from-alt/60 to-surface border-line",           label: "dim" },
};

/** The kind of match in one or two words, from the story's framing id. */
export const STORY_KINDS = {
  "comeback":    "Comeback",
  "nail-biter":  "Nail-biter",
  "comfortable": "Comfortable win",
  "solid":       "Result",
};
