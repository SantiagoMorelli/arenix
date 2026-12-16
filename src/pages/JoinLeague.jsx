import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getLeagueByInviteCode, joinLeague } from '../services/inviteService'
import { createNotification } from '../services/notificationService'
import { useAuth } from '../contexts/AuthContext'
import { Link2Off, PartyPopper, AlertTriangle } from 'lucide-react'
import SplashScreen from '../components/SplashScreen'
import { LeagueBadge } from '../components/home/HomeParts'
import { PageNav, BigButton } from '../components/mixto/MixtoParts'
import { DESK_NARROW } from '../lib/desktop'

// Lines PageNav's back button up with the reading column on large screens
const NAV_COLUMN = 'md:mx-auto md:w-full md:max-w-[680px] lg:max-w-[712px] lg:pt-2'

/** Centered message screen used for the not-found, done and error states. */
function StateScreen({ icon, tone, title, body, action, onBack }) {
  const tones = { accent: 'bg-accent/15 text-accent', error: 'bg-error/15 text-error', success: 'bg-success/15 text-success' }
  return (
    <div className="screen bg-bg text-text">
      <div className={NAV_COLUMN}>
        <PageNav onBack={onBack} />
      </div>
      <main className="screen__body">
        <div className="px-6 pt-10 pb-10 max-w-[420px] mx-auto text-center lg:pt-16">
          <span className={`w-16 h-16 rounded-full mx-auto mb-5 flex items-center justify-center ${tones[tone]}`}>{icon}</span>
          <h1 className="m-0 text-[26px] font-bold tracking-tight text-text">{title}</h1>
          {body && <p className="m-0 mt-2 text-[15px] text-dim leading-relaxed">{body}</p>}
          <div className="mt-8">{action}</div>
        </div>
      </main>
    </div>
  )
}

export default function JoinLeague() {
  const navigate     = useNavigate()
  const { code }     = useParams()
  const { session }  = useAuth()

  const [league, setLeague]   = useState(null)
  const [status, setStatus]   = useState(() => (code ? 'loading' : 'not_found')) // loading | found | not_found | joining | done | error
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!code) return

    getLeagueByInviteCode(code).then(data => {
      if (data) { setLeague(data); setStatus('found') }
      else        setStatus('not_found')
    })
  }, [code])

  async function handleJoin() {
    setStatus('joining')
    try {
      const { alreadyMember } = await joinLeague(league.id)
      if (alreadyMember) {
        setMessage("You're already a member of this league!")
      } else {
        setMessage('You joined successfully!')
        const userId = session?.user?.id
        if (userId) {
          await createNotification(
            userId,
            'league_welcome',
            'Welcome to the league! 🏐',
            `You joined ${league.name} · Season ${league.season}`,
            { leagueId: league.id },
          )
        }
      }
      setStatus('done')
    } catch (err) {
      setMessage(err.message || 'Failed to join. Please try again.')
      setStatus('error')
    }
  }

  if (status === 'loading') {
    return <SplashScreen message="Opening your invite…" />
  }

  if (status === 'not_found') {
    return (
      <StateScreen
        onBack={() => navigate('/')}
        icon={<Link2Off size={28} />}
        tone="error"
        title="Invalid invite link"
        body="This invite code doesn't exist or has expired. Ask the league admin for a new link."
        action={<BigButton onClick={() => navigate('/')}>Go home</BigButton>}
      />
    )
  }

  if (status === 'done') {
    return (
      <StateScreen
        onBack={() => navigate('/')}
        icon={<PartyPopper size={28} />}
        tone="success"
        title={message}
        body={league?.name}
        action={<BigButton onClick={() => navigate(`/league/${league.id}`)}>Go to league</BigButton>}
      />
    )
  }

  if (status === 'error') {
    return (
      <StateScreen
        onBack={() => navigate('/')}
        icon={<AlertTriangle size={28} />}
        tone="error"
        title="Something went wrong"
        body={message}
        action={<BigButton variant="soft" onClick={() => navigate('/')}>Go home</BigButton>}
      />
    )
  }

  // status === 'found' or 'joining'
  return (
    <div className="screen bg-bg text-text">
      <div className={NAV_COLUMN}>
        <PageNav onBack={() => navigate('/')} />
      </div>
      <main className="screen__body">
        <div className={`px-4 pb-10 ${DESK_NARROW}`}>
          <div className="pt-1 pb-6">
            <div className="text-[14px] text-dim mb-0.5">You're invited to join</div>
            <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text">{league?.name}</h1>
          </div>

          <div className="bg-surface rounded-[18px] p-4 flex items-center gap-3 mb-6">
            <LeagueBadge league={league} size={48} />
            <div className="min-w-0">
              <div className="text-[16px] font-semibold text-text truncate">{league?.name}</div>
              <div className="text-[14px] text-dim">Season {league?.season} · You'll join as a player</div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <BigButton onClick={handleJoin} disabled={status === 'joining'}>
              {status === 'joining' ? 'Joining…' : 'Join league'}
            </BigButton>
            <BigButton variant="soft" onClick={() => navigate('/')}>Not now</BigButton>
          </div>
        </div>
      </main>
    </div>
  )
}
