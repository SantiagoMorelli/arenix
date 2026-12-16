import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Loader2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { uploadAvatar } from '../services/profileService'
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
    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-accent to-free flex items-center justify-center text-[36px] font-bold text-white">
      {initial}
    </div>
  )
}

// ─── Edit Profile page ────────────────────────────────────────────────────────
export default function EditProfile() {
  const { profile } = useAuth()
  // Wait for the profile so the form starts with its values.
  if (!profile) return <ScreenSkeleton variant="profile" />
  return <EditProfileForm key={profile.id} profile={profile} />
}

function EditProfileForm({ profile }) {
  const navigate  = useNavigate()
  const { updateProfile } = useAuth()

  const [form, setForm] = useState(() => ({
    full_name: profile.full_name || '',
    nickname:  profile.nickname  || '',
    gender:    profile.gender    || '',
    country:   profile.country   || '',
  }))
  const [photoFile,    setPhotoFile]    = useState(null)
  const [photoPreview, setPhotoPreview] = useState(() => (profile.avatar_url?.startsWith('http') ? profile.avatar_url : null))
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState(null)

  const fileInputRef = useRef(null)

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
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

      if (photoFile) {
        const { publicUrl, error: uploadErr } = await uploadAvatar(profile.id, photoFile)
        if (uploadErr) throw uploadErr
        avatarUrl = publicUrl
      }

      const { error: saveErr } = await updateProfile({
        full_name:  form.full_name.trim(),
        nickname:   form.nickname.trim() || null,
        gender:     form.gender  || null,
        country:    form.country.trim() || null,
        avatar_url: avatarUrl,
      })
      if (saveErr) throw saveErr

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
              className="relative shrink-0 rounded-full bg-transparent border-0 p-0 cursor-pointer"
            >
              <AvatarDisplay src={currentPreview} initial={initial} />
              <span className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-accent text-white flex items-center justify-center border-[3px] border-bg">
                <Camera size={16} />
              </span>
            </button>
            <div className="min-w-0">
              <div className="text-[16px] font-semibold text-text">Profile photo</div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="bg-transparent border-0 p-0 mt-0.5 text-[15px] font-semibold text-accent cursor-pointer"
              >
                {currentPreview ? 'Change photo' : 'Add a photo'}
              </button>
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
              placeholder="e.g. Santiago Morelli"
            />
            <TextField
              label="Nickname"
              type="text"
              value={form.nickname}
              onChange={e => setForm(f => ({ ...f, nickname: e.target.value }))}
              placeholder="e.g. Santi"
              hint="Shown on your profile and in scores instead of your first name."
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold text-text">Gender</span>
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

            <BigButton onClick={handleSave} disabled={saving} className="flex items-center justify-center gap-2 mt-1">
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? 'Saving…' : 'Save changes'}
            </BigButton>
          </div>

        </div>
      </main>

    </div>
  )
}
