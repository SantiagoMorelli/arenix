import { useNavigate } from 'react-router-dom'
import { Crown, Trophy, Zap } from 'lucide-react'
import SectionTitle from '../tournament/SectionTitle'

/**
 * Champions, kept to a glance: the reigning champions, who has the most
 * titles and the biggest upset (lowest chance a winner had by ELO). Each
 * opens its detail with a tap: the tournament or the player's sheet.
 */
export default function HallOfFame({ league, champions, upsets, onSelectPlayer }) {
  const navigate = useNavigate()
  const { reigning, titles = [] } = champions || {}
  const top    = titles[0]
  const tied   = titles.filter(t => t.titles === top?.titles)
  const upset  = upsets?.[0]
  if (!reigning && !top && !upset) return null
  const openTournament = (tid) => navigate(`/league/${league.id}/tournament/${tid}`)

  return (
    <>
      <SectionTitle>Champions</SectionTitle>

      {reigning && (
        <button
          type="button"
          onClick={() => openTournament(reigning.tournamentId)}
          className="w-full text-left bg-accent/10 rounded-[18px] border-0 p-4 mb-2.5 flex items-center gap-3 cursor-pointer active:opacity-80 transition-opacity"
        >
          <span className="w-11 h-11 rounded-full bg-accent text-white flex items-center justify-center flex-shrink-0">
            <Crown size={22} />
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-dim">Reigning champions · {reigning.tournamentName}</div>
            <div className="text-[16px] font-bold text-text leading-snug">{reigning.playerNames}</div>
          </div>
        </button>
      )}

      {(top || upset) && (
        <div className="grid grid-cols-2 gap-2.5 mb-6">
          {top && (
            <button
              type="button"
              onClick={() => onSelectPlayer(top.playerId)}
              className="text-left bg-surface rounded-[18px] border-0 p-4 flex flex-col gap-1 cursor-pointer hover:bg-alt transition-colors"
            >
              <span className="flex items-center gap-1.5 text-[13px] font-medium text-dim"><Trophy size={14} className="text-accent" />Most titles</span>
              <span className="font-display text-[28px] leading-none text-accent">{top.titles}</span>
              <span className="text-[13px] text-text font-semibold leading-snug">
                {tied.length > 2 ? `${tied[0].name} +${tied.length - 1}` : tied.map(t => t.name).join(' & ')}
              </span>
            </button>
          )}
          {upset && (
            <button
              type="button"
              onClick={() => openTournament(upset.tournamentId)}
              className="text-left bg-surface rounded-[18px] border-0 p-4 flex flex-col gap-1 cursor-pointer hover:bg-alt transition-colors"
            >
              <span className="flex items-center gap-1.5 text-[13px] font-medium text-dim"><Zap size={14} className="text-accent" />Biggest upset</span>
              <span className="font-display text-[28px] leading-none text-accent">{Math.round(upset.winnerChance * 100)}%</span>
              <span className="text-[13px] text-text font-semibold leading-snug">{upset.winnerLabel}</span>
              <span className="text-[12px] text-dim leading-tight">beat {upset.loserLabel}</span>
            </button>
          )}
        </div>
      )}
    </>
  )
}
