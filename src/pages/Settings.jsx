import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Moon, Bell, Trophy, Star, User, Mail, Lock, LogOut, Trash2, ShieldCheck,
} from 'lucide-react'
import {
  PageNav, PageTitle, GroupLabel, GroupCard, Row, Switch, Sheet, TextField, BigButton,
} from '../components/mixto/MixtoParts'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import DriveConnectionCard from '../components/DriveConnectionCard'
import { DESK_NARROW } from '../lib/desktop'
import { updatePassword } from '../services/authService'
import {
  listAllProfiles,
  updateProfilePermission,
  deleteOwnAccount,
} from '../services/profileService'

const DEFAULT_NOTIF_PREFS = { match_reminders: true, tournament_updates: true, league_invites: true }

// ─── Settings page ────────────────────────────────────────────────────────────
export default function Settings() {
  const navigate = useNavigate()
  const { signOut, profile, isSuperAdmin, session, updateProfile } = useAuth()
  const { showError } = useToast()
  const [isDark, setIsDark] = useLocalStorage("arenix-dark", false);
  // null until the list arrives (super admins only)
  const [usersData, setAllUsers] = useState(null)
  const allUsers = usersData || []
  const loadingUsers = isSuperAdmin && usersData === null

  // Local edits win over the stored prefs until the profile catches up.
  const [prefOverride, setPrefOverride] = useState(null)
  const notifPrefs = prefOverride ?? { ...DEFAULT_NOTIF_PREFS, ...(profile?.notification_prefs || {}) }

  const toggleNotifPref = (key) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] }
    setPrefOverride(next) // immediate visual update
    updateProfile({ notification_prefs: next }) // persist async, no await needed
  }

  // Fetch users if superadmin
  useEffect(() => {
    if (!isSuperAdmin) return
    let alive = true
    listAllProfiles().then(({ data }) => {
      if (alive) setAllUsers(data || [])
    })
    return () => { alive = false }
  }, [isSuperAdmin])

  const toggleCreateLeague = async (userId, currentVal) => {
    const nextVal = !currentVal
    // Optimistic update
    setAllUsers(prev => (prev || []).map(u => u.id === userId ? { ...u, can_create_league: nextVal } : u))
    
    const { error } = await updateProfilePermission(userId, { can_create_league: nextVal })
    if (error) {
      console.error('Failed to update permission:', error)
      showError(error, 'Failed to update permission')
      // Revert on error
      setAllUsers(prev => (prev || []).map(u => u.id === userId ? { ...u, can_create_league: currentVal } : u))
    }
  }

  const toggleDark = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  };

  // ── Delete Account ──
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteText, setDeleteText] = useState('')
  const [deleting, setDeleting] = useState(false)

  const handleDeleteAccount = async () => {
    if (deleteText !== 'DELETE') return
    setDeleting(true)
    try {
      await deleteOwnAccount()
      await signOut()
      navigate('/login', { replace: true })
    } catch (err) {
      console.error('Delete account failed:', err)
      showError(err, 'Failed to delete account')
      setDeleting(false)
    }
  }

  // ── Change Password ──
  const [showChangePwd, setShowChangePwd] = useState(false)
  const [pwdForm, setPwdForm] = useState({ newPwd: '', confirmPwd: '', error: '', success: false, loading: false })

  const handleChangePwd = async () => {
    const { newPwd, confirmPwd } = pwdForm
    if (newPwd.length < 6) return setPwdForm(f => ({ ...f, error: 'Password must be at least 6 characters.' }))
    if (newPwd !== confirmPwd) return setPwdForm(f => ({ ...f, error: 'Passwords do not match.' }))
    setPwdForm(f => ({ ...f, loading: true, error: '' }))
    const { error } = await updatePassword(newPwd)
    if (error) {
      setPwdForm(f => ({ ...f, loading: false, error: error.message }))
    } else {
      setPwdForm({ newPwd: '', confirmPwd: '', error: '', success: true, loading: false })
      setTimeout(() => setShowChangePwd(false), 1500)
    }
  }

  const email = profile?.email || session?.user?.email || '—'

  return (
    <div className="screen bg-bg text-text">

      {/* Lines PageNav's back button up with the reading column on large screens */}
      <div className="md:mx-auto md:w-full md:max-w-[680px] lg:max-w-[712px] lg:pt-2">
        <PageNav onBack={() => navigate(-1)} />
      </div>

      <main className="screen__body">
        <div className={`px-4 pb-10 ${DESK_NARROW}`}>

          <PageTitle title="Settings" />

          <GroupLabel>Account</GroupLabel>
          <GroupCard className="mb-6">
            <Row icon={<User size={20} />} tone="accent" label="Edit profile" onClick={() => navigate('/edit-profile')} />
            <Row icon={<Mail size={20} />} label="Email" sublabel={email} />
            <Row
              icon={<Lock size={20} />}
              label="Change password"
              onClick={() => { setPwdForm({ newPwd: '', confirmPwd: '', error: '', success: false, loading: false }); setShowChangePwd(true) }}
            />
          </GroupCard>

          <GroupLabel>Appearance</GroupLabel>
          <GroupCard className="mb-6">
            <Row
              icon={<Moon size={20} />}
              tone="accent"
              label="Dark mode"
              trailing={<Switch on={isDark} onChange={toggleDark} label="Dark mode" />}
            />
          </GroupCard>

          <GroupLabel>Notifications</GroupLabel>
          <GroupCard className="mb-6">
            <Row
              icon={<Bell size={20} />}
              tone="free"
              label="Match reminders"
              trailing={<Switch on={notifPrefs.match_reminders} onChange={() => toggleNotifPref('match_reminders')} label="Match reminders" tone="free" />}
            />
            <Row
              icon={<Trophy size={20} />}
              tone="free"
              label="Tournament updates"
              trailing={<Switch on={notifPrefs.tournament_updates} onChange={() => toggleNotifPref('tournament_updates')} label="Tournament updates" tone="free" />}
            />
            <Row
              icon={<Star size={20} />}
              tone="free"
              label="League invites"
              trailing={<Switch on={notifPrefs.league_invites} onChange={() => toggleNotifPref('league_invites')} label="League invites" tone="free" />}
            />
          </GroupCard>

          {isSuperAdmin && (
            <>
              <DriveConnectionCard />
              <GroupLabel>Admin · Who can create leagues</GroupLabel>
              <GroupCard className="mb-6">
                {loadingUsers ? (
                  <div className="text-[15px] text-dim py-5 text-center">Loading users…</div>
                ) : allUsers.length > 0 ? (
                  allUsers.map(u => (
                    <Row
                      key={u.id}
                      icon={<ShieldCheck size={20} />}
                      tone={u.can_create_league ? 'accent' : 'dim'}
                      label={u.full_name || 'Unknown'}
                      sublabel={u.email || u.id.slice(0, 8)}
                      trailing={
                        <Switch
                          label={`Can create leagues: ${u.full_name || u.email || 'user'}`}
                          on={u.can_create_league}
                          onChange={() => toggleCreateLeague(u.id, u.can_create_league)}
                          label={`${u.full_name || 'User'} can create leagues`}
                        />
                      }
                    />
                  ))
                ) : (
                  <div className="text-[15px] text-dim py-5 text-center">No users found</div>
                )}
              </GroupCard>
            </>
          )}

          <GroupCard>
            <Row
              icon={<LogOut size={20} />}
              danger
              label="Log out"
              trailing={null}
              onClick={async () => {
                navigate('/', { replace: true })
                await signOut()
              }}
            />
            <Row
              icon={<Trash2 size={20} />}
              danger
              label="Delete account"
              onClick={() => { setDeleteText(''); setShowDeleteConfirm(true) }}
            />
          </GroupCard>

        </div>
      </main>

      <Sheet open={showDeleteConfirm} title="Delete account" tone="error" onClose={() => setShowDeleteConfirm(false)}>
        <p className="m-0 text-[15px] text-dim mb-4 leading-relaxed">
          This permanently deletes your account and all your data, and it can&apos;t be undone.
          Type <span className="font-bold text-error">DELETE</span> to confirm.
        </p>
        <div className="flex flex-col gap-3">
          <TextField
            type="text"
            placeholder="Type DELETE to confirm"
            value={deleteText}
            onChange={e => setDeleteText(e.target.value)}
            aria-label="Type DELETE to confirm"
          />
          <BigButton tone="error" onClick={handleDeleteAccount} disabled={deleteText !== 'DELETE' || deleting}>
            {deleting ? 'Deleting…' : 'Delete my account'}
          </BigButton>
        </div>
      </Sheet>

      <Sheet open={showChangePwd} title="Change password" onClose={() => setShowChangePwd(false)}>
        <div className="flex flex-col gap-3">
          <TextField
            type="password"
            autoComplete="new-password"
            placeholder="New password"
            aria-label="New password"
            value={pwdForm.newPwd}
            onChange={e => setPwdForm(f => ({ ...f, newPwd: e.target.value, error: '' }))}
          />
          <TextField
            type="password"
            autoComplete="new-password"
            placeholder="Confirm new password"
            aria-label="Confirm new password"
            value={pwdForm.confirmPwd}
            onChange={e => setPwdForm(f => ({ ...f, confirmPwd: e.target.value, error: '' }))}
          />
          {pwdForm.error && <span className="text-[14px] text-error">{pwdForm.error}</span>}
          {pwdForm.success && <span className="text-[14px] text-success">Password updated.</span>}
          <BigButton onClick={handleChangePwd} disabled={pwdForm.loading || pwdForm.success} className="mt-1">
            {pwdForm.loading ? 'Updating…' : 'Update password'}
          </BigButton>
        </div>
      </Sheet>

    </div>
  )
}
