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
 * The body sets `--stick-top` to the height of nav row + title, so anything
 * sticky inside (the league tabs) pins right under the header.
 */
export default function LeagueBannerScreen({ league, kicker, title, onBack, backLabel = 'Back', actions, isDesktop, children }) {
  const navRef = useRef(null)
  const titleRef = useRef(null)
  const bannerRef = useRef(null)
  const bodyRef = useRef(null)
  const [navH, setNavH] = useState(56)
  const [titleH, setTitleH] = useState(84)
  const [solid, setSolid] = useState(false)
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
          {actions && <div className={`flex items-center gap-2 shrink-0 ${chip}`}>{actions}</div>}
        </div>
      </div>

      <main
        ref={bodyRef}
        onScroll={onScroll}
        className="screen__body"
        style={{ '--stick-top': `${navH + titleH}px` }}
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

        <div ref={titleRef} className="sticky z-30 bg-bg" style={{ top: navH }}>
          <div className={`${COLUMN} px-4 pt-3 pb-3`}>
            <ScreenTitle league={league} kicker={kicker} title={title} />
          </div>
        </div>

        {children}
      </main>
    </div>
  )
}
