/**
 * League settings, for admins: people who said "that's me" for a player
 * without an account. Accept links the player to their account (their
 * matches and stats show for them); Reject leaves the player as it was.
 * Shows nothing when there are no open requests, or before the
 * player_claims SQL is applied.
 */
import { useEffect, useState } from 'react'
import { useToast } from '../../contexts/ToastContext'
import { MarcadorTitle } from '../Marcador'
import { GroupCard, Row, Sheet, BigButton } from '../mixto/MixtoParts'
import { getPendingClaims, decideClaim } from '../../services/playerClaimService'

export default function PlayerRequestsCard({ league, refetch }) {
  const { showError, showSuccess } = useToast()
  const [claims, setClaims] = useState([])
  const [open, setOpen]     = useState(null) // claim being decided
  const [busy, setBusy]     = useState(false)
  const [reload, setReload] = useState(0)
  const leagueId = league?.id

  useEffect(() => {
    if (!leagueId) return
    let alive = true
    getPendingClaims(leagueId)
      .then(res => { if (alive) setClaims(res.claims) })
      .catch(() => { if (alive) setClaims([]) })
    return () => { alive = false }
  }, [leagueId, reload])

  const players = new Map((league?.players || []).map(p => [p.id, p]))
  const rows = claims.filter(c => players.has(c.playerId))
  if (rows.length === 0) return null

  async function decide(accept) {
    if (!open) return
    setBusy(true)
    try {
      await decideClaim(open.id, accept)
      const who = open.fullName || 'They'
      const player = players.get(open.playerId)?.name || 'that player'
      showSuccess(accept ? `${who} is now ${player}` : 'Request turned down')
      setOpen(null)
      setReload(n => n + 1)
      await refetch?.()
    } catch (err) {
      showError(err)
    } finally {
      setBusy(false)
    }
  }

  const openPlayer = open ? players.get(open.playerId) : null

  return (
    <section className="mb-6">
      <MarcadorTitle>Player requests · {rows.length}</MarcadorTitle>
      <GroupCard>
        {rows.map(c => (
          <Row
            key={c.id}
            label={`${c.fullName || 'Someone'} says they're ${players.get(c.playerId).name}`}
            sublabel="Tap to accept or reject"
            onClick={() => setOpen(c)}
          />
        ))}
      </GroupCard>

      <Sheet open={!!open} title={openPlayer ? `Is this ${openPlayer.name}?` : ''} onClose={() => !busy && setOpen(null)}>
        <p className="m-0 mb-5 text-[15px] text-dim leading-relaxed">
          {open?.fullName || 'This person'} says they&apos;re {openPlayer?.name}. If you accept,
          {` ${openPlayer?.name}`}&apos;s matches and stats show on their account.
        </p>
        <div className="flex flex-col gap-2">
          <BigButton onClick={() => decide(true)} disabled={busy}>{busy ? 'Saving…' : 'Accept'}</BigButton>
          <BigButton variant="soft" tone="error" onClick={() => decide(false)} disabled={busy}>Reject</BigButton>
        </div>
      </Sheet>
    </section>
  )
}
