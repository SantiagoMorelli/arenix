import Landing from './Landing'
import { useStartupRedirect } from '../hooks/useStartupRedirect'
import SplashScreen from '../components/SplashScreen'

export default function Home() {
  const { deciding } = useStartupRedirect()

  if (deciding) {
    return <SplashScreen message="Getting your league ready…" />
  }

  return <Landing />
}
