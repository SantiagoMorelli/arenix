import { BigButton } from '../mixto/MixtoParts'
import { MarcadorLabel } from '../Marcador'
import { readyToAdvance } from '../../lib/tournament'

/**
 * AdvanceStageCard — admin prompt at the top of a running tournament, above
 * the tabs (like Ready to close), once every group match (or, in a round
 * robin, every match) is played and the knockout or final isn't made yet.
 * It stands apart from the tabs, so it shows whichever tab is open.
 */
export default function AdvanceStageCard({ tournament, onAdvance, advancing = false }) {
  if (!readyToAdvance(tournament)) return null
  const groups = (tournament.groups || []).length > 0

  return (
    <div className="mx-4 mb-6 bg-surface rounded-[18px] px-4 pt-3.5 pb-4 flex flex-col gap-1">
      <MarcadorLabel className="text-dim">{groups ? 'All group matches played' : 'All matches played'}</MarcadorLabel>
      <span className="font-display text-[28px] leading-none text-text">
        {groups ? 'Ready for the knockout' : 'Ready for the final'}
      </span>
      <span className="text-[14px] text-dim mb-2">
        {groups ? 'The top 2 of each group go through.' : '1st and 2nd play the final.'}
      </span>
      <BigButton onClick={onAdvance} disabled={advancing}>
        {advancing ? 'Generating…' : groups ? 'Generate knockout' : 'Generate final (1st vs 2nd)'}
      </BigButton>
    </div>
  )
}
