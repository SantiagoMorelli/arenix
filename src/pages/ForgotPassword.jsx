import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { safeNextPath } from '../lib/pendingInvite'
import { sendPasswordReset } from '../services/authService'
import { resetRedirectUrl, friendlyResetError } from '../lib/passwordReset'
import {
  AuthScreen, AuthError, AuthField, AuthPrimaryButton, AuthLink,
} from '../components/auth/AuthParts'

/**
 * Forgot password: asks for the email and sends Supabase's reset link, which
 * comes back to /reset-password on this same address. The success message
 * reads the same whether or not the email has an account.
 */
export default function ForgotPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const nextPath = safeNextPath(params.get('next'))
  const loginPath = nextPath === '/' ? '/login' : `/login?next=${encodeURIComponent(nextPath)}`

  const [email, setEmail]     = useState(params.get('email') || '')
  const [error, setError]     = useState('')
  const [sentTo, setSentTo]   = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const address = email.trim()
    const { error } = await sendPasswordReset({
      email: address,
      redirectTo: resetRedirectUrl(window.location.origin, nextPath),
    })
    setLoading(false)
    if (error) { setError(friendlyResetError(error.message)); return }
    setSentTo(address)
  }

  const backToLogin = <AuthLink onClick={() => navigate(loginPath)}>Back to log in</AuthLink>

  if (sentTo) {
    return (
      <AuthScreen
        title="Check your email"
        subtitle={`If ${sentTo} has an account, we sent it a link to set a new password.`}
        onBack={() => navigate(loginPath)}
        footer={backToLogin}
      >
        <p className="m-0 text-[15px] text-dim leading-relaxed">
          Open the link on this phone. It works once and expires in an hour. Nothing there? Check spam, or{' '}
          <AuthLink onClick={() => setSentTo('')}>send it again</AuthLink>.
        </p>
      </AuthScreen>
    )
  }

  return (
    <AuthScreen
      title="Forgot password"
      subtitle="We'll email you a link to set a new one."
      onBack={() => navigate(loginPath)}
      footer={backToLogin}
    >
      <AuthError>{error}</AuthError>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label="Email"
          type="email" required autoComplete="email"
          value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <div className="mt-2">
          <AuthPrimaryButton type="submit" disabled={loading}>
            {loading ? 'Sending…' : 'Send reset link'}
          </AuthPrimaryButton>
        </div>
      </form>
    </AuthScreen>
  )
}
