import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { signUp } from '../services/authService'
import { useAuth } from '../contexts/AuthContext'
import {
  AuthScreen, AuthError, AuthField, AuthPrimaryButton, AuthLink,
} from '../components/auth/AuthParts'

export default function Signup() {
  const navigate    = useNavigate()
  const { session } = useAuth()

  const [name, setName]         = useState('')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [done, setDone]         = useState(false)
  const [loading, setLoading]   = useState(false)

  useEffect(() => {
    if (session) navigate('/', { replace: true })
  }, [session, navigate])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await signUp({ email, password, fullName: name })
    setLoading(false)
    if (error) { setError(error.message); return }
    setDone(true)
  }

  if (done) {
    return (
      <AuthScreen title="Check your inbox" onBack={() => navigate('/')}>
        <div className="bg-surface rounded-[18px] px-4 py-3.5 flex flex-col gap-1">
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Link sent to</span>
          <span className="text-[16px] font-semibold text-text break-all">{email}</span>
          <span className="text-[14px] text-dim">Open it to activate your account.</span>
        </div>
        <div className="mt-6">
          <AuthPrimaryButton type="button" onClick={() => navigate('/login')}>Back to log in</AuthPrimaryButton>
        </div>
      </AuthScreen>
    )
  }

  return (
    <AuthScreen
      title="Create account"
      subtitle="Join leagues, track your stats and see your matches."
      onBack={() => navigate('/')}
      footer={<>Already have an account? <AuthLink onClick={() => navigate('/login')}>Log in</AuthLink></>}
    >
      <AuthError>{error}</AuthError>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label="Full name"
          type="text" required autoComplete="name"
          value={name} onChange={e => setName(e.target.value)}
          placeholder="Your name"
        />
        <AuthField
          label="Email"
          type="email" required autoComplete="email"
          value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <AuthField
          label="Password"
          type="password" required autoComplete="new-password" minLength={8}
          value={password} onChange={e => setPassword(e.target.value)}
          placeholder="Your password"
          hint="At least 8 characters."
        />
        <div className="mt-2">
          <AuthPrimaryButton type="submit" disabled={loading}>
            {loading ? 'Creating account…' : 'Create account'}
          </AuthPrimaryButton>
        </div>
      </form>
    </AuthScreen>
  )
}
