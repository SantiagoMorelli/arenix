/**
 * Explanation text for the profile screens. They all live in one place,
 * the "How stats work" sheet in the ⋯ menu, so the sections stay clean.
 * Written neutrally: the same screens show your profile and other players'.
 *
 * One plain sentence per section.
 */

export const PROFILE_EXPLANATIONS = {
  rank: (
    <>Place in the league ranking, ordered by ELO. The line under it is the move after the last closed tournament.</>
  ),

  form: (
    <>The last five results, newest first. W is a win, L a loss.</>
  ),

  performance: (
    <>Career numbers across league matches. Per-match numbers only count matches scored point by point.</>
  ),

  eloHistory: (
    <>How ELO moved in each closed tournament. Missing one costs 10 points, shared among the players who came.</>
  ),

  achievements: (
    <>Badges for milestones like matches played, streaks and serving. Tap one to see how close it is.</>
  ),

  playerStats: (
    <>Built from every point logged in league tournaments. Each part needs 3 matches scored point by point.</>
  ),

  serving: (
    <>How often the team wins the point on this player's serve, the aces, and how many serves stay in play.</>
  ),

  pressure: (
    <>Scoring in close moments: the end of a set, when receiving, and when behind by 2 or more.</>
  ),

  strengths: (
    <>Points by shot type and where the errors come from. The top shot is the one that scores most.</>
  ),

  playstyle: (
    <>The style comes from the shot used more than a typical player. Traits appear after enough matches.</>
  ),

  leagues: (
    <>The leagues you're in, with your rank and ELO in each. Tap one to open it.</>
  ),
}

/** Order and titles of the "How stats work" sheet. */
export const EXPLANATION_ORDER = [
  ['rank', 'Rank'],
  ['form', 'Recent results'],
  ['performance', 'Performance'],
  ['eloHistory', 'ELO history'],
  ['achievements', 'Achievements'],
  ['playerStats', 'Stats'],
  ['serving', 'Serving'],
  ['pressure', 'Pressure'],
  ['strengths', 'Strengths'],
  ['playstyle', 'Playstyle'],
  ['leagues', 'Leagues'],
]
