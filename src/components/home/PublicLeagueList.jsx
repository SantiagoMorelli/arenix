import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { ListCard, NameRow, LeagueTile } from './HomeParts'
import { tournamentDisplayStatus } from './homeUtils'
import { MarcadorEmpty } from '../Marcador'
import { useIsDesktop } from '../../hooks/useMediaQuery'

/**
 * Search field + list of public leagues (Marcador style). Used by the guest
 * home and the Explore screen. One row per league: a kicker line (LIVE when
 * a tournament is being played, city, players), the name in Bebas and a
 * Join / Joined control for signed-in users.
 */
export default function PublicLeagueList({ leagues, joinedIds, canJoin, onJoin, onOpen, limit }) {
  const [query, setQuery] = useState('')
  const isDesktop = useIsDesktop()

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
      <label className="flex items-center gap-2 bg-surface rounded-[14px] pl-4 pr-2 h-12 mb-3 border border-transparent focus-within:border-accent transition-colors lg:max-w-[480px] lg:mb-4">
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search leagues, cities, tournaments"
          aria-label="Search leagues"
          className="flex-1 min-w-0 bg-transparent border-0 text-[16px] text-text placeholder:text-dim/60 outline-none"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="w-8 h-8 flex items-center justify-center text-dim bg-transparent border-0 cursor-pointer">
            <X size={16} />
          </button>
        )}
      </label>

      {visible.length === 0 ? (
        <MarcadorEmpty
          title={query ? 'Nothing found' : 'No public leagues yet'}
          text={query ? `No league matches "${query}". Try another city or name.` : null}
        />
      ) : isDesktop ? (
        <LeagueGrid leagues={visible} joinedIds={joinedIds} canJoin={canJoin} onJoin={onJoin} onOpen={onOpen} />
      ) : (
        <ListCard>
          {visible.map(l => {
            const { isLive, joined, kicker } = describe(l, joinedIds)
            return (
              <NameRow
                key={l.id}
                live={isLive}
                kicker={kicker}
                name={l.name}
                onClick={() => onOpen(l)}
                trailing={joinControl(l, joined, canJoin, onJoin)}
              />
            )
          })}
        </ListCard>
      )}
    </div>
  )
}

/** Live, joined and the kicker line ("Sydney · 24 players") of a league. */
function describe(l, joinedIds) {
  const tournaments = l.tournaments || []
  return {
    tournaments,
    isLive: tournaments.some(t => tournamentDisplayStatus(t) === 'live'),
    joined: !!joinedIds?.has(l.id),
    kicker: [l.city, `${l.playerCount} players`].filter(Boolean).join(' · '),
  }
}

/**
 * Right side of a league row: "Joined" for a league the user is in, a Join
 * button when they can join, otherwise the row's chevron (undefined).
 */
function joinControl(l, joined, canJoin, onJoin) {
  if (joined) {
    return <span className="shrink-0 text-[12px] font-bold tracking-[0.08em] uppercase text-success">Joined</span>
  }
  if (canJoin) {
    return (
      <span
        role="button"
        tabIndex={0}
        onClick={e => { e.stopPropagation(); onJoin(l) }}
        onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); onJoin(l) } }}
        className="shrink-0 h-9 px-4 inline-flex items-center rounded-full bg-accent text-on-accent text-[14px] font-semibold cursor-pointer active:opacity-80 hover:opacity-90"
      >
        Join
      </span>
    )
  }
  return undefined
}

/** Large screens: the same leagues as a grid of cards. */
function LeagueGrid({ leagues, joinedIds, canJoin, onJoin, onOpen }) {
  return (
    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
      {leagues.map(l => {
        const { tournaments, isLive, joined, kicker } = describe(l, joinedIds)
        return (
          <LeagueTile
            key={l.id}
            league={l}
            live={isLive}
            onClick={() => onOpen(l)}
            aside={joinControl(l, joined, canJoin, onJoin) ?? null}
            subtitle={kicker}
            meta={`${tournaments.length} ${tournaments.length === 1 ? 'tournament' : 'tournaments'}`}
          />
        )
      })}
    </div>
  )
}
