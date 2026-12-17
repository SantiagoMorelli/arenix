import ScreenHeader from '../ScreenHeader'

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
      kicker={<>Season {new Date().getFullYear()}{league.location && <> · {league.location}</>}</>}
      title={league.name}
      action={actions}
    />
  )
}
