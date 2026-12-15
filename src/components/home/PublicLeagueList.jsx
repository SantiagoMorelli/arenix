import { useMemo, useState } from 'react'
import { Search, X, Check, MapPin } from 'lucide-react'
import { ListCard, ListRow, LeagueBadge, LivePill } from './HomeParts'
import { tournamentDisplayStatus } from './homeUtils'

/**
 * Search field + list of public leagues. Used by the guest home and the
 * Explore screen. One row per league: badge, name, city · players, and a
 * Live marker or a Join / Joined control for signed-in users.
 */
export default function PublicLeagueList({ leagues, joinedIds, canJoin, onJoin, onOpen, limit }) {
  const [query, setQuery] = useState('')

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (leagues || []).filter(l => {
      if (!q) return true
      return l.name.toLowerCase().includes(q)
        || (l.city || '').toLowerCase().includes(q)
        || (l.tournaments || []).some(t => t.name.toLowerCase().includes(q))
    })
    const live = l => (l.tournaments || []).some(t => tournamentDisplayStatus(t) === 'live')
    list.sort((a, b) =>
      (Number(joinedIds?.has(b.id)) - Number(joinedIds?.has(a.id))) || (Number(live(b)) - Number(live(a))))
    return limit && !q ? list.slice(0, limit) : list
  }, [leagues, query, joinedIds, limit])

  return (
    <div>
      <label className="flex items-center gap-2 bg-alt rounded-[12px] px-3 h-11 mb-3">
        <Search size={18} className="text-dim shrink-0" />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search leagues, cities, tournaments"
          className="flex-1 min-w-0 bg-transparent border-0 text-[16px] text-text placeholder:text-dim outline-none"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-dim p-1 bg-transparent border-0 cursor-pointer">
            <X size={16} />
          </button>
        )}
      </label>

      {visible.length === 0 ? (
        <div className="bg-surface rounded-[18px] px-5 py-8 text-center">
          <div className="text-[16px] font-semibold text-text">
            {query ? `Nothing found for "${query}"` : 'No public leagues yet'}
          </div>
          {query && <div className="text-[14px] text-dim mt-1">Try another city or league name.</div>}
        </div>
      ) : (
        <ListCard>
          {visible.map(l => {
            const isLive = (l.tournaments || []).some(t => tournamentDisplayStatus(t) === 'live')
            const joined = joinedIds?.has(l.id)
            let trailing
            if (joined) {
              trailing = (
                <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-success shrink-0">
                  <Check size={14} /> Joined
                </span>
              )
            } else if (canJoin) {
              trailing = (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={e => { e.stopPropagation(); onJoin(l) }}
                  onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); onJoin(l) } }}
                  className="shrink-0 px-3.5 h-8 inline-flex items-center rounded-full bg-accent/15 text-accent text-[14px] font-semibold cursor-pointer active:opacity-70"
                >
                  Join
                </span>
              )
            } else if (isLive) {
              trailing = <LivePill />
            }
            return (
              <ListRow
                key={l.id}
                onClick={() => onOpen(l)}
                leading={<LeagueBadge league={l} />}
                title={l.name}
                subtitle={
                  <span className="inline-flex items-center gap-1 min-w-0">
                    {l.city && <><MapPin size={13} className="shrink-0" /><span className="truncate">{l.city}</span><span>·</span></>}
                    <span className="shrink-0">{l.playerCount} players</span>
                    {isLive && (joined || canJoin) && <span className="text-success shrink-0">· Live</span>}
                  </span>
                }
                trailing={trailing}
              />
            )
          })}
        </ListCard>
      )}
    </div>
  )
}
