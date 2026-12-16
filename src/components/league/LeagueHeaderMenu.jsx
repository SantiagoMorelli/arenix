import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmModal } from '../ui-new'
import { MarcadorMenu } from '../Marcador'
import { buildViewLink } from '../../services/inviteService'
import { leaveLeague } from '../../services/leagueService'
import { useToast } from '../../contexts/ToastContext'

/**
 * ⋯ menu in the league header for logged-in non-admin members (who don't
 * have the Settings tab). Marcador menu: a small heading with what the
 * header doesn't already say (who can see the league, how many members),
 * then text-only items: copy the view link, and leave the league at the
 * bottom in red. Season and location are already in the header.
 */
export default function LeagueHeaderMenu({ league }) {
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
      <MarcadorMenu
        ariaLabel="League options"
        heading={heading}
        items={[
          { label: 'Copy view link', onClick: handleCopyView },
          '-',
          { label: leaving ? 'Leaving…' : 'Leave league', onClick: () => setConfirm(true), danger: true, disabled: leaving },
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
