import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmModal } from '../ui-new'
import AccountMenu from '../AccountMenu'
import { buildViewLink } from '../../services/inviteService'
import { leaveLeague } from '../../services/leagueService'
import { useToast } from '../../contexts/ToastContext'

/**
 * ⋯ menu in the league header for every signed-in user, the header's only
 * action: a small heading with what the header doesn't already say (who can
 * see the league, how many members), then Notifications, League settings
 * (admins), Copy view link, My profile, and Leave league in red at the
 * bottom for members. Season and location are already in the header.
 */
export default function LeagueHeaderMenu({ league, isAdmin = false, roleLoading = false, onOpenSettings }) {
  const navigate                   = useNavigate()
  const { showError, showSuccess } = useToast()
  const [confirm, setConfirm] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const viewLink   = buildViewLink(league?.inviteCode || '')
  const isPrivate  = league?.visibility === 'private'
  const members    = (league?.members || []).length
  const heading    = `${isPrivate ? 'Private' : 'Public'} league · ${members} ${members === 1 ? 'member' : 'members'}`

  async function handleCopyView() {
    try {
      await navigator.clipboard.writeText(viewLink)
      showSuccess('View link copied', isPrivate ? 'People need to log in to see it.' : 'Anyone can open it, no account needed.')
    } catch (err) {
      showError(err, 'Could not copy the link.')
    }
  }

  async function handleLeave() {
    setConfirm(false)
    setLeaving(true)
    try {
      await leaveLeague(league.id)
      navigate('/')
    } catch (err) {
      showError(err, 'Failed to leave league.')
      setLeaving(false)
    }
  }

  return (
    <>
      <AccountMenu
        ariaLabel="League menu"
        heading={heading}
        items={[
          { label: 'League settings', onClick: onOpenSettings, hidden: !(isAdmin && onOpenSettings) },
          { label: 'Copy view link', onClick: handleCopyView },
        ]}
        dangerItems={[
          { label: leaving ? 'Leaving…' : 'Leave league', onClick: () => setConfirm(true), danger: true, disabled: leaving, hidden: isAdmin || roleLoading },
        ]}
      />

      <ConfirmModal
        open={confirm}
        title={`Leave ${league?.name}?`}
        message="You'll be unlinked from your player profile. Your match history stays."
        confirmLabel="Leave"
        confirmVariant="error"
        onConfirm={handleLeave}
        onCancel={() => setConfirm(false)}
      />
    </>
  )
}
