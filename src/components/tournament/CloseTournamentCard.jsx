import { BigButton } from '../mixto/MixtoParts'
import { MarcadorLabel } from '../Marcador'
import { readyToClose } from '../../lib/tournament'

/**
 * CloseTournamentCard — admin-only prompt at the top of a running tournament
 * once its final (or, without a knockout, its last match) is played. The
 * button runs the same close as the ⋯ menu, with its confirmation.
 */
export default function CloseTournamentCard({ tournament, onClose, closing = false }) {
  const { ready, thirdPending } = readyToClose(tournament)
  if (!ready) return null

  return (
    <div className="mx-4 mb-6 bg-surface rounded-[18px] px-4 pt-3.5 pb-4 flex flex-col gap-1">
      <MarcadorLabel className="text-accent">Final played</MarcadorLabel>
      <span className="font-display text-[28px] leading-none text-text">Close the tournament</span>
      <span className="text-[14px] text-dim mb-2">
        {thirdPending
          ? "The 3rd-place match isn't played yet. Close now, or play it first."
          : 'Crowns the champion and updates everyone’s Elo.'}
      </span>
      <BigButton onClick={onClose} disabled={closing}>
        {closing ? 'Closing…' : 'Close tournament'}
      </BigButton>
    </div>
  )
}
