/**
 * TeamNumbersContext — whether this phone shows each team's draw number
 * ("Team 4") under the players' names on the tournament screens.
 *
 * Teams show by their players' names only (see lib/teamDisplay). On the day
 * of a tournament people also find their team by its number, so anyone can
 * turn the number on from the tournament's ⋯ menu. It's saved on the phone
 * (localStorage), off by default, and changes nothing for anyone else.
 *
 * Usage:
 *   <TeamNumbersProvider>…</TeamNumbersProvider>
 *   const { show, toggle } = useTeamNumbers()
 *
 * Outside a provider show is false, so other screens never show numbers.
 */
import { createContext, useCallback, useContext, useMemo } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'

const STORAGE_KEY = 'arenix.showTeamNumbers'

const TeamNumbersContext = createContext({ show: false, toggle: () => {} })

export function TeamNumbersProvider({ children }) {
  const [stored, setStored] = useLocalStorage(STORAGE_KEY, false)
  const show = stored === true
  const toggle = useCallback(() => setStored(v => v !== true), [setStored])
  const value = useMemo(() => ({ show, toggle }), [show, toggle])
  return <TeamNumbersContext.Provider value={value}>{children}</TeamNumbersContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useTeamNumbers() {
  return useContext(TeamNumbersContext)
}
