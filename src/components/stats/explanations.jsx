/* eslint-disable react-refresh/only-export-components -- this file exports a data
   map of JSX nodes, not hot-reloadable components. */

/**
 * Plain-language explanations for every stats section.
 *
 * Surfaced through the help-mode toggle in GameStats. Default off — when the
 * user flips it on, each section reveals a small help icon next to its label,
 * and tapping the icon expands the corresponding entry from this map.
 *
 * Tone: one plain sentence per section that answers "what am I looking
 * at?". Column legends stay as one short line.
 */

export const EXPLANATIONS = {
  matchStory: (
    <>A short summary of how the match went, written from the point-by-point log.</>
  ),

  matchFlow: (
    <>Each dot is one point, in order: orange for team 1, teal for team 2. Long runs of one colour are streaks.</>
  ),

  matchHighlights: (
    <>MVP is the best net score (points minus errors), plus the biggest lead and how many times the lead changed.</>
  ),

  totalPoints: (
    <>Points per team across the whole match, with each set's score below.</>
  ),

  topPerformers: (
    <>Each player's points, with net points (points minus errors) next to the name. Tap a player to see their key moments.</>
  ),

  serveBreakdown: (
    <>How often each player served, how many aces, and the share of their serves their team won.</>
  ),

  pointTypes: (
    <>How each team's points ended: aces, spikes, blocks, tips or the rival's errors.</>
  ),

  serveEfficiency: (
    <>Share of each team's points won while serving. Above 50% means they were stronger on serve.</>
  ),

  matchDynamics: (
    <>Longest run of points in a row, how often the score was tied, and points played within 2.</>
  ),

  timing: (
    <>How long the match lasted, and the longest gap between two points (a rough longest rally).</>
  ),

  podium: (
    <>The top three teams. In a tournament it comes from the final; in free play, from the standings.</>
  ),

  playerAwards: (
    <>Titles for the stat leaders, counted only from matches scored point by point.</>
  ),

  finalStandings: (
    <>W/L wins and losses, PF/PA points for and against, PD the difference, PTS table points.</>
  ),

  matchRecords: (
    <>The standout matches: biggest win, highest score, longest streak, biggest comeback and longest game.</>
  ),

  playerPodium: (
    <>Players ranked on their own, by wins, then win %, then points.</>
  ),

  playerRankings: (
    <>Each player's wins, losses, win %, points, how they scored them and errors. Swipe sideways for more.</>
  ),

  history: (
    <>Every point, newest first, with the score at that moment and who scored or made the error.</>
  ),
};
