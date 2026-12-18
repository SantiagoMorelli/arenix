/**
 * LiveMatchSetup — the pre-match phase of a live match, kept to one screen.
 *
 * Top bar: title and the sets chip (opens the choice for this match only).
 * Then the serving order (one row of numbered chips per team; "Reorder" = tap
 * the players in order), two small rows for who serves first and the side,
 * and the rotation toggle (teams of 3 or more). Pure UI
 * over the `live` game state: it holds no data source of its own, so the same
 * screen serves both league matches and device-only local tournaments.
 *
 * `onPersistServeOrder` is how the two differ. League matches save the chosen
 * order back to Supabase as a team default; local tournaments write it to
 * IndexedDB. It is fire-and-forget either way — a failure must never block the
 * start of a match — and defaults to a no-op so the caller can opt out.
 */
import { useState } from 'react'
import {
  SetupShell, ServeOrderPicker, SetsChip, SetsPanel, SegmentRow,
  RotateRow, BatteryTip, StartButton, QuietButton, QrIcon,
} from './live/LiveSetupParts'
import { describeTeamById, teamLine } from '../lib/teamDisplay'
import { useTeamNumbers } from '../contexts/TeamNumbersContext'

const REMINDER_KEY = 'bv_battery_reminder_seen'

export default function LiveMatchSetup({
  live,
  tournament,
  onBack,
  onScanQR,
  onPersistServeOrder = () => {},
  enableQR = true,
}) {
  const [setsOpen, setSetsOpen] = useState(false)
  const [reminderSeen, setReminderSeen] = useState(
    () => !!localStorage.getItem(REMINDER_KEY)
  )

  const dismissReminder = () => {
    localStorage.setItem(REMINDER_KEY, '1')
    setReminderSeen(true)
  }
  // Teams as everywhere (lib/teamDisplay): a pair by its players' names,
  // a team of 3+ by its own name ("Team 4") with the players under it. A
  // pair gets "· Team 4" too when this phone turned team numbers on.
  const { show: showNumbers } = useTeamNumbers()
  const nameOf = (pid) => live.playerName(pid)
  const t1Info = describeTeamById(tournament.teams, live.team1Id, [], { nameOf })
  const t2Info = describeTeamById(tournament.teams, live.team2Id, [], { nameOf })
  const t1Name = teamLine(t1Info, showNumbers)
  const t2Name = teamLine(t2Info, showNumbers)

  const handleSetSide = (sideStr) => {
    // The serving team's side is what the user picks.
    // t1InitialSide always tracks Team 1's side for the scoring engine.
    if (live.firstServingTeam === 2) {
      const t1Side = sideStr === 'left' ? 'right' : 'left'
      live.setT1InitialSide(t1Side)
      live.setSide({ t1: t1Side, t2: sideStr })
    } else {
      live.setT1InitialSide(sideStr)
      live.setSide({ t1: sideStr, t2: sideStr === 'left' ? 'right' : 'left' })
    }
  }

  // Derive which side the serving team is on (for button highlight)
  const servingTeamSide = live.firstServingTeam === 2
    ? (live.t1InitialSide === 'left' ? 'right' : live.t1InitialSide === 'right' ? 'left' : null)
    : live.t1InitialSide

  const canStart = live.t1ServeOrder?.length > 0 && live.t2ServeOrder?.length > 0
    && live.firstServingTeam != null && live.t1InitialSide != null

  const servingName = live.firstServingTeam === 1 ? t1Name : t2Name
  const tournamentSets = tournament.setsPerMatch || 1
  const startMatch = () => {
    live.setPointsToWin(21)
    live.startGame()
    // Silently persist serve orders as team defaults for next time
    onPersistServeOrder(live.team1Id, live.t1ServeOrder)
    onPersistServeOrder(live.team2Id, live.t2ServeOrder)
  }

  return (
    <SetupShell
      compact
      onBack={onBack}
      title="Match setup"
      action={(
        <SetsChip
          value={live.setsPerMatch}
          tournamentValue={tournamentSets}
          open={setsOpen}
          onToggle={() => setSetsOpen(o => !o)}
        />
      )}
      bottom={(
        <>
          <StartButton onClick={startMatch} disabled={!canStart} />
          {enableQR && (
            <QuietButton onClick={onScanQR}><QrIcon /> Resume from a QR</QuietButton>
          )}
        </>
      )}
    >
      {/* Sets for this match, only while the chip is open */}
      {setsOpen && (
        <SetsPanel
          value={live.setsPerMatch}
          tournamentValue={tournamentSets}
          onChange={(n) => live.setSetsOverride(n === tournamentSets ? null : n)}
          onDone={() => setSetsOpen(false)}
        />
      )}

      {/* One-time battery reminder */}
      {!reminderSeen && <BatteryTip onDismiss={dismissReminder} />}

      {/* Serving order: saved from last time, so most matches need no tap */}
      <div>
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-2 px-1">Serving order</div>
        <div className="flex flex-col gap-2 md:flex-row md:gap-3">
          <ServeOrderPicker
            teamNum={1}
            teamName={t1Name}
            order={live.t1ServeOrder}
            playerName={live.playerName}
            onChange={live.setT1ServeOrder}
          />
          <ServeOrderPicker
            teamNum={2}
            teamName={t2Name}
            order={live.t2ServeOrder}
            playerName={live.playerName}
            onChange={live.setT2ServeOrder}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <SegmentRow
          label="Serves first"
          selected={live.firstServingTeam}
          onSelect={(n) => { live.setFirstServingTeam(n); live.setT1InitialSide(null) }}
          options={[
            { key: 1, teamNum: 1, label: t1Name },
            { key: 2, teamNum: 2, label: t2Name },
          ]}
        />
        {/* The serving team's side; greyed out until a serving team is picked */}
        <SegmentRow
          label="Starts on"
          sub={live.firstServingTeam != null ? servingName : null}
          subTeamNum={live.firstServingTeam}
          disabled={live.firstServingTeam == null}
          selected={servingTeamSide}
          onSelect={handleSetSide}
          options={[
            { key: 'left', teamNum: live.firstServingTeam, label: 'Left' },
            { key: 'right', teamNum: live.firstServingTeam, label: 'Right' },
          ]}
        />
      </div>

      {/* Rotate on first point (teams of 3 or more) */}
      {(live.t1ServeOrder?.length >= 3 || live.t2ServeOrder?.length >= 3) && (
        <RotateRow compact on={live.rotateOnFirstPoint} onChange={live.setRotateOnFirstPoint} />
      )}
    </SetupShell>
  )
}
