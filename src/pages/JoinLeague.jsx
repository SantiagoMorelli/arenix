import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getLeagueByInviteCode, joinLeague } from '../services/inviteService'
import { createNotification } from '../services/notificationService'
import { useAuth } from '../contexts/AuthContext'
import SplashScreen from '../components/SplashScreen'
import { PageNav, BigButton } from '../components/mixto/MixtoParts'
import { DESK_NARROW } from '../lib/desktop'

// Lines PageNav's back button up with the reading column on large screens
const NAV_COLUMN = 'md:mx-auto md:w-full md:max-w-[680px] lg:max-w-[712px] lg:pt-2'

/**
 * Message screen for the not-found, done and error states (Marcador style):
 * a kicker in the state's colour, the message as a Bebas title, one dim line
 * and the button.
 */
function StateScreen({ kicker, tone, title, body, action, onBack }) {
  const color = { accent: 'text-accent', error: 'text-error', success: 'text-success' }[tone] || 'text-dim'
  return (
    <div className="screen bg-bg text-text">
      <div className={NAV_COLUMN}>
        <PageNav onBack={onBack} />
      </div>
      <main className="screen__body">
        <div className={`px-4 pt-1 pb-10 ${DESK_NARROW}`}>
          {kicker && <div className={`text-[12px] font-semibold tracking-[0.08em] uppercase mb-1 ${color}`}>{kicker}</div>}
          <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text break-words">{title}</h1>
          {body && <p className="m-0 mt-2 text-[15px] text-dim leading-relaxed">{body}</p>}
          <div className="mt-8 flex flex-col gap-2">{action}</div>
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
  const [status, setStatus]   = useState(() => (code ? 'loading' : 'not_found')) // loading | found | not_found | load_error | joining | done | error
  const [message, setMessage] = useState('')
  // Bumped by "Try again" when the invite couldn't be read (no signal).
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!code) return

    getLeagueByInviteCode(code)
      .then(data => {
        if (data) { setLeague(data); setStatus('found') }
        else        setStatus('not_found')
      })
      .catch(err => {
        console.error('Invite lookup failed:', err)
        setStatus('load_error')
      })
  }, [code, attempt])

  async function handleJoin() {
    setStatus('joining')
    try {
      const { alreadyMember } = await joinLeague(league.id)
      if (alreadyMember) {
        setMessage("You're already a member")
      } else {
        setMessage("You're in")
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
        kicker="Invite link"
        tone="error"
        title="This link doesn't work"
        body="It may have expired. Ask the league admin for a new link."
        action={<BigButton onClick={() => navigate('/')}>Go home</BigButton>}
      />
    )
  }

  if (status === 'load_error') {
    return (
      <StateScreen
        onBack={() => navigate('/')}
        kicker="Invite link"
        tone="error"
        title="Couldn't open the invite"
        body="Check your connection and try again."
        action={
          <>
            <BigButton onClick={() => { setStatus('loading'); setAttempt(a => a + 1) }}>Try again</BigButton>
            <BigButton variant="soft" onClick={() => navigate('/')}>Go home</BigButton>
          </>
        }
      />
    )
  }

  if (status === 'done') {
    return (
      <StateScreen
        onBack={() => navigate('/')}
        kicker={message}
        tone="success"
        title={league?.name}
        action={<BigButton onClick={() => navigate(`/league/${league.id}`)}>Go to league</BigButton>}
      />
    )
  }

  if (status === 'error') {
    return (
      <StateScreen
        onBack={() => navigate('/')}
        kicker="Couldn't join"
        tone="error"
        title="Something went wrong"
        body={message}
        action={
          <>
            <BigButton onClick={handleJoin}>Try again</BigButton>
            <BigButton variant="soft" onClick={() => navigate('/')}>Go home</BigButton>
          </>
        }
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
          <div className="pt-1 pb-8">
            <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1">You&apos;re invited to join</div>
            <h1 className="m-0 font-display font-normal text-[44px] leading-none text-text break-words">{league?.name}</h1>
            <p className="m-0 mt-2 text-[15px] text-dim">
              {league?.season ? `Season ${league.season} · ` : ''}You&apos;ll join as a player.
            </p>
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
