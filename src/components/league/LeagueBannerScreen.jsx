import { useEffect, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { ScreenTitle } from '../ScreenHeader'

// The header's column (same widths as ScreenHeader), without its top padding.
const COLUMN = 'w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-8'

/**
 * The league screen when the league has a banner. Same pieces as the plain
 * header (back, ⋮, image + season line + name), with the banner across the
 * very top:
 *
 *   banner       full width, under the status bar, scrolls away with the page
 *   nav row      back and ⋮ float over the banner on soft round chips; once
 *                the banner has gone it gets the screen's background, so it
 *                reads as the usual header
 *   title        image + name under the banner, then pinned under the nav row
 *
 * With `compact` (the league's "Name next to back" style) the logo and name
 * scroll away with the banner, and once they've gone the league name shows
 * in the nav row next to the back arrow.
 *
 * The body sets `--stick-top` to the height of the pinned header (nav row +
 * title, or just the nav row when compact), so anything sticky inside (the
 * league tabs) pins right under it.
 */
export default function LeagueBannerScreen({ league, kicker, title, onBack, backLabel = 'Back', actions, isDesktop, compact = false, children }) {
  const navRef = useRef(null)
  const titleRef = useRef(null)
  const bannerRef = useRef(null)
  const bodyRef = useRef(null)
  const [navH, setNavH] = useState(56)
  const [titleH, setTitleH] = useState(84)
  const [solid, setSolid] = useState(false)
  const [showName, setShowName] = useState(false)
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      if (navRef.current) setNavH(navRef.current.offsetHeight)
      if (titleRef.current) setTitleH(titleRef.current.offsetHeight)
    })
    if (navRef.current) ro.observe(navRef.current)
    if (titleRef.current) ro.observe(titleRef.current)
    return () => ro.disconnect()
  }, [])

  function onScroll() {
    const body = bodyRef.current
    const banner = bannerRef.current
    if (!body || !banner) return
    setSolid(body.scrollTop >= banner.offsetHeight - navH - 1)
    if (compact) setShowName(body.scrollTop >= banner.offsetHeight + titleH - navH - 1)
  }

  const bannerH = isDesktop ? '240px' : 'calc(150px + env(safe-area-inset-top, 0px))'
  // No backdrop blur: it would trap the menu's full-screen tap catcher inside the chip.
  const chip = 'rounded-full bg-bg/85'

  return (
    <div className="screen bg-bg text-text">
      {/* Back and ⋮, over the banner and then over the pinned title */}
      <div
        ref={navRef}
        className={`screen__top absolute top-0 inset-x-0 z-40 transition-colors duration-200 ${solid ? 'bg-bg' : 'bg-transparent'}`}
      >
        <div className={`${COLUMN} px-4 flex items-center justify-between h-14`}>
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className={`w-10 h-10 -ml-1 flex items-center justify-center cursor-pointer border-0 text-text ${chip}`}
            >
              <ChevronLeft size={26} strokeWidth={2} />
            </button>
          ) : <span />}
          {compact && (
            <span
              aria-hidden={!showName}
              className={`flex-1 min-w-0 mx-2 font-display text-[26px] leading-none text-text truncate pt-0.5 transition-opacity duration-200 ${showName ? 'opacity-100' : 'opacity-0'}`}
            >
              {title}
            </span>
          )}
          {actions && <div className={`flex items-center gap-2 shrink-0 ${chip}`}>{actions}</div>}
        </div>
      </div>

      <main
        ref={bodyRef}
        onScroll={onScroll}
        className="screen__body"
        style={{ '--stick-top': `${compact ? navH : navH + titleH}px` }}
      >
        <div ref={bannerRef} className="relative w-full overflow-hidden bg-alt" style={{ height: bannerH }}>
          {!broken && (
            <img
              src={league.bannerUrl}
              alt=""
              aria-hidden="true"
              onError={() => setBroken(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
        </div>

        <div ref={titleRef} className={compact ? 'bg-bg' : 'sticky z-30 bg-bg'} style={compact ? undefined : { top: navH }}>
          <div className={`${COLUMN} px-4 pt-3 pb-3`}>
            <ScreenTitle league={league} kicker={kicker} title={title} />
          </div>
        </div>

        {children}
      </main>
    </div>
  )
}
