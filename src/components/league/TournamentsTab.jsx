import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { getPodiumTeams } from '../../lib/leagueInsights'
import { describeTeam } from '../../lib/teamDisplay'
import { MarcadorTitle, MarcadorEmpty } from '../Marcador'
import { LiveMark } from '../home/HomeParts'

/** "Sat 21 Nov" (with the year when it isn't this year). */
function formatDate(val) {
  if (!val) return ''
  let d
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, day] = val.split('-')
    d = new Date(y, m - 1, day)
  } else {
    d = new Date(val)
  }
  if (Number.isNaN(d.getTime())) return ''
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  })
}

function isLive(t) {
  return t.status !== 'completed' && ['group', 'knockout', 'freeplay'].includes(t.phase)
}

const PLACE = { 1: 'Champion', 2: '2nd', 3: '3rd' }

/** live | next | done — the kind of row a tournament gets. */
function tournamentKind(t) {
  if (t.status === 'completed') return 'done'
  return isLive(t) ? 'live' : 'next'
}

/**
 * One tournament as a row: the green ● Live mark when it is being played,
 * the date and number of teams, the name in Bebas and, once finished, who
 * won (and where the signed-in player finished, when on the podium). Used in
 * the tournaments list and, inside its own card, on top of the league.
 */
export function TournamentRow({ tournament: t, players = [], myPlayerId = null, onClick, divider = false }) {
  const kind  = tournamentKind(t)
  const date  = formatDate(t.date)
  const teams = (t.teams || []).length
  let champs = null
  let myPlace = null
  if (kind === 'done') {
    const podium = getPodiumTeams(t)
    const champTeam = (t.teams || []).find(tm => tm.id === podium?.firstTeamId)
    if (champTeam) {
      // A team of 3+ goes by its name; add its players so the league knows who.
      const d = describeTeam(champTeam, players)
      champs = d.labelled ? `${d.title} · ${d.subtitle}` : d.title
    }
    if (myPlayerId && podium) {
      const ids = [podium.firstTeamId, podium.secondTeamId, podium.thirdTeamId]
      const idx = ids.findIndex(id => (t.teams || []).find(tm => tm.id === id)?.players?.includes(myPlayerId))
      if (idx >= 0) myPlace = PLACE[idx + 1]
    }
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 py-3 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${divider ? 'border-b border-line' : ''}`}
    >
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="flex items-center gap-2 min-w-0">
          {kind === 'live' && <LiveMark />}
          <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim truncate">
            {[date, teams ? `${teams} teams` : null].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="font-display text-[26px] leading-none text-text truncate">{t.name}</span>
        {champs && (
          <span className="text-[14px] text-dim truncate">
            <span className="font-semibold text-text">{champs}</span> won
          </span>
        )}
      </span>
      {myPlace && (
        <span className="shrink-0 text-[12px] font-bold text-accent bg-accent/10 px-2.5 py-1 rounded-full">
          You: {myPlace}
        </span>
      )}
      <ChevronRight size={20} className="text-dim shrink-0" />
    </button>
  )
}

/**
 * Tournaments list in the Marcador style: one card per section, one row per
 * tournament with its date, name and champions. When the signed-in player
 * made the podium, the row says where they finished. Tap opens it. The
 * section title already says live / coming up, so rows don't repeat it.
 * `hideLive` leaves out the live section when the screen already shows it.
 */
export default function TournamentsTab({ league, isAdmin, isGuest, currentUserId, hideLive = false }) {
  const navigate    = useNavigate()
  const tournaments = [...(league.tournaments || [])].reverse()
  const players     = league.players || []
  const canCreate   = isAdmin && !isGuest
  const myPlayerId  = !isGuest && currentUserId ? players.find(p => p.userId === currentUserId)?.id : null

  const live      = tournaments.filter(isLive)
  const upcoming  = tournaments.filter(t => t.status !== 'completed' && !isLive(t))
  const completed = tournaments.filter(t => t.status === 'completed')

  const goTo = (t) => navigate(`/league/${league.id}/tournament/${t.id}`)

  const row = (t, i, list) => (
    <TournamentRow
      key={t.id}
      tournament={t}
      players={players}
      myPlayerId={myPlayerId}
      onClick={() => goTo(t)}
      divider={i < list.length - 1}
    />
  )

  const section = (title, list) => list.length > 0 && (
    <section className="mb-6">
      <MarcadorTitle aside={list.length > 1 ? `${list.length}` : null}>{title}</MarcadorTitle>
      <div className="bg-surface rounded-[18px] px-4">
        {list.map((t, i) => row(t, i, list))}
      </div>
    </section>
  )

  return (
    <>
      {canCreate && (
        <button
          type="button"
          onClick={() => navigate(`/league/${league.id}/tournament/new`)}
          className="w-full h-12 mb-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer active:opacity-90 transition-opacity"
        >
          New tournament
        </button>
      )}

      {tournaments.length === 0 && (
        <MarcadorEmpty
          title="No tournaments yet"
          text={canCreate ? 'Tap New tournament to set up the first one.' : 'They show up here once an admin sets one up.'}
        />
      )}

      {!hideLive && section('Live now', live)}
      {section('Coming up', upcoming)}
      {section('Played', completed)}
    </>
  )
}
