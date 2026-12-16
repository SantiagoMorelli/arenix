/**
 * Clip types: optional tags on uploaded clips, plus the "What to film" guide.
 * Shared by the app, /api/drive/clips (validation) and the story export.
 *
 * Groups:
 *   play      in a match: the rally itself
 *   reaction  in a match: faces and gestures around a point
 *   moment    the tournament as a whole ("Tournament moments")
 *
 * Seconds and goals follow the tournament-video skill: it cuts about 8 s
 * around each key point, puts drone shots behind the title and group cards,
 * and makes 3 vertical Reels cropped from horizontal footage.
 */

export const CLIP_TYPE_GROUPS = [
  {
    id: 'play',
    label: 'Plays',
    scope: 'match',
    seconds: '8–15 s',
    hint: 'Start before the serve, stop after the celebration.',
    goal: 10,
    types: [
      { id: 'serve', label: 'Serve' },
      { id: 'ace', label: 'Ace' },
      { id: 'spike', label: 'Spike' },
      { id: 'block', label: 'Block' },
      { id: 'dig', label: 'Defense / save' },
      { id: 'long_rally', label: 'Long rally' },
      { id: 'funny_error', label: 'Funny error' },
    ],
  },
  {
    id: 'reaction',
    label: 'Reactions',
    scope: 'match',
    seconds: '3–5 s',
    hint: 'Close on faces, right after a big point.',
    goal: 5,
    types: [
      { id: 'celebration', label: 'Celebration' },
      { id: 'smile', label: 'Smile' },
      { id: 'frustration', label: 'Frustration' },
      { id: 'hand_signals', label: 'Hand signals' },
      { id: 'high_five_hug', label: 'High five / hug' },
    ],
  },
  {
    id: 'moment',
    label: 'Tournament moments',
    scope: 'tournament',
    seconds: '5–10 s',
    hint: 'Hold the phone still; slow pans only.',
    goal: 4,
    types: [
      { id: 'arrival', label: 'Arrival / walking in' },
      { id: 'warmup', label: 'Warm-up' },
      { id: 'venue', label: 'The venue' },
      { id: 'crowd', label: 'Crowd' },
      { id: 'drone', label: 'Drone' },
      { id: 'podium', label: 'Podium / trophy' },
    ],
  },
]

/** Interviews are a kind of upload, not a type, but the guide counts them too. */
export const INTERVIEW_GOAL = 2

const BY_ID = new Map(CLIP_TYPE_GROUPS.flatMap(g => g.types.map(t => [t.id, { ...t, group: g.id }])))

/** { id, label, group } or null. */
export function clipType(id) {
  return BY_ID.get(id) || null
}

/** Types allowed for a scope ('match' | 'tournament'). */
export function clipTypesFor(scope) {
  return CLIP_TYPE_GROUPS.filter(g => g.scope === scope)
}

export function isClipTypeFor(id, scope) {
  const t = clipType(id)
  return !!t && CLIP_TYPE_GROUPS.find(g => g.id === t.group)?.scope === scope
}

/**
 * The day in order, for the "What to film" guide.
 * Each step names the groups it covers.
 */
export const FILMING_DAY = [
  { title: 'Before the first match', text: 'Arrival, the venue, warm-up. A drone shot if there is one.', groups: ['moment'] },
  { title: 'In every match', text: 'Plays and reactions. Tag the players if you know them.', groups: ['play', 'reaction'] },
  { title: 'At the end', text: 'Podium and trophy, then interviews with the champions.', groups: ['moment'] },
]

export const FILMING_TIPS = [
  'Film horizontally: the Reels are cropped from it.',
  'Upload from the original video, not a WhatsApp copy: WhatsApp loses the time it was filmed.',
  'Stay on one court during a match, so clips line up with its points.',
]
