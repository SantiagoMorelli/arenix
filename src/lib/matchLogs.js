/**
 * matchLogs — the league loads without the point-by-point logs
 * (`matches.log`, most of the bytes); screens that read them fetch them on
 * demand and get a copy of the league or tournament with every match's `log`
 * filled in, so their code keeps reading `match.log` unchanged.
 *
 * Pure: the fetch is passed in (see loadLeagueLogs in leagueService), so the
 * merge and the cache can be tested without Supabase.
 */

/**
 * Copy of a tournament (as built by getLeagueById) with `log` set on every
 * match of its groups, knockout rounds and free-play slots. Matches with no
 * entry in `logs` get `log: null`, which is what the database holds for them.
 *
 * @param {object} tournament
 * @param {Map<string, any>} logs  match id → log
 */
export function mergeTournamentLogs(tournament, logs) {
  const withLog = m => ({ ...m, log: logs.has(m.id) ? logs.get(m.id) : null })
  const mapMatches = list => (Array.isArray(list) ? list.map(withLog) : list)
  return {
    ...tournament,
    groups: Array.isArray(tournament.groups)
      ? tournament.groups.map(g => ({ ...g, matches: mapMatches(g.matches) }))
      : tournament.groups,
    knockout: tournament.knockout
      ? {
          ...tournament.knockout,
          rounds: Array.isArray(tournament.knockout.rounds)
            ? tournament.knockout.rounds.map(r => ({ ...r, matches: mapMatches(r.matches) }))
            : tournament.knockout.rounds,
        }
      : tournament.knockout,
    matches: mapMatches(tournament.matches),
  }
}

/**
 * In-memory cache of the point logs, per tournament object. A refetched
 * league is a new object with new tournament objects, so a refetch (after a
 * match is saved, or when the app comes back) fetches the logs again, while
 * every screen holding the same league shares one fetch.
 *
 * @param {(tournamentId: string) => Promise<Map<string, any>>} fetchTournamentLogs
 */
export function createLogCache(fetchTournamentLogs) {
  const resolved = new WeakMap()   // tournament object → Map(match id → log)
  const pending  = new WeakMap()   // tournament object → Promise<Map>
  const mergedT  = new WeakMap()   // tournament object → tournament with logs
  const mergedL  = new WeakMap()   // league object → Map(key → league with logs)
  const isMerged = new WeakSet()   // tournaments that already carry their logs

  const hasLogs = t => isMerged.has(t) || resolved.has(t)

  function loadTournament(t) {
    if (hasLogs(t)) return Promise.resolve()
    let p = pending.get(t)
    if (!p) {
      p = fetchTournamentLogs(t.id).then(
        map => { resolved.set(t, map); pending.delete(t) },
        err => { pending.delete(t); throw err },
      )
      pending.set(t, p)
    }
    return p
  }

  function mergedTournament(t) {
    if (isMerged.has(t)) return t
    let m = mergedT.get(t)
    if (!m) {
      m = mergeTournamentLogs(t, resolved.get(t))
      isMerged.add(m)
      mergedT.set(t, m)
    }
    return m
  }

  const keyOf = ids => (ids ? [...ids].sort().join(',') : '*')
  const selected = (league, ids) =>
    (league.tournaments || []).filter(t => !ids || ids.includes(t.id))

  function mergedLeague(league, ids) {
    const key = keyOf(ids)
    let byKey = mergedL.get(league)
    if (!byKey) { byKey = new Map(); mergedL.set(league, byKey) }
    if (!byKey.has(key)) {
      byKey.set(key, {
        ...league,
        tournaments: (league.tournaments || []).map(t =>
          !ids || ids.includes(t.id) ? mergedTournament(t) : t),
      })
    }
    return byKey.get(key)
  }

  return {
    /** League with logs on the chosen tournaments (all when ids is null), or null if not loaded yet. */
    peekLeague(league, ids = null) {
      if (!league) return null
      return selected(league, ids).every(hasLogs) ? mergedLeague(league, ids) : null
    },
    /** Fetches what is missing (one query per tournament) and resolves to the league with logs. */
    async loadLeague(league, ids = null) {
      await Promise.all(selected(league, ids).map(loadTournament))
      return mergedLeague(league, ids)
    },
    peekTournament(tournament) {
      if (!tournament) return null
      return hasLogs(tournament) ? mergedTournament(tournament) : null
    },
    async loadTournament(tournament) {
      await loadTournament(tournament)
      return mergedTournament(tournament)
    },
  }
}
