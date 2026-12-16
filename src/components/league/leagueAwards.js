/** League award definitions, shared by LeagueLeaders and LeagueStats. */
import {
  Trophy, Target, Zap, Shield, Hand, Send, Medal,
} from 'lucide-react'
import { AWARD_TAGLINES } from '../stats/awardCopy'

// Same award identities as the tournament stats screen so players recognize
// them, but ranked over every tournament in the league (completed and live).
// A card only shows once its leader reaches this many (see TournamentAwards).
export const MIN_TO_SHOW = 3

export const LEAGUE_AWARDS = [
  { id: 'top-scorer',       title: 'Top Scorer',            Icon: Trophy, statKey: 'points',      valueLabel: 'pts',
    tagline: AWARD_TAGLINES['top-scorer'] },
  { id: 'spike-machine',    title: 'Spike Machine',         Icon: Zap,    statKey: 'spikes',      valueLabel: 'spikes',
    tagline: AWARD_TAGLINES['spike-machine'] },
  { id: 'ace-king',         title: 'Ace King',              Icon: Target, statKey: 'aces',        valueLabel: 'aces',
    tagline: AWARD_TAGLINES['ace-king'] },
  { id: 'block-master',     title: 'Block Master',          Icon: Shield, statKey: 'blocks',      valueLabel: 'blocks',
    tagline: AWARD_TAGLINES['block-master'] },
  { id: 'tip-master',       title: 'Tip Master',            Icon: Hand,   statKey: 'tips',        valueLabel: 'tips',
    tagline: AWARD_TAGLINES['tip-master'] },
  { id: 'efficient-server', title: 'Most Efficient Server', Icon: Send,   statKey: 'serveWinPct', valueLabel: '%',
    tagline: AWARD_TAGLINES['efficient-server'], minToShow: 0,
    minThreshold: 10, gateKey: 'serves', secondaryKey: 'serves', secondaryLabel: 'serves' },
  { id: 'mvp-race',         title: 'MVP Race',              Icon: Medal,  statKey: 'net',         valueLabel: 'net pts',
    tagline: AWARD_TAGLINES['mvp-race'], minToShow: 1 },
]
