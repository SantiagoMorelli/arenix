/**
 * Clip types: optional tags on uploaded clips.
 * Shared by the app, /api/drive/clips (validation) and the story export.
 * The "What to film" counters and guide cards live in lib/filmingGoals.js.
 *
 * Groups:
 *   play      in a match: the rally itself
 *   reaction  in a match: faces and gestures around a point
 *   moment    the tournament as a whole ("Tournament moments")
 */

export const CLIP_TYPE_GROUPS = [
  {
    id: 'play',
    label: 'Plays',
    scope: 'match',
    seconds: '8–15 s',
    hint: 'Start before the serve, stop after the celebration.',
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
