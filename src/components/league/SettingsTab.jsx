import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../../contexts/ToastContext'
import { updateLeague, updateLeagueScoringConfig, deleteLeague, leaveLeague } from '../../services/leagueService'
import {
  buildInviteLink,
  buildViewLink,
  regenerateInviteCode,
  addMemberRole,
  removeMemberRole,
  grantMemberPermission,
  revokeMemberPermission,
} from '../../services/inviteService'
import { AppSheet, ConfirmModal } from '../ui-new'
import { MarcadorTitle, MarcadorSubHeader, MarcadorEmpty } from '../Marcador'
import { GroupCard, Row, GroupLabel, Switch } from '../mixto/MixtoParts'
import ScoringLevelSelect from '../ScoringLevelSelect'
import DriveSettingsCard from './DriveSettingsCard'
import LeagueLogoSetting from './LeagueLogoSetting'
import LeagueBannerSetting from './LeagueBannerSetting'
import PlayerRequestsCard from './PlayerRequestsCard'

// Same words as ScoringLevelSelect, so the row and the sheet agree.
const SCORING_NAMES = { 1: 'Basic', 2: 'Players', 3: 'Detailed' }
const SCORING_NOTES = {
  1: 'Team points only',
  2: 'Points and who scored them',
  3: 'Who scored, how, errors and serves',
}

const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '')

/** "Admin · Can score · Camera" — a member's roles in words. */
function rolesText(m) {
  const isAdmin = m.roles.includes('admin')
  const parts = [isAdmin ? 'Admin' : cap(m.role) || 'Member']
  if (m.permissions?.has('score_match')) parts.push('Can score')
  if (m.permissions?.has('film_clips')) parts.push('Camera')
  return parts.join(' · ')
}

/** Small accent word at the end of a row ("Copy", "Edit"). */
function RowAction({ children }) {
  return <span className="shrink-0 text-[15px] font-semibold text-accent">{children}</span>
}

/** Kicker label above a field inside a sheet. */
function FieldLabel({ children }) {
  return <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1.5">{children}</span>
}

// ─── SettingsTab ──────────────────────────────────────────────────────────────
/**
 * League settings for admins, in the Marcador style: one card per topic with
 * words-only rows, most used first. Members and their roles (who can score,
 * camera) on top, since that's what changes on tournament day; then how
 * people get in (links), what the league is (name, place, who can see it),
 * tournament defaults, and leaving or deleting at the very bottom. Editing
 * opens a sheet; every action keeps its old handler, and a failed save says so.
 * The league opens it from the gear in its header: `onBack` adds the "League"
 * back link and `onOpenPlayers` the Players row (the player list lives here).
 */
export default function SettingsTab({ league, isAdmin, isSuperAdmin, refetch, currentUserId, onBack, onOpenPlayers }) {
  const navigate                   = useNavigate()
  const { showError, showSuccess } = useToast()
  const [copying,     setCopying]  = useState(false)
  const [copyingView, setCopyingView] = useState(false)
  const [regen,       setRegen]    = useState(false)
  const [deleting,    setDeleting] = useState(false)
  const [leaving,     setLeaving]  = useState(false)
  const [saving,      setSaving]   = useState(null) // userId being saved
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', confirmLabel: 'Confirm', confirmVariant: 'error', onConfirm: null })
  const isOwner    = league?.ownerId === currentUserId
  const canManage  = isAdmin || isSuperAdmin
  const inviteLink = buildInviteLink(league?.inviteCode || '')
  const viewLink   = buildViewLink(league?.inviteCode || '')
  const isPublic   = (league?.visibility || 'public') !== 'private'

  const [editName,       setEditName]       = useState(league?.name       || '')
  const [editLocation,   setEditLocation]   = useState(league?.location   || '')
  const [editVisibility, setEditVisibility] = useState(league?.visibility || 'public')
  const [editingGeneral, setEditingGeneral] = useState(false)
  const [savingGeneral,  setSavingGeneral]  = useState(false)
  const [generalSaved,   setGeneralSaved]   = useState(false)

  const [scoringLevel,   setScoringLevel]   = useState(league?.scoringConfig?.level ?? 3)
  const [scoringSaving,  setScoringSaving]  = useState(false)
  const [scoringSaved,   setScoringSaved]   = useState(false)
  const [scoringOpen,    setScoringOpen]    = useState(false)

  // Members & roles live in their own view; a member's switches in a sheet.
  const [view,         setView]         = useState('main') // 'main' | 'members'
  const [memberId,     setMemberId]     = useState(null)

  const members = league?.members || []
  const openMember = members.find(m => m.userId === memberId) || null

  async function handleSaveGeneral(e) {
    e.preventDefault()
    if (!editName.trim()) return
    setSavingGeneral(true)
    try {
      await updateLeague(league.id, {
        name:       editName.trim(),
        location:   editLocation.trim(),
        visibility: editVisibility,
      })
      await refetch()
      setGeneralSaved(true)
      setEditingGeneral(false)
      setTimeout(() => setGeneralSaved(false), 2000)
    } catch (err) {
      showError(err, 'Could not save the league. Try again.')
    } finally {
      setSavingGeneral(false)
    }
  }

  function handleCancelGeneral() {
    setEditName(league?.name       || '')
    setEditLocation(league?.location   || '')
    setEditVisibility(league?.visibility || 'public')
    setEditingGeneral(false)
  }

  async function handleScoringLevelChange(level) {
    setScoringLevel(level)
    setScoringSaving(true)
    try {
      await updateLeagueScoringConfig(league.id, { level })
      await refetch()
      setScoringSaved(true)
      setTimeout(() => setScoringSaved(false), 2000)
    } catch (err) {
      setScoringLevel(league?.scoringConfig?.level ?? 3)
      showError(err, 'Could not change the scoring detail. Try again.')
    } finally {
      setScoringSaving(false)
    }
  }

  async function handleToggleAdmin(member) {
    setSaving(member.userId)
    try {
      if (member.roles.includes('admin')) {
        await removeMemberRole(league.id, member.userId, 'admin')
      } else {
        await addMemberRole(league.id, member.userId, 'admin')
      }
      await refetch()
    } catch (err) {
      showError(err, 'Could not change the role. Try again.')
    } finally {
      setSaving(null)
    }
  }

  async function handleToggleScore(member) {
    setSaving(member.userId)
    try {
      if (member.permissions.has('score_match')) {
        await revokeMemberPermission(league.id, member.userId, 'score_match')
      } else {
        await grantMemberPermission(league.id, member.userId, 'score_match')
      }
      await refetch()
    } catch (err) {
      showError(err, 'Could not change the role. Try again.')
    } finally {
      setSaving(null)
    }
  }

  // Camera operators upload and tag clips (match clips and tournament moments).
  // Picked per league, the same way as scorers.
  async function handleToggleFilm(member) {
    setSaving(member.userId)
    try {
      if (member.permissions.has('film_clips')) {
        await revokeMemberPermission(league.id, member.userId, 'film_clips')
      } else {
        await grantMemberPermission(league.id, member.userId, 'film_clips')
      }
      await refetch()
    } catch (err) {
      showError(err, 'Could not change the role. Try again.')
    } finally {
      setSaving(null)
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteLink)
      setCopying(true)
      setTimeout(() => setCopying(false), 1500)
    } catch (err) {
      showError(err, 'Could not copy the link.')
    }
  }

  async function handleCopyView() {
    try {
      await navigator.clipboard.writeText(viewLink)
      setCopyingView(true)
      setTimeout(() => setCopyingView(false), 1500)
    } catch (err) {
      showError(err, 'Could not copy the link.')
    }
  }

  function handleRegen() {
    setConfirmModal({
      open: true,
      title: 'New join link?',
      message: 'The old link stops working. Anyone with it won’t be able to join.',
      confirmLabel: 'Make new link',
      confirmVariant: 'error',
      onConfirm: async () => {
        setConfirmModal(m => ({ ...m, open: false }))
        setRegen(true)
        try {
          await regenerateInviteCode(league.id)
          refetch()
          showSuccess('New join link ready', 'The old one no longer works.')
        } catch (err) {
          showError(err, 'Could not make a new link. Try again.')
        } finally {
          setRegen(false)
        }
      },
    })
  }

  function handleDelete() {
    setConfirmModal({
      open: true,
      title: `Delete ${league.name}?`,
      message: 'This can’t be undone. All tournaments and match history will be lost for good.',
      confirmLabel: 'Delete',
      confirmVariant: 'error',
      onConfirm: async () => {
        setConfirmModal(m => ({ ...m, open: false }))
        setDeleting(true)
        try {
          await deleteLeague(league.id)
          navigate('/')
        } catch (err) {
          showError(err, 'Could not delete the league. Try again.')
        } finally {
          setDeleting(false)
        }
      },
    })
  }

  function handleLeave() {
    setConfirmModal({
      open: true,
      title: `Leave ${league.name}?`,
      message: 'You’ll be unlinked from your player profile. Your match history stays.',
      confirmLabel: 'Leave',
      confirmVariant: 'error',
      onConfirm: async () => {
        setConfirmModal(m => ({ ...m, open: false }))
        setLeaving(true)
        try {
          await leaveLeague(league.id)
          navigate('/')
        } catch (err) {
          showError(err, 'Failed to leave league.')
          setLeaving(false)
        }
      },
    })
  }

  const confirmDialog = (
    <ConfirmModal
      open={confirmModal.open}
      title={confirmModal.title}
      message={confirmModal.message}
      confirmLabel={confirmModal.confirmLabel}
      confirmVariant={confirmModal.confirmVariant}
      onConfirm={confirmModal.onConfirm}
      onCancel={() => setConfirmModal(m => ({ ...m, open: false }))}
    />
  )

  // ── Member sheet: who they are, then one switch per role ─────────────────
  const memberSheet = (() => {
    if (!openMember) return null
    const m         = openMember
    const isSelf    = m.userId === currentUserId
    const canEdit   = canManage && !isSelf
    const isLoading = saving === m.userId
    const memberIsAdmin = m.roles.includes('admin')
    const canScore  = m.permissions?.has('score_match') ?? false
    const canFilm   = m.permissions?.has('film_clips') ?? false
    const switchRow = (label, sublabel, on, onToggle) => (
      <Row
        label={label}
        sublabel={sublabel}
        trailing={<Switch on={on} onChange={() => onToggle(m)} label={label} />}
      />
    )
    return (
      <AppSheet open onClose={() => setMemberId(null)} title={m.fullName || 'Unknown'}>
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim -mt-2 mb-4">
          {rolesText(m)}{isSelf ? ' · You' : ''}
        </div>
        {canEdit ? (
          <div className={`bg-bg rounded-[18px] overflow-hidden divide-y divide-line ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}>
            {switchRow('Admin', 'Runs the league: settings, players, tournaments', memberIsAdmin, handleToggleAdmin)}
            {switchRow('Can score', 'Keeps score of matches', canScore, handleToggleScore)}
            {switchRow('Camera', 'Uploads and tags clips', canFilm, handleToggleFilm)}
          </div>
        ) : (
          <p className="m-0 text-[15px] text-dim">
            {isSelf ? 'This is you. Another admin can change your roles.' : 'Only admins can change roles.'}
          </p>
        )}
        {isLoading && <div className="mt-3 text-[14px] text-dim">Saving…</div>}
      </AppSheet>
    )
  })()

  // ── Members & roles view ─────────────────────────────────────────────────
  if (view === 'members') {
    return (
      <div>
        <div className="-mx-4">
          <MarcadorSubHeader backLabel="Settings" title="Members & roles" onBack={() => setView('main')} />
        </div>
        {members.length === 0 ? (
          <MarcadorEmpty title="No members yet" text="Share the join link from Settings to bring people in." />
        ) : (
          <GroupCard className="mb-6">
            {members.map(m => {
              const isSelf = m.userId === currentUserId
              return (
                <Row
                  key={m.userId}
                  label={`${m.fullName || 'Unknown'}${isSelf ? ' (you)' : ''}`}
                  sublabel={rolesText(m)}
                  onClick={() => setMemberId(m.userId)}
                />
              )
            })}
          </GroupCard>
        )}
        {memberSheet}
        {confirmDialog}
      </div>
    )
  }

  const adminCount  = members.filter(m => m.roles.includes('admin')).length
  const scorerCount = members.filter(m => m.permissions?.has('score_match')).length

  const leaguePlayers = league.players || []
  const linkedPlayers = leaguePlayers.filter(p => p.userId).length

  // ── Main settings view ───────────────────────────────────────────────────
  return (
    <div>
      {onBack && (
        <div className="-mx-4">
          <MarcadorSubHeader backLabel="League" title="Settings" onBack={onBack} />
        </div>
      )}

      {/* "That's me" requests waiting for an admin, before anything else */}
      {canManage && <PlayerRequestsCard league={league} refetch={refetch} />}

      {/* Players and members & roles, one tap away — most used, so first */}
      <section className="mb-6">
        <MarcadorTitle>People</MarcadorTitle>
        <GroupCard>
          {onOpenPlayers && (
            <Row
              label={`Players · ${leaguePlayers.length}`}
              sublabel={`${linkedPlayers} with an account`}
              onClick={onOpenPlayers}
            />
          )}
          <Row
            label={`Members & roles · ${members.length}`}
            sublabel={`${adminCount} ${adminCount === 1 ? 'admin' : 'admins'} · ${scorerCount} can score`}
            onClick={() => setView('members')}
          />
        </GroupCard>
      </section>

      {canManage && (
        <>
          {/* How people get in */}
          <section className="mb-6">
            <MarcadorTitle>Invite</MarcadorTitle>
            <GroupCard>
              <Row
                label="Join link"
                sublabel="People log in and join as players"
                onClick={handleCopy}
                trailing={<RowAction>{copying ? 'Copied' : 'Copy'}</RowAction>}
              />
              <Row
                label="View link"
                sublabel={isPublic ? 'Anyone can see results, no account' : 'They log in first (private league)'}
                onClick={handleCopyView}
                trailing={<RowAction>{copyingView ? 'Copied' : 'Copy'}</RowAction>}
              />
              {isAdmin && (
                <Row
                  label={regen ? 'Making a new link…' : 'New join link'}
                  sublabel="The old join link stops working"
                  onClick={regen ? undefined : handleRegen}
                />
              )}
            </GroupCard>
          </section>

          {/* What the league is */}
          <section className="mb-6">
            <MarcadorTitle aside={generalSaved ? 'Saved' : null}>League</MarcadorTitle>
            <GroupCard>
              <Row
                label={league?.name}
                sublabel={`${league?.location || 'No location set'} · ${isPublic ? 'Public' : 'Private'}`}
                onClick={() => setEditingGeneral(true)}
                trailing={<RowAction>Edit</RowAction>}
              />
              <LeagueLogoSetting league={league} refetch={refetch} />
              <LeagueBannerSetting league={league} refetch={refetch} />
            </GroupCard>
          </section>

          {/* Defaults for new tournaments */}
          <section className="mb-6">
            <MarcadorTitle aside={scoringSaving ? 'Saving…' : scoringSaved ? 'Saved' : 'For new ones'}>Tournaments</MarcadorTitle>
            <GroupCard>
              <Row
                label="Scoring detail"
                sublabel={`${SCORING_NAMES[scoringLevel] || `Level ${scoringLevel}`} · ${SCORING_NOTES[scoringLevel] || ''}`}
                onClick={() => setScoringOpen(true)}
                trailing={<RowAction>Change</RowAction>}
              />
              {isSuperAdmin && <DriveSettingsCard league={league} />}
            </GroupCard>
          </section>
        </>
      )}

      {/* View link for non-admin members */}
      {!canManage && (
        <section className="mb-6">
          <MarcadorTitle>Share</MarcadorTitle>
          <GroupCard>
            <Row
              label="View link"
              sublabel={isPublic ? 'Anyone can see results, no account' : 'They log in first (private league)'}
              onClick={handleCopyView}
              trailing={<RowAction>{copyingView ? 'Copied' : 'Copy'}</RowAction>}
            />
          </GroupCard>
        </section>
      )}

      {/* Destructive, at the bottom */}
      <section className="mb-4">
        <GroupLabel tone="error">Danger zone</GroupLabel>
        <GroupCard>
          {isOwner ? (
            <Row
              danger
              label={deleting ? 'Deleting…' : 'Delete league'}
              sublabel="All tournaments and history, for good"
              onClick={deleting ? undefined : handleDelete}
            />
          ) : (
            <Row
              danger
              label={leaving ? 'Leaving…' : 'Leave league'}
              sublabel="You lose access; your history stays"
              onClick={leaving ? undefined : handleLeave}
            />
          )}
        </GroupCard>
      </section>

      {/* ── Edit league sheet ── */}
      <AppSheet open={editingGeneral} onClose={handleCancelGeneral} title="Edit league">
        <form onSubmit={handleSaveGeneral} className="flex flex-col gap-4">
          <label className="block">
            <FieldLabel>Name</FieldLabel>
            <input
              autoFocus
              value={editName}
              onChange={e => setEditName(e.target.value)}
              placeholder="League name"
              className="w-full h-12 bg-bg border border-transparent rounded-[14px] px-4 text-[16px] text-text placeholder:text-dim/60 outline-none focus:border-accent"
            />
          </label>
          <label className="block">
            <FieldLabel>Location</FieldLabel>
            <input
              value={editLocation}
              onChange={e => setEditLocation(e.target.value)}
              placeholder="City, Country (optional)"
              className="w-full h-12 bg-bg border border-transparent rounded-[14px] px-4 text-[16px] text-text placeholder:text-dim/60 outline-none focus:border-accent"
            />
          </label>
          <div>
            <FieldLabel>Who can see it</FieldLabel>
            <div className="flex gap-2">
              {[{ id: 'public', label: 'Public' }, { id: 'private', label: 'Private' }].map(o => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setEditVisibility(o.id)}
                  className={`h-10 px-5 rounded-full border-0 text-[15px] font-semibold cursor-pointer transition-colors ${
                    editVisibility === o.id ? 'bg-accent text-on-accent' : 'bg-bg text-dim'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <span className="block mt-2 text-[14px] text-dim">
              {editVisibility === 'private' ? 'Only members can see the league.' : 'Anyone with the view link can see results.'}
            </span>
          </div>
          <div className="flex gap-3 mt-2">
            <button
              type="button"
              onClick={handleCancelGeneral}
              className="flex-1 h-12 rounded-[14px] bg-alt text-text text-[16px] font-bold border-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!editName.trim() || savingGeneral}
              className="flex-1 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer disabled:opacity-50"
            >
              {savingGeneral ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </AppSheet>

      {/* ── Scoring detail sheet ── */}
      <AppSheet open={scoringOpen} onClose={() => setScoringOpen(false)} title="Scoring detail">
        <p className="m-0 mb-4 text-[15px] text-dim">How much scorers record in each match. New tournaments start with this.</p>
        <ScoringLevelSelect
          value={scoringLevel}
          onChange={level => { setScoringOpen(false); handleScoringLevelChange(level) }}
        />
      </AppSheet>

      {memberSheet}
      {confirmDialog}
    </div>
  )
}
