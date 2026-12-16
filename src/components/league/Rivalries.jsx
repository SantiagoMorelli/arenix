import { Swords } from 'lucide-react'
import SectionTitle from '../tournament/SectionTitle'

/**
 * Head to head, kept short: with a player linked to the viewer, their own
 * most-played opponents (them on the left); otherwise the league's most
 * repeated matchups. Teams change every tournament, so these are players
 * across the net. Three rows at most.
 */
export default function Rivalries({ rivalries, myPlayerId, onSelectPlayer }) {
  const mine = myPlayerId
    ? (rivalries || [])
        .filter(r => r.aId === myPlayerId || r.bId === myPlayerId)
        .map(r => (r.aId === myPlayerId ? r : {
          ...r, aId: r.bId, bId: r.aId, aName: r.bName, bName: r.aName, aWins: r.bWins, bWins: r.aWins,
        }))
    : []
  // League view: teammates share every result, so skip rows that repeat a
  // player already shown and keep three different matchups.
  const distinct = () => {
    const seen = new Set()
    const out = []
    for (const r of rivalries || []) {
      if (seen.has(r.aId) || seen.has(r.bId)) continue
      seen.add(r.aId); seen.add(r.bId)
      out.push(r)
    }
    return out
  }
  const list = (mine.length ? mine : distinct()).slice(0, 3)
  if (!list.length) return null
  return (
    <>
      <SectionTitle aside="Head to head">{mine.length ? 'Your rivalries' : 'Rivalries'}</SectionTitle>
      <div className="bg-surface rounded-[18px] overflow-hidden mb-6">
        {list.map((r, i, arr) => (
          <div
            key={`${r.aId}-${r.bId}`}
            className={`flex items-center gap-2 px-4 py-3 ${i < arr.length - 1 ? 'border-b border-line' : ''}`}
          >
            <button
              type="button"
              onClick={() => onSelectPlayer(r.aId)}
              className="flex-1 min-w-0 text-right bg-transparent border-0 p-0 text-[15px] font-semibold text-text truncate cursor-pointer"
            >
              {r.aName}
            </button>
            <div className="flex flex-col items-center flex-shrink-0 w-[72px]">
              <span className="font-display text-[24px] leading-none text-accent">
                {r.aWins}–{r.bWins}
              </span>
              <span className="text-[11px] text-dim mt-0.5 flex items-center gap-0.5">
                <Swords size={10} />{r.played} games
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectPlayer(r.bId)}
              className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 text-[15px] font-semibold text-text truncate cursor-pointer"
            >
              {r.bName}
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
