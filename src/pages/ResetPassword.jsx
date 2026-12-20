import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { updatePassword } from '../services/authService'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { safeNextPath } from '../lib/pendingInvite'
import { recoveryLinkProblem, newPasswordProblem, friendlyResetError, MIN_PASSWORD_LENGTH } from '../lib/passwordReset'
import {
  AuthScreen, AuthError, AuthField, AuthPrimaryButton, AuthLink,
} from '../components/auth/AuthParts'

// How long to wait for Supabase to read the link before saying it failed.
const LINK_WAIT_MS = 4000

/**
 * Landing page of the reset email. Supabase signs the person in from the link
 * (recovery session); here they pick the new password. A used or expired link
 * gets a way to ask for a new one.
 */
export default function ResetPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // Where they were headed (an invite), carried in the email's link.
  const nextPath = safeNextPath(params.get('next'))
  const { session, loading: authLoading } = useAuth()
  const { showSuccess } = useToast()

  const [linkProblem] = useState(() => recoveryLinkProblem(window.location.hash))
  const [waitedOut, setWaitedOut] = useState(false)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat]     = useState('')
  const [error, setError]       = useState('')
  const [saving, setSaving]     = useState(false)

  useEffect(() => {
    if (session || linkProblem) return
    const t = setTimeout(() => setWaitedOut(true), LINK_WAIT_MS)
    return () => clearTimeout(t)
  }, [session, linkProblem])

  async function handleSubmit(e) {
    e.preventDefault()
    const problem = newPasswordProblem(password, repeat)
    if (problem) { setError(problem); return }
    setError('')
    setSaving(true)
    const { error } = await updatePassword(password)
    setSaving(false)
    if (error) { setError(friendlyResetError(error.message)); return }
    showSuccess?.('Password updated')
    navigate(nextPath, { replace: true })
  }

  const askAgain = () => navigate('/forgot-password', { replace: true })

  if (!session && (linkProblem || waitedOut)) {
    return (
      <AuthScreen
        title="Link expired"
        subtitle="This reset link was already used or is too old."
        onBack={() => navigate('/login')}
        footer={<AuthLink onClick={() => navigate('/login')}>Back to log in</AuthLink>}
      >
        <AuthPrimaryButton type="button" onClick={askAgain}>Send a new link</AuthPrimaryButton>
      </AuthScreen>
    )
  }

  if (!session || authLoading) {
    return (
      <AuthScreen title="New password" subtitle="Opening your link…" onBack={() => navigate('/login')}>
        <div role="status" aria-label="Opening your link" />
      </AuthScreen>
    )
  }

  return (
    <AuthScreen
      title="New password"
      subtitle={`For ${session.user?.email || 'your account'}.`}
      onBack={() => navigate('/')}
    >
      <AuthError>{error}</AuthError>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label="New password"
          type="password" required autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH}
          value={password} onChange={e => setPassword(e.target.value)}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        />
        <AuthField
          label="Repeat it"
          type="password" required autoComplete="new-password"
          value={repeat} onChange={e => setRepeat(e.target.value)}
        />
        <div className="mt-2">
          <AuthPrimaryButton type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save password'}
          </AuthPrimaryButton>
        </div>
      </form>
    </AuthScreen>
  )
}
