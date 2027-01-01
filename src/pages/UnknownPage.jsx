/**
 * UnknownPage — any path the app doesn't know. First it reloads once, since
 * an old saved copy of the app may not know a newer page yet (see
 * src/lib/unknownPageReload.js); after that it shows "Page not found".
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { shouldReloadFor } from '../lib/unknownPageReload'
import SplashScreen from '../components/SplashScreen'
import { BigButton } from '../components/mixto/MixtoParts'

export default function UnknownPage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [reloading] = useState(() => {
    try { return shouldReloadFor(pathname, window.sessionStorage) } catch { return false }
  })

  useEffect(() => {
    if (reloading) window.location.reload()
  }, [reloading])

  if (reloading) return <SplashScreen />

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col justify-center px-6">
      <div className="w-full max-w-[420px] mx-auto">
        <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">Page not found</h1>
        <p className="m-0 mt-2 text-[15px] text-dim leading-relaxed">This link doesn't lead anywhere on Sandnet.</p>
        <BigButton className="mt-8" onClick={() => navigate('/', { replace: true })}>Go home</BigButton>
      </div>
    </div>
  )
}
