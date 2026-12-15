import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { signInWithPassword, signInWithGoogle } from '../services/authService'
import { Mail, Lock } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import {
  AuthScreen, AuthError, AuthField, AuthPrimaryButton, AuthLink, OrDivider, GoogleButton,
} from '../components/auth/AuthParts'

export default function Login() {
  const navigate       = useNavigate()
  const [params]       = useSearchParams()
  const { session }    = useAuth()

  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  const nextPath = params.get('next') || '/'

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
    if (error) { setError(error.message); return }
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
      subtitle="Follow your leagues and score your matches."
      onBack={() => navigate('/')}
      footer={<>No account? <AuthLink onClick={() => navigate('/signup')}>Sign up</AuthLink></>}
    >
      <AuthError>{error}</AuthError>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label="Email" icon={<Mail size={20} />}
          type="email" required autoComplete="email"
          value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <AuthField
          label="Password" icon={<Lock size={20} />}
          type="password" required autoComplete="current-password"
          value={password} onChange={e => setPassword(e.target.value)}
          placeholder="Your password"
        />
        <div className="mt-2">
          <AuthPrimaryButton type="submit" disabled={loading}>
            {loading ? 'Logging in…' : 'Log in'}
          </AuthPrimaryButton>
        </div>
      </form>

      <OrDivider />
      <GoogleButton onClick={handleGoogle} />
    </AuthScreen>
  )
}
