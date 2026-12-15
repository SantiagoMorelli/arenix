import { ChevronLeft, MoreHorizontal } from 'lucide-react'

function LiveBadge({ dir }) {
  if (dir === 'beach') {
    return (
      <span className="lab-display text-[15px] font-bold uppercase tracking-wider text-(--l-bg) bg-(--l-live) px-2.5 py-0.5 rounded-full">
        Live
      </span>
    )
  }
  if (dir === 'dense') {
    return (
      <span className="text-[12px] font-bold text-(--l-live) flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-(--l-live) dot-pulse" /> LIVE
      </span>
    )
  }
  return (
    <span className="text-[12px] font-semibold text-(--l-live) bg-(--l-surface2) px-2.5 py-1 rounded-full flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-(--l-live) dot-pulse" /> Live
    </span>
  )
}

function IconBtn({ children, label }) {
  return (
    <button
      aria-label={label}
      className="w-10 h-10 -m-1 flex items-center justify-center bg-transparent border-0 text-(--l-text) cursor-pointer shrink-0"
    >
      {children}
    </button>
  )
}

/** Tournament header, one layout per direction. */
export default function LabHeader({ dir, t, admin }) {
  const menu = admin ? <IconBtn label="Menu"><MoreHorizontal size={22} /></IconBtn> : null

  if (dir === 'clean' || dir === 'mix') {
    // iOS large-title pattern: small nav row, then a big left-aligned title.
    // Also used by `mix` (Limpio's structure with Arenix colors).
    return (
      <div className="px-4 pt-2 pb-3">
        <div className="flex items-center justify-between h-11">
          <IconBtn label="Back"><ChevronLeft size={26} /></IconBtn>
          {menu}
        </div>
        <div className="text-[14px] text-(--l-dim) font-medium">{t.league}</div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[30px] font-bold tracking-tight leading-tight text-(--l-text) m-0 truncate">{t.name}</h1>
          <LiveBadge dir={dir} />
        </div>
        <div className="text-[14px] text-(--l-dim) mt-0.5">{t.date}</div>
      </div>
    )
  }

  if (dir === 'dense') {
    // Compact app bar with everything on one line.
    return (
      <div className="flex items-center gap-3 px-3 h-14 bg-(--l-surface) border-b border-(--l-line)">
        <IconBtn label="Back"><ChevronLeft size={22} /></IconBtn>
        <div className="flex-1 min-w-0">
          <div className="text-[16px] font-bold text-(--l-text) truncate leading-tight">{t.name}</div>
          <div className="text-[12px] text-(--l-dim) truncate">{t.league} · {t.date}</div>
        </div>
        <LiveBadge dir={dir} />
        {menu}
      </div>
    )
  }

  if (dir === 'beach') {
    // Poster-style hero.
    return (
      <div className="px-4 pt-2 pb-4">
        <div className="flex items-center justify-between h-11">
          <IconBtn label="Back"><ChevronLeft size={26} /></IconBtn>
          {menu}
        </div>
        <div className="flex items-center gap-2 mb-1">
          <LiveBadge dir={dir} />
          <span className="text-[13px] font-semibold text-(--l-dim) uppercase tracking-wide">{t.league}</span>
        </div>
        <h1 className="lab-display text-[44px] font-extrabold uppercase leading-[0.95] tracking-tight text-(--l-text) m-0">
          {t.name}
        </h1>
        <div className="text-[14px] text-(--l-dim) mt-1">{t.date}</div>
      </div>
    )
  }

  // tidy
  return (
    <div className="flex items-center gap-3 px-4 pt-3 pb-3">
      <IconBtn label="Back"><ChevronLeft size={24} /></IconBtn>
      <div className="flex-1 min-w-0">
        <div className="text-[18px] font-bold text-(--l-text) truncate leading-tight">{t.name}</div>
        <div className="text-[13px] text-(--l-dim) truncate">{t.league}</div>
      </div>
      <LiveBadge dir={dir} />
      {menu}
    </div>
  )
}
