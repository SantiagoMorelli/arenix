/**
 * seo — page meta for public league and tournament screens (usePageMeta).
 *
 * Only public leagues are described to search engines; a private league
 * (or one still loading) returns null and the page keeps the defaults.
 */

function playersText(n) {
  return n ? `${n} players` : null
}

export function leagueMeta(league) {
  if (!league || league.visibility !== 'public') return null
  const where = league.location ? ` in ${league.location}` : ''
  const facts = [
    league.tournaments?.length ? `${league.tournaments.length} tournaments` : null,
    playersText(league.players?.length),
  ].filter(Boolean).join(', ')
  return {
    title: league.name,
    description:
      `${league.name}: beach volleyball league${where}. League ranking, results and stats` +
      (facts ? ` (${facts})` : '') + ', live on Sandnet.',
    path: `/league/${league.id}`,
    jsonLd: {
      '@type': 'SportsOrganization',
      name: league.name,
      sport: 'Beach volleyball',
      url: `https://sandnet.app/league/${league.id}`,
      ...(league.location ? { location: { '@type': 'Place', name: league.location, address: league.location } } : {}),
    },
  }
}

/** "2026-11-21" → "21 November 2026" (en-AU), or '' */
function longDate(d) {
  if (!d) return ''
  const date = new Date(`${String(d).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function tournamentMeta(league, tournament) {
  if (!league || !tournament || league.visibility !== 'public') return null
  const when = longDate(tournament.date)
  const where = league.location || ''
  const done = tournament.status === 'completed'
  const parts = [
    `${tournament.name}`,
    [where ? `beach volleyball tournament in ${where}` : 'beach volleyball tournament', when ? `on ${when}` : '']
      .filter(Boolean).join(' '),
  ]
  const description =
    `${parts.join(': ')}, part of ${league.name}. ` +
    (done ? 'Final results, standings, stats and MVP on Sandnet.' : 'Live scores, groups and standings on Sandnet.')

  const path = `/league/${league.id}/tournament/${tournament.id}`
  const date = tournament.date ? String(tournament.date).slice(0, 10) : null
  return {
    title: `${tournament.name} · ${league.name}`,
    description,
    path,
    // A dated tournament is an event people can come to; without a date
    // there is nothing for Google to show, so no structured data.
    jsonLd: date ? {
      '@type': 'SportsEvent',
      name: tournament.name,
      sport: 'Beach volleyball',
      startDate: date,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      url: `https://sandnet.app${path}`,
      organizer: { '@type': 'SportsOrganization', name: league.name, url: `https://sandnet.app/league/${league.id}` },
      location: { '@type': 'Place', name: where || league.name, address: where || league.name },
    } : null,
  }
}
