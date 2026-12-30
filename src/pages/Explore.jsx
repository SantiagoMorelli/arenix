/**
 * Explore — all public leagues with search, reached from home (Marcador
 * style: kicker + Bebas title, one list of leagues with names in Bebas).
 * Signed-in users can join a league from its row. Visitors get the brand and
 * Log in / Sign up in the top bar, as on Home (they often arrive from the
 * landing page and never see Home).
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getPublicLeagues, getMyLeagues } from '../services/leagueService'
import { joinLeague } from '../services/inviteService'
import PublicLeagueList from '../components/home/PublicLeagueList'
import { BrandLockup } from '../components/home/HomeParts'
import JoinConfirmModal from '../components/home/JoinConfirmModal'
import { Skeleton } from '../components/ScreenSkeleton'
import { MarcadorEmpty } from '../components/Marcador'
import { DESK } from '../lib/desktop'
import { usePageMeta } from '../hooks/usePageMeta'

const EXPLORE_META = {
  title: 'Beach volleyball leagues',
  description: 'Public beach volleyball leagues on Sandnet: live tournaments, results, standings and league rankings. No account needed to follow along.',
  path: '/explore',
}

export default function Explore() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const { showError, showSuccess } = useToast()
  const isLoggedIn = !!session
  usePageMeta(EXPLORE_META)

  const [leagues,     setLeagues]     = useState(null)
  const [loadFailed,  setLoadFailed]  = useState(false)
  const [reloadKey,   setReloadKey]   = useState(0)
  const [myLeagues,   setMyLeagues]   = useState([])
  const [joinPending, setJoinPending] = useState(null)
  const [joining,     setJoining]     = useState(false)

  useEffect(() => {
    getPublicLeagues()
      .then(setLeagues)
      .catch(err => { console.error(err); setLoadFailed(true); setLeagues([]) })
  }, [reloadKey])

  function retry() {
    setLoadFailed(false)
    setLeagues(null)
    setReloadKey(k => k + 1)
  }

  useEffect(() => {
    if (!isLoggedIn) return
    getMyLeagues().then(setMyLeagues).catch(console.error)
  }, [isLoggedIn])

  const joinedIds = useMemo(() => new Set(myLeagues.map(l => l.id)), [myLeagues])

  async function handleJoinConfirm() {
    if (!joinPending) return
    setJoining(true)
    try {
      await joinLeague(joinPending.id)
      setMyLeagues(prev => [...prev, { id: joinPending.id }])
      showSuccess(`You joined ${joinPending.name}`)
      setJoinPending(null)
    } catch (err) {
      console.error('Join league failed:', err)
      showError(err, 'Failed to join league. Please try again.')
    } finally {
      setJoining(false)
    }
  }

  return (
    <div className="screen bg-bg text-text">
      {joinPending && (
        <JoinConfirmModal
          league={joinPending}
          onClose={() => setJoinPending(null)}
          onConfirm={handleJoinConfirm}
          joining={joining}
        />
      )}
      <div className={`screen__top px-4 pt-1 pb-3 ${DESK} lg:pt-3 lg:pb-4`}>
        {isLoggedIn ? (
          <div className="flex items-center h-11 lg:hidden">
            <button
              onClick={() => navigate('/')}
              aria-label="Back"
              className="w-11 h-11 -ml-2.5 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text md:rounded-full hover:bg-alt/60"
            >
              <ChevronLeft size={26} strokeWidth={2} />
            </button>
          </div>
        ) : (
          // Visitors (often straight from the landing page) see the brand and
          // how to get in, as on Home. Laptops have them in the side navigation.
          <div className="flex items-center justify-between h-12 mb-2 lg:hidden">
            <button
              onClick={() => navigate('/')}
              aria-label="Sandnet home"
              className="bg-transparent border-0 p-0 cursor-pointer active:opacity-70"
            >
              <BrandLockup />
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigate('/login')}
                className="px-3 h-11 text-[15px] font-semibold text-text bg-transparent border-0 cursor-pointer active:opacity-70"
              >
                Log in
              </button>
              <button
                onClick={() => navigate('/signup')}
                className="px-5 h-11 rounded-full text-[15px] font-semibold text-on-accent bg-accent border-0 cursor-pointer active:opacity-80"
              >
                Sign up
              </button>
            </div>
          </div>
        )}
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">
          {leagues?.length ? `${leagues.length} public ${leagues.length === 1 ? 'league' : 'leagues'}` : 'Public leagues'}
        </div>
        <h1 className="m-0 mt-1 font-display font-normal text-[40px] leading-none text-text lg:text-[52px]">Explore leagues</h1>
      </div>
      <main className="screen__body">
        <div className={`px-4 pt-1 pb-8 ${DESK} lg:pb-10`}>
          {leagues === null ? (
            <>
              <Skeleton className="h-12 w-full mb-3 lg:max-w-[480px] lg:mb-4" rounded="rounded-[14px]" />
              <Skeleton className="h-[260px] w-full" rounded="rounded-[18px]" />
            </>
          ) : loadFailed ? (
            <MarcadorEmpty
              title="Couldn't load leagues"
              text="Check your connection and try again."
              action={
                <button
                  type="button"
                  onClick={retry}
                  className="px-6 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-80 hover:opacity-90"
                >
                  Retry
                </button>
              }
            />
          ) : (
            <PublicLeagueList
              leagues={leagues}
              joinedIds={joinedIds}
              canJoin={isLoggedIn}
              onJoin={setJoinPending}
              onOpen={l => navigate(`/league/${l.id}`)}
            />
          )}
        </div>
      </main>
    </div>
  )
}
