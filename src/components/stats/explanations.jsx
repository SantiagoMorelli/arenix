/**
 * Plain-language explanations for every stats section.
 *
 * Surfaced through help mode ("Explain") on the stats screens. Default off —
 * when the user turns it on, each section shows its entry from this map
 * straight under its title.
 *
 * Tone: one plain sentence per section that answers "what am I looking
 * at?". Column legends stay as one short line.
 */

export const EXPLANATIONS = {
  matchStory: (
    <>How the match went, in a few lines written from the point-by-point log.</>
  ),

  matchFlow: (
    <>Each line is one team's score as the points went by: solid orange for the first team, dashed blue for the second. Where a line climbs steeply, that team was on a run. Tap the chart to see a point.</>
  ),

  matchHighlights: (
    <>MVP is the player with the best net score (points scored minus errors). Biggest lead is the widest gap in the score; lead changes count how often the team in front changed. Open a line to see the points behind it.</>
  ),

  totalPoints: (
    <>Points per team across the whole match, with each set's score below.</>
  ),

  topPerformers: (
    <>Each player's points (big number) and net score (points minus errors). Open a player to see every point they won or gave away.</>
  ),

  serveBreakdown: (
    <>For each player: how many serves, aces and serve errors, and the share of their serves their team went on to win. Green is 60% or more, red is under 40%. Open a player to see every serve: solid for won, hollow for lost.</>
  ),

  pointTypes: (
    <>How each team's points ended: aces, spikes, blocks, tips or the rival's errors.</>
  ),

  serveEfficiency: (
    <>Teams: the share of their points won while serving. Above 50% means they were stronger on their own serve.</>
  ),

  matchDynamics: (
    <>Longest run of points in a row, how often the score was tied, how many points were played with the score within 2, and how long it all took.</>
  ),

  timing: (
    <>How long the match lasted, and the longest gap between two points (a rough longest rally).</>
  ),

  podium: (
    <>The top three teams. In a tournament it comes from the final; in free play, from the standings.</>
  ),

  playerAwards: (
    <>Titles for the stat leaders, counted only from matches scored point by point. A player needs at least 3 to win one.</>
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
    <>Players ranked by wins, then win %, then points. Open a player for their points, aces, spikes, blocks and errors, counted from matches scored point by point.</>
  ),

  history: (
    <>Every point, newest first, with the score at that moment and who scored or made the error.</>
  ),
};
