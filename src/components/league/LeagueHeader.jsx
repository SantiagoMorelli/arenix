import ScreenHeader from '../ScreenHeader'
import LeagueBannerScreen from './LeagueBannerScreen'

function kickerFor(league) {
  return <>Season {new Date().getFullYear()}{league.location && <> · {league.location}</>}</>
}

/**
 * League screen header: the shared ScreenHeader with the league's image, the
 * season line and the league name. `actions` is the one control on the right
 * (the ⋯ menu, or Log in for guests).
 */
export default function LeagueHeader({ league, onBack, actions }) {
  return (
    <ScreenHeader
      onBack={onBack}
      league={league}
      kicker={kickerFor(league)}
      title={league.name}
      action={actions}
    />
  )
}

/**
 * The whole league screen frame: header + scrolling body. With `banner` on
 * and a banner set on the league, the banner sits across the top and scrolls
 * away (LeagueBannerScreen); otherwise it is the plain header as always.
 */
export function LeagueScreen({ league, onBack, actions, banner = false, isDesktop, children }) {
  if (banner && league.bannerUrl) {
    return (
      <LeagueBannerScreen
        league={league}
        kicker={kickerFor(league)}
        title={league.name}
        onBack={onBack}
        actions={actions}
        isDesktop={isDesktop}
        compact={league.bannerStyle === 'compact'}
      >
        {children}
      </LeagueBannerScreen>
    )
  }
  return (
    <div className="screen bg-bg text-text">
      <LeagueHeader league={league} onBack={onBack} actions={actions} />
      <main className="screen__body">{children}</main>
    </div>
  )
}
