import { GroupCard, Row } from '../mixto/MixtoParts'

/**
 * Closed tournament, signed-in player who played in it: one line above the
 * tabs that opens Stats with their own sheet in Final standings. The parent
 * decides when it shows (see lib/myPerformance).
 */
export default function MyPerformancePrompt({ onOpen, className = 'mx-4 mb-6' }) {
  return (
    <GroupCard className={className}>
      <Row
        label="Your performance"
        sublabel="Your points, errors and serving in this tournament"
        onClick={onOpen}
      />
    </GroupCard>
  )
}
