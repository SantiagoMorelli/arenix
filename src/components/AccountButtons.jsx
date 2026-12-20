/**
 * AccountButtons — the signed-in user's avatar linking to /profile.
 * Used in the top bar of the home screen; the league and tournament
 * headers fold the same link into their ⋯ menu (AccountMenu).
 */
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { UserAvatar } from './home/HomeParts'

export default function AccountButtons() {
  const navigate = useNavigate()
  const { session, profile } = useAuth()

  if (!session) return null

  return (
    <div className="flex items-center gap-2">
      <button onClick={() => navigate('/profile')} className="bg-transparent border-0 p-0 cursor-pointer active:opacity-70" aria-label="Profile">
        <UserAvatar name={profile?.full_name} userId={profile?.id} photoUrl={profile?.avatar_url} size={44} />
      </button>
    </div>
  )
}
