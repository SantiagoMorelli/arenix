import { useState, useEffect, useRef } from 'react'
import { getLeaguePlayers } from '../../services/playerService'
import { AppSheet } from '../ui-new'
import { MarcadorPills, MarcadorLabel } from '../Marcador'
import { BigButton } from '../mixto/MixtoParts'
import { Skeleton } from '../ScreenSkeleton'

const FIELD = 'w-full h-12 bg-alt rounded-[14px] px-4 text-[16px] text-text border border-transparent outline-none focus:border-accent placeholder:text-dim/60 transition-colors'

/**
 * Add player sheet (Marcador style). With a linked league: pills to pick
 * "From league" (search, tap a name to add it) or "Guest" (type a name).
 * The sheet stays open so several players go in one after another (league
 * players drop off the list once added); the last one added is confirmed
 * at the bottom. Close with X or the backdrop.
 */
export default function AddPlayerModal({ session, onAdd, onClose }) {
  const hasLeague = !!session.league_id
  const [tab, setTab]               = useState(hasLeague ? 'league' : 'guest')
  const [leaguePlayers, setLeague]  = useState([])
  const [loadingLeague, setLoading] = useState(false)
  const [search, setSearch]         = useState('')
  const [guestName, setGuestName]   = useState('')
  const [adding, setAdding]         = useState(false)
  const [lastAdded, setLastAdded]   = useState('')
  const guestRef = useRef(null)

  useEffect(() => {
    if (!hasLeague || tab !== 'league') return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the spinner while league players load
    setLoading(true)
    getLeaguePlayers(session.league_id)
      .then(setLeague)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [tab, hasLeague, session.league_id])

  const alreadyIn = new Set(session.players.map(p => p.leaguePlayerId).filter(Boolean))
  const filtered  = leaguePlayers
    .filter(p => !alreadyIn.has(p.id))
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()))

  const handleAddLeague = async (player) => {
    setAdding(true)
    try { await onAdd(player.name, player.id) }
    finally { setAdding(false) }
    setLastAdded(player.name)
  }

  const addedLine = lastAdded && !adding && (
    <div className="text-[14px] text-dim text-center" role="status">
      <span className="font-semibold text-success">{lastAdded}</span> added
    </div>
  )

  const handleAddGuest = async () => {
    if (!guestName.trim()) return
    const name = guestName.trim()
    setAdding(true)
    try { await onAdd(name, null) }
    finally { setAdding(false) }
    setGuestName('')
    setLastAdded(name)
    guestRef.current?.focus()
  }

  return (
    <AppSheet open onClose={onClose} title="Add player">
      {hasLeague && (
        <MarcadorPills
          items={[{ id: 'league', label: 'From league' }, { id: 'guest', label: 'Guest' }]}
          active={tab}
          onChange={setTab}
          className="mb-4 [&>button]:h-11 [&>button:not(.bg-accent)]:bg-alt"
        />
      )}

      {tab === 'league' ? (
        <div className="flex flex-col gap-3">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search players"
            aria-label="Search players"
            autoFocus
            className={FIELD}
          />

          {loadingLeague ? (
            <div className="flex flex-col gap-2 py-1" role="status" aria-label="Loading">
              <Skeleton className="h-12 w-full" rounded="rounded-[12px]" />
              <Skeleton className="h-12 w-full" rounded="rounded-[12px]" />
              <Skeleton className="h-12 w-full" rounded="rounded-[12px]" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center text-[15px] text-dim py-8">
              {search ? 'No players match your search' : 'Every league player is already in'}
            </div>
          ) : (
            <div className="flex flex-col">
              {filtered.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleAddLeague(p)}
                  disabled={adding}
                  className={`w-full min-h-12 flex items-center gap-3 py-1.5 bg-transparent border-0 text-left cursor-pointer active:opacity-70 disabled:opacity-50 ${
                    i < filtered.length - 1 ? 'border-b border-line' : ''
                  }`}
                >
                  <span className="flex-1 min-w-0 truncate text-[16px] font-semibold text-text">{p.name}</span>
                  <span className="shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{p.level || 'beginner'}</span>
                  <span className="shrink-0 text-[15px] font-semibold text-accent">Add</span>
                </button>
              ))}
            </div>
          )}
          {addedLine}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <MarcadorLabel className="text-dim">Guest name</MarcadorLabel>
            <input
              ref={guestRef}
              value={guestName}
              onChange={e => setGuestName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddGuest()}
              placeholder="e.g. Maria"
              autoFocus
              className={FIELD}
            />
          </label>
          <BigButton onClick={handleAddGuest} disabled={!guestName.trim() || adding}>
            {adding ? 'Adding…' : 'Add guest'}
          </BigButton>
          {addedLine}
        </div>
      )}
    </AppSheet>
  )
}
