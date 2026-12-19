import { BigButton } from '../mixto/MixtoParts'
import { MarcadorLabel } from '../Marcador'
import { readyToClose } from '../../lib/tournament'

/**
 * CloseTournamentCard — admin-only prompt at the top of a running tournament
 * once its final (or, without a knockout, its last match) is played, and on
 * a finished tournament whose Elo isn't done yet. The button runs the same
 * close as the ⋯ menu, with its confirmation.
 */
export default function CloseTournamentCard({ tournament, onClose, closing = false }) {
  const { ready, thirdPending } = readyToClose(tournament)
  // A final saved from "Enter score" already marks the tournament finished,
  // but its Elo still waits for this close.
  const eloPending = tournament?.status === 'completed' && !tournament.elo_processed
  if (!ready && !eloPending) return null

  return (
    <div className="mx-4 mb-6 bg-surface rounded-[18px] px-4 pt-3.5 pb-4 flex flex-col gap-1">
      <MarcadorLabel className="text-dim">{eloPending ? 'Final played' : thirdPending ? 'Final played' : 'All matches played'}</MarcadorLabel>
      <span className="font-display text-[28px] leading-none text-text">Ready to close</span>
      <span className="text-[14px] text-dim mb-2">
        {eloPending
          ? 'Closing updates everyone’s Elo.'
          : thirdPending
            ? 'The 3rd-place match isn’t played yet. Play it first, or close now.'
            : 'Closing crowns the champion and updates everyone’s Elo.'}
      </span>
      <BigButton onClick={onClose} disabled={closing}>
        {closing ? 'Closing…' : 'Close tournament'}
      </BigButton>
    </div>
  )
}
