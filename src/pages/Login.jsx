import { usePageMeta } from '../hooks/usePageMeta'
import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { signInWithPassword, signInWithGoogle } from '../services/authService'
import { useAuth } from '../contexts/AuthContext'
import { safeNextPath } from '../lib/pendingInvite'
import {
  AuthScreen, AuthError, AuthField, AuthPrimaryButton, AuthLink, OrDivider, GoogleButton,
} from '../components/auth/AuthParts'

// Supabase's two common sign-in errors, in plain words.
const FRIENDLY_ERRORS = {
  'Invalid login credentials': 'Wrong email or password.',
  'Email not confirmed': 'Confirm your email first: open the link we sent you.',
}

const PAGE_META = { title: 'Log in', description: 'Log in to Sandnet to run your beach volleyball league, score matches and follow your stats.', path: '/login' }

export default function Login() {
  usePageMeta(PAGE_META)
  const navigate       = useNavigate()
  const [params]       = useSearchParams()
  const { session }    = useAuth()

  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  const nextPath = safeNextPath(params.get('next'))
  const nextQuery = nextPath === '/' ? '' : `next=${encodeURIComponent(nextPath)}`
  const forgotQuery = (mail) => {
    const q = new URLSearchParams()
    if (mail) q.set('email', mail)
    if (nextPath !== '/') q.set('next', nextPath)
    const str = q.toString()
    return str ? `?${str}` : ''
  }

  // Already logged in → redirect immediately
  useEffect(() => {
    if (session) navigate(nextPath, { replace: true })
  }, [session, nextPath, navigate])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await signInWithPassword({ email, password })
    setLoading(false)
    if (error) { setError(FRIENDLY_ERRORS[error.message] || error.message); return }
    navigate(nextPath, { replace: true })
  }

  async function handleGoogle() {
    setError('')
    const { error } = await signInWithGoogle({
      redirectTo: window.location.origin + nextPath,
    })
    if (error) setError(error.message)
  }

  return (
    <AuthScreen
      title="Log in"
      onBack={() => navigate('/')}
      footer={<>No account? <AuthLink onClick={() => navigate(`/signup${nextQuery ? `?${nextQuery}` : ''}`)}>Sign up</AuthLink></>}
    >
      <AuthError>{error}</AuthError>

      <GoogleButton onClick={handleGoogle} />
      <OrDivider />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label="Email"
          type="email" required autoComplete="email"
          value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <AuthField
          label="Password"
          type="password" required autoComplete="current-password"
          value={password} onChange={e => setPassword(e.target.value)}
        />
        <div className="-mt-1 text-right">
          <AuthLink onClick={() => navigate(`/forgot-password${forgotQuery(email)}`)}>
            Forgot password?
          </AuthLink>
        </div>
        <div className="mt-1">
          <AuthPrimaryButton type="submit" disabled={loading}>
            {loading ? 'Logging in…' : 'Log in'}
          </AuthPrimaryButton>
        </div>
      </form>
    </AuthScreen>
  )
}
