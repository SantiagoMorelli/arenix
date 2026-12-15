/**
 * useFreePlay — fetches a free play session with nested players, teams, and games.
 * Exposes thin mutation wrappers that call the service then refetch.
 *
 * Like useLeague: `loading` is only true for the first load, a refetch swaps
 * the data in without the skeleton, and the session refreshes quietly when the
 * app becomes visible again after RETURN_REFRESH_MS.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import {
  getFreePlay,
  finishFreePlay,
  deleteFreePlay,
  updateFreePlay,
  addFreePlayPlayer,
  removeFreePlayPlayer,
  createFreePlayTeam,
  updateFreePlayTeam,
  deleteFreePlayTeam,
  createFreePlayGame,
  generateFreePlayInviteLink,
  isFreePlayAdmin,
  canEditFreePlay,
} from '../services/freePlayService'
import { useAuth } from '../contexts/AuthContext'

const RETURN_REFRESH_MS = 30_000

export function useFreePlay(id) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const { session: authSession } = useAuth()
  const userId = authSession?.user?.id

  const loadedIdRef = useRef(null)
  const lastFetchRef = useRef(0)
  const requestRef = useRef(0)

  const fetch = useCallback(async () => {
    if (!id) { setLoading(false); return }
    if (loadedIdRef.current !== id) setLoading(true)
    setError(null)
    const request = ++requestRef.current
    lastFetchRef.current = Date.now()
    try {
      const data = await getFreePlay(id)
      if (request !== requestRef.current) return
      loadedIdRef.current = id
      setSession(data)
    } catch (err) {
      if (request !== requestRef.current) return
      setError(err.message || 'Failed to load session')
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }, [id])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the session when the screen opens
  useEffect(() => { fetch() }, [fetch])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastFetchRef.current < RETURN_REFRESH_MS) return
      fetch()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [fetch])

  // ── Permission flags ───────────────────────────────────────────────────────

  /** True if the current user is the admin/creator (or the session is legacy). */
  const isAdmin  = session ? canEditFreePlay(session, userId) : false
  /** True if the current user is strictly the creator (not just legacy-admin). */
  const isOwner  = session ? isFreePlayAdmin(session, userId) : false

  // ── Mutations ──────────────────────────────────────────────────────────────

  const addPlayer = async (name, leaguePlayerId = null) => {
    const player = await addFreePlayPlayer(id, {
      name,
      leaguePlayerId,
      freePlayName: session?.name,
    })
    setSession(s => s ? { ...s, players: [...s.players, player] } : s)
    return player
  }

  const removePlayer = async (playerId) => {
    await removeFreePlayPlayer(playerId)
    setSession(s => s ? {
      ...s,
      players: s.players.filter(p => p.id !== playerId),
      // Also clean the player out of any team rosters
      teams: s.teams.map(t => ({
        ...t,
        playerIds: t.playerIds.filter(pid => pid !== playerId),
      })),
    } : s)
  }

  const createTeam = async (name, playerIds) => {
    const team = await createFreePlayTeam(id, name, playerIds)
    setSession(s => s ? { ...s, teams: [...s.teams, team] } : s)
    return team
  }

  const updateTeam = async (teamId, patch) => {
    const updated = await updateFreePlayTeam(teamId, patch)
    setSession(s => s ? {
      ...s,
      teams: s.teams.map(t => t.id === teamId ? updated : t),
    } : s)
    return updated
  }

  const deleteTeam = async (teamId) => {
    await deleteFreePlayTeam(teamId)
    setSession(s => s ? { ...s, teams: s.teams.filter(t => t.id !== teamId) } : s)
  }

  const startGame = async (team1Id, team2Id, setsPerMatch = 1) => {
    const game = await createFreePlayGame(id, team1Id, team2Id, setsPerMatch)
    setSession(s => s ? { ...s, games: [...(s.games || []), game] } : s)
    return game
  }

  const finishSession = async () => {
    await finishFreePlay(id)
    setSession(s => s ? { ...s, status: 'finished' } : s)
  }

  const deleteSession = async () => {
    await deleteFreePlay(id)
  }

  const updateSession = async ({ name, leagueId } = {}) => {
    const patch = {}
    if (name !== undefined) patch.name = name
    if (leagueId !== undefined) patch.leagueId = leagueId
    const updated = await updateFreePlay(id, patch)
    setSession(s => s ? {
      ...s,
      name:      updated?.name ?? s.name,
      league_id: Object.prototype.hasOwnProperty.call(patch, 'leagueId')
        ? (patch.leagueId || null)
        : s.league_id,
    } : s)
    return updated
  }

  // Invite link — uses session object (includes invite_code) when available
  const inviteLink = session
    ? generateFreePlayInviteLink(session)
    : (id ? generateFreePlayInviteLink(id) : '')

  return {
    session, loading, error, refetch: fetch,
    isAdmin, isOwner,
    addPlayer, removePlayer,
    createTeam, updateTeam, deleteTeam,
    startGame, finishSession, deleteSession, updateSession,
    inviteLink,
  }
}
