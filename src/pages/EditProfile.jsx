import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { uploadAvatar, removeAvatarFile } from '../services/profileService'
import ScreenSkeleton from '../components/ScreenSkeleton'
import SegmentedTabs from '../components/tournament/SegmentedTabs'
import { PageNav, PageTitle, TextField, BigButton } from '../components/mixto/MixtoParts'
import { DESK_NARROW } from '../lib/desktop'

const GENDERS = [
  { id: 'male',   label: 'Male'   },
  { id: 'female', label: 'Female' },
  { id: 'other',  label: 'Other'  },
]

function AvatarDisplay({ src, initial }) {
  if (src) {
    return <img src={src} alt="" className="w-24 h-24 rounded-full object-cover" />
  }
  return (
    <div className="w-24 h-24 rounded-full bg-surface flex items-center justify-center font-display text-[48px] leading-none text-text">
      {initial}
    </div>
  )
}

// ─── Edit Profile page ────────────────────────────────────────────────────────
export default function EditProfile() {
  const { profile } = useAuth()
  // Wait for the profile so the form starts with its values.
  if (!profile) return <ScreenSkeleton variant="form" />
  return <EditProfileForm key={profile.id} profile={profile} />
}

function EditProfileForm({ profile }) {
  const navigate  = useNavigate()
  const { updateProfile } = useAuth()
  const { showSuccess } = useToast()

  const [form, setForm] = useState(() => ({
    full_name: profile.full_name || '',
    nickname:  profile.nickname  || '',
    gender:    profile.gender    || '',
    country:   profile.country   || '',
  }))
  const [photoFile,    setPhotoFile]    = useState(null)
  const [photoPreview, setPhotoPreview] = useState(() => (profile.avatar_url?.startsWith('http') ? profile.avatar_url : null))
  const [photoRemoved, setPhotoRemoved] = useState(false) // saved as no photo
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState(null)

  const fileInputRef = useRef(null)

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
    setPhotoRemoved(false)
  }

  // Back to the initial: nothing changes until Save.
  const handleRemovePhoto = () => {
    setPhotoFile(null)
    setPhotoPreview(null)
    setPhotoRemoved(true)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSave = async () => {
    if (!form.full_name.trim() || form.full_name.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }
    setSaving(true)
    setError(null)

    try {
      let avatarUrl = profile?.avatar_url || null

      const oldAvatarUrl = avatarUrl
      if (photoFile) {
        const { publicUrl, error: uploadErr } = await uploadAvatar(profile.id, photoFile)
        if (uploadErr) throw uploadErr
        avatarUrl = publicUrl
      } else if (photoRemoved) {
        avatarUrl = null
      }

      const { error: saveErr } = await updateProfile({
        full_name:  form.full_name.trim(),
        nickname:   form.nickname.trim() || null,
        gender:     form.gender  || null,
        country:    form.country.trim() || null,
        avatar_url: avatarUrl,
      })
      if (saveErr) throw saveErr

      // The profile no longer points at the photo; also delete the file.
      if (photoRemoved && !photoFile && oldAvatarUrl) await removeAvatarFile(oldAvatarUrl)

      showSuccess('Profile saved')
      navigate(-1)
    } catch (err) {
      setError(err.message || 'Failed to save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const initial = (form.nickname || form.full_name || '?')[0].toUpperCase()
  const currentPreview = photoPreview

  return (
    <div className="screen bg-bg text-text">

      {/* Lines PageNav's back button up with the reading column on large screens */}
      <div className="md:mx-auto md:w-full md:max-w-[680px] lg:max-w-[712px] lg:pt-2">
        <PageNav onBack={() => navigate(-1)} />
      </div>

      <main className="screen__body">
        <div className={`px-4 pb-10 ${DESK_NARROW}`}>

          <PageTitle title="Edit profile" />

          <div className="flex items-center gap-4 mb-7">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change photo"
              className="shrink-0 rounded-full bg-transparent border-0 p-0 cursor-pointer"
            >
              <AvatarDisplay src={currentPreview} initial={initial} />
            </button>
            <div className="min-w-0">
              <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Profile photo</div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-11 -mb-2 flex items-center bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
              >
                {currentPreview ? 'Change photo' : 'Add a photo'}
              </button>
              {currentPreview && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="h-11 -mb-2 ml-5 inline-flex items-center bg-transparent border-0 p-0 text-[15px] font-semibold text-error cursor-pointer"
                >
                  Remove photo
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChange}
            />
          </div>

          <div className="flex flex-col gap-5">
            <TextField
              label="Full name"
              type="text"
              autoComplete="name"
              value={form.full_name}
              onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
              placeholder="e.g. Alex Rivera"
            />
            <TextField
              label="Nickname"
              type="text"
              value={form.nickname}
              onChange={e => setForm(f => ({ ...f, nickname: e.target.value }))}
              placeholder="e.g. Alex"
              hint="Shown instead of your first name."
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Gender</span>
              <SegmentedTabs items={GENDERS} active={form.gender} onChange={val => setForm(f => ({ ...f, gender: val }))} />
            </div>
            <TextField
              label="Country"
              type="text"
              autoComplete="country-name"
              value={form.country}
              onChange={e => setForm(f => ({ ...f, country: e.target.value }))}
              placeholder="e.g. Argentina"
            />

            {error && (
              <div role="alert" className="text-[14px] font-semibold text-error bg-error/10 rounded-[14px] px-4 py-3">
                {error}
              </div>
            )}

            <BigButton onClick={handleSave} disabled={saving} className="mt-1">
              {saving ? 'Saving…' : 'Save changes'}
            </BigButton>
          </div>

        </div>
      </main>

    </div>
  )
}
