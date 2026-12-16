/**
 * Explore — all public leagues with search, reached from home.
 * Signed-in users can join a league from its row.
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { getPublicLeagues, getMyLeagues } from '../services/leagueService'
import { joinLeague } from '../services/inviteService'
import PublicLeagueList from '../components/home/PublicLeagueList'
import JoinConfirmModal from '../components/home/JoinConfirmModal'
import { Skeleton } from '../components/ScreenSkeleton'
import { DESK } from '../lib/desktop'

export default function Explore() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const { showError } = useToast()
  const isLoggedIn = !!session

  const [leagues,     setLeagues]     = useState(null)
  const [myLeagues,   setMyLeagues]   = useState([])
  const [joinPending, setJoinPending] = useState(null)
  const [joining,     setJoining]     = useState(false)

  useEffect(() => {
    getPublicLeagues().then(setLeagues).catch(err => { console.error(err); setLeagues([]) })
  }, [])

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
        <div className="flex items-center h-11 lg:hidden">
          <button
            onClick={() => navigate('/')}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center cursor-pointer bg-transparent border-0 text-text md:rounded-full hover:bg-alt/60"
          >
            <ChevronLeft size={26} strokeWidth={2} />
          </button>
        </div>
        <div className="text-[14px] font-medium text-dim">
          {leagues ? `${leagues.length} public leagues` : 'Public leagues'}
        </div>
        <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text lg:text-[34px]">Explore leagues</h1>
      </div>
      <main className="screen__body">
        <div className={`px-4 pt-1 pb-8 ${DESK} lg:pb-10`}>
          {leagues === null ? (
            <>
              <Skeleton className="h-11 w-full mb-3 lg:max-w-[480px] lg:mb-4" rounded="rounded-[12px]" />
              <Skeleton className="h-[260px] w-full" rounded="rounded-[18px]" />
            </>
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
