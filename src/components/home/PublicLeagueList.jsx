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
 * Join / Joined control for signed-in users (beside the row, never inside
 * its button).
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
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="w-11 h-11 -mr-1 flex items-center justify-center text-dim bg-transparent border-0 cursor-pointer">
            <X size={16} />
          </button>
        )}
      </label>

      {visible.length === 0 ? (
        <MarcadorEmpty
          title={query ? 'Nothing found' : 'No public leagues yet'}
          text={query ? `No league matches "${query}". Try another city or name.` : 'Public leagues show up here as soon as one opens.'}
        />
      ) : isDesktop ? (
        <LeagueGrid leagues={visible} joinedIds={joinedIds} canJoin={canJoin} onJoin={onJoin} onOpen={onOpen} />
      ) : (
        <ListCard>
          {visible.map(l => {
            const { isLive, joined, kicker } = describe(l, joinedIds)
            const join = joinControl(l, joined, canJoin, onJoin)
            return (
              <div key={l.id} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <NameRow
                    live={isLive}
                    kicker={kicker}
                    name={l.name}
                    onClick={() => onOpen(l)}
                    trailing={join ? null : undefined}
                  />
                </div>
                {join}
              </div>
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
  const players = l.playerCount > 0 ? `${l.playerCount} ${l.playerCount === 1 ? 'player' : 'players'}` : null
  return {
    tournaments,
    isLive: tournaments.some(t => tournamentDisplayStatus(t) === 'live'),
    joined: !!joinedIds?.has(l.id),
    kicker: [l.city, players].filter(Boolean).join(' · '),
  }
}

/**
 * Right side of a league row, outside the row's own button: "Joined" for a
 * league the user is in, a Join button (44px tap area) when they can join,
 * otherwise null and the row keeps its chevron.
 */
function joinControl(l, joined, canJoin, onJoin) {
  if (joined) {
    return <span className="shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Joined</span>
  }
  if (canJoin) {
    return (
      <button
        type="button"
        onClick={() => onJoin(l)}
        aria-label={`Join ${l.name}`}
        className="shrink-0 h-11 flex items-center bg-transparent border-0 p-0 cursor-pointer group"
      >
        <span className="h-9 px-4 inline-flex items-center rounded-full bg-accent text-on-accent text-[14px] font-semibold group-active:opacity-80 group-hover:opacity-90">
          Join
        </span>
      </button>
    )
  }
  return null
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
            aside={joinControl(l, joined, canJoin, onJoin)}
            subtitle={kicker}
            meta={tournaments.length ? `${tournaments.length} ${tournaments.length === 1 ? 'tournament' : 'tournaments'}` : null}
          />
        )
      })}
    </div>
  )
}
