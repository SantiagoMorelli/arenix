import Landing from './Landing'
import { useStartupRedirect } from '../hooks/useStartupRedirect'
import { useAuth } from '../contexts/AuthContext'
import SplashScreen from '../components/SplashScreen'

export default function Home() {
  const { deciding } = useStartupRedirect()
  const { session } = useAuth()

  if (deciding) {
    // Guests are taken to a public tournament or league, not "their" league.
    return <SplashScreen message={session ? 'Opening your league…' : 'Loading…'} />
  }

  return <Landing />
}
