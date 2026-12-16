import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { getFreePlays } from '../services/freePlayService'
import { PageNav, PageTitle } from '../components/mixto/MixtoParts'
import { MarcadorTitle, MarcadorEmpty } from '../components/Marcador'
import { Skeleton } from '../components/ScreenSkeleton'
import { DESK } from '../lib/desktop'

/** "Sat 21 Nov" (with the year when it isn't this year). */
function formatDate(val) {
  if (!val) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(val))
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(val)
  if (Number.isNaN(d.getTime())) return ''
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  })
}

/**
 * Free play sessions in the Marcador style: the active ones on top, then
 * the finished ones, one row per session with its date and name in Bebas.
 * "New" starts the wizard.
 */
export default function FreePlayList() {
  const navigate = useNavigate()

  const [sessions, setSessions] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [failed,   setFailed]   = useState(false)
  const [attempt,  setAttempt]  = useState(0)

  useEffect(() => {
    getFreePlays()
      .then(list => { setSessions(list); setFailed(false) })
      .catch(err => { console.error(err); setFailed(true) })
      .finally(() => setLoading(false))
  }, [attempt])

  const retry = () => { setLoading(true); setAttempt(n => n + 1) }

  const handleNew = () => navigate('/free-play/new')

  const activeSessions   = sessions.filter(s => s.status !== 'finished')
  const finishedSessions = sessions.filter(s => s.status === 'finished')

  const count = activeSessions.length

  const section = (title, list, active) => list.length > 0 && (
    <section className="mb-6">
      <MarcadorTitle aside={active ? null : list.length}>{title}</MarcadorTitle>
      <div className="bg-surface rounded-[18px] px-4">
        {list.map((s, i) => (
          <SessionRow
            key={s.id}
            session={s}
            last={i === list.length - 1}
            onClick={() => navigate(`/free-play/${s.id}`)}
          />
        ))}
      </div>
    </section>
  )

  return (
    <div className="screen bg-bg text-text">
      <PageNav onBack={() => navigate('/')}>
        <button
          type="button"
          onClick={handleNew}
          aria-label="New session"
          className="h-11 px-5 rounded-full bg-accent text-on-accent text-[15px] font-semibold border-0 cursor-pointer active:opacity-80"
        >
          New
        </button>
      </PageNav>

      <main className="screen__body">
        <div className={`px-4 pb-10 ${DESK}`}>
          <div className="md:max-w-[640px]">
            <PageTitle
              eyebrow={!loading && count ? `${count} active ${count === 1 ? 'session' : 'sessions'}` : 'Quick matches with any players'}
              title="Free play"
            />

            {loading ? (
              <div className="bg-surface rounded-[18px] px-4 py-3 flex flex-col gap-4">
                {[0, 1, 2].map(i => (
                  <div key={i} className="flex flex-col gap-2">
                    <Skeleton className="h-3 w-1/3" />
                    <Skeleton className="h-6 w-2/3" />
                  </div>
                ))}
              </div>
            ) : failed ? (
              <MarcadorEmpty
                title="Couldn't load sessions"
                text="Check your connection and try again."
                action={(
                  <button
                    type="button"
                    onClick={retry}
                    className="h-12 px-6 rounded-[14px] bg-alt text-text text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
                  >
                    Try again
                  </button>
                )}
              />
            ) : sessions.length === 0 ? (
              <MarcadorEmpty
                title="No sessions yet"
                text="A session holds one day of games: players, teams, matches and a winner."
                action={(
                  <button
                    type="button"
                    onClick={handleNew}
                    className="h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90"
                  >
                    Start a session
                  </button>
                )}
              />
            ) : (
              <>
                {section('Active', activeSessions, true)}
                {section('Finished', finishedSessions, false)}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

// The section title already says Active / Finished, so a row doesn't repeat it.
function SessionRow({ session, onClick, last }) {
  const kicker = [formatDate(session.date || session.created_at), session.league_id ? 'League players' : null].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${last ? '' : 'border-b border-line'}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        {kicker && <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">{kicker}</span>}
        <span className="font-display text-[26px] leading-none text-text truncate">{session.name || 'Free play'}</span>
      </span>
      <ChevronRight size={20} className="text-dim shrink-0" />
    </button>
  )
}
