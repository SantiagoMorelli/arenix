import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getFreePlays } from '../services/freePlayService'
import { Plus, PlayCircle, Users } from 'lucide-react'
import { PageNav, PageTitle, GroupLabel, GroupCard, Row, BigButton } from '../components/mixto/MixtoParts'
import { Skeleton } from '../components/ScreenSkeleton'
import { DESK } from '../lib/desktop'

// Laptop: the session list becomes a grid of cards instead of one grouped list.
const GRID = 'md:grid md:grid-cols-2 xl:grid-cols-3 md:gap-3 md:bg-transparent md:rounded-none md:overflow-visible md:divide-y-0'

function formatDate(val) {
  if (!val) return ''
  try { return new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
  catch { return val }
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function FreePlayList() {
  const navigate = useNavigate()

  const [sessions, setSessions] = useState([])
  const [loading,  setLoading]  = useState(true)

  useEffect(() => {
    getFreePlays()
      .then(setSessions)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const handleNew = () => navigate('/free-play/new')

  const activeSessions   = sessions.filter(s => s.status !== 'finished')
  const finishedSessions = sessions.filter(s => s.status === 'finished')

  const count = activeSessions.length

  return (
    <div className="screen bg-bg text-text">
      <PageNav onBack={() => navigate('/')}>
        <button
          type="button"
          onClick={handleNew}
          aria-label="New session"
          className="h-9 px-3.5 rounded-full bg-free/15 text-free text-[14px] font-semibold border-0 cursor-pointer flex items-center gap-1.5"
        >
          <Plus size={16} /> New
        </button>
      </PageNav>

      <main className="screen__body">
        <div className={`px-4 pb-10 ${DESK}`}>
          <PageTitle
            eyebrow={loading ? 'Quick matches with any players' : count ? `${count} active ${count === 1 ? 'session' : 'sessions'}` : 'Quick matches with any players'}
            title="Free play"
          />

          {loading ? (
            <div className="bg-surface rounded-[18px] p-4 flex flex-col gap-4 md:max-w-[560px]">
              {[0, 1, 2].map(i => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="w-10 h-10" rounded="rounded-[12px]" />
                  <div className="flex-1 flex flex-col gap-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3.5 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="bg-surface rounded-[18px] px-5 py-8 text-center md:max-w-[560px] md:mx-auto md:mt-6">
              <span className="w-14 h-14 rounded-full bg-free/15 text-free flex items-center justify-center mx-auto mb-4">
                <PlayCircle size={28} />
              </span>
              <div className="text-[18px] font-bold text-text">No sessions yet</div>
              <div className="text-[15px] text-dim mt-1 mb-6">Start one, add players and play.</div>
              <BigButton tone="free" onClick={handleNew}>Start a session</BigButton>
            </div>
          ) : (
            <>
              {activeSessions.length > 0 && (
                <>
                  <GroupLabel>Active</GroupLabel>
                  <GroupCard className={`mb-6 ${GRID}`}>
                    {activeSessions.map(s => (
                      <SessionRow key={s.id} session={s} onClick={() => navigate(`/free-play/${s.id}`)} />
                    ))}
                  </GroupCard>
                </>
              )}
              {finishedSessions.length > 0 && (
                <>
                  <GroupLabel>Finished</GroupLabel>
                  <GroupCard className={GRID}>
                    {finishedSessions.map(s => (
                      <SessionRow key={s.id} session={s} onClick={() => navigate(`/free-play/${s.id}`)} />
                    ))}
                  </GroupCard>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}

function SessionRow({ session, onClick }) {
  const isFinished = session.status === 'finished'
  return (
    // The wrapper only matters from md up, where each session is its own card.
    <div className="md:bg-surface md:rounded-[18px] md:overflow-hidden md:transition-colors md:hover:bg-alt/60">
      <Row
        icon={session.league_id ? <Users size={20} /> : <PlayCircle size={20} />}
        tone={isFinished ? 'dim' : 'free'}
        label={session.name || 'Free play'}
        sublabel={[formatDate(session.created_at), session.league_id ? 'League players' : null].filter(Boolean).join(' · ')}
        onClick={onClick}
      />
    </div>
  )
}
