/**
 * LiveMatchSetup — the pre-match phase of a live match.
 *
 * Sets for this match (one small line, "Change" opens the choice), serving
 * order (numbered chips; "Reorder" = tap the players in order), who serves
 * first, sides, and the rotation toggle (teams of 3 or more). Pure UI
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
  SetupShell, TeamsLine, SetupSection, ServeOrderPicker, SetsLine, ChoicePair, ServeIcon,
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
  // Under the name in the serving-order card: the players of a team of 3+.
  const subOf = (d) => (d.labelled ? d.subtitle : null)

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
      onBack={onBack}
      title="Match setup"
      subtitle={<TeamsLine t1Name={t1Name} t2Name={t2Name} />}
      bottom={(
        <>
          <StartButton onClick={startMatch} disabled={!canStart} />
          {enableQR && (
            <QuietButton onClick={onScanQR}><QrIcon /> Resume from a QR</QuietButton>
          )}
        </>
      )}
    >
      {/* One-time battery reminder */}
      {!reminderSeen && <BatteryTip onDismiss={dismissReminder} />}

      {/* Sets for this match: one small line; "Change" opens the choice */}
      <SetsLine
        value={live.setsPerMatch}
        tournamentValue={tournamentSets}
        onChange={(n) => live.setSetsOverride(n === tournamentSets ? null : n)}
      />

      <SetupSection step={1} title="Serving order" hint="Saved from last time. Tap Reorder only if it changed.">
        <div className="flex flex-col gap-2 md:flex-row md:gap-3">
          <ServeOrderPicker
            teamNum={1}
            teamName={t1Name}
            subtitle={subOf(t1Info)}
            order={live.t1ServeOrder}
            playerName={live.playerName}
            onChange={live.setT1ServeOrder}
          />
          <ServeOrderPicker
            teamNum={2}
            teamName={t2Name}
            subtitle={subOf(t2Info)}
            order={live.t2ServeOrder}
            playerName={live.playerName}
            onChange={live.setT2ServeOrder}
          />
        </div>
      </SetupSection>

      <SetupSection step={2} title="Who serves first?" done={live.firstServingTeam != null}>
        <ChoicePair
          stack
          selected={live.firstServingTeam}
          onSelect={(n) => { live.setFirstServingTeam(n); live.setT1InitialSide(null) }}
          options={[
            { key: 1, teamNum: 1, label: t1Name, icon: <ServeIcon /> },
            { key: 2, teamNum: 2, label: t2Name, icon: <ServeIcon /> },
          ]}
        />
      </SetupSection>

      {/* Sides — only shown after a serving team is chosen */}
      {live.firstServingTeam != null && (
        <SetupSection step={3} title={`${servingName} starts on the…`} done={live.t1InitialSide != null}>
          <ChoicePair
            selected={servingTeamSide}
            onSelect={handleSetSide}
            options={[
              { key: 'left', teamNum: live.firstServingTeam, label: 'Left side' },
              { key: 'right', teamNum: live.firstServingTeam, label: 'Right side' },
            ]}
          />
        </SetupSection>
      )}

      {/* Rotate on first point (teams of 3 or more) */}
      {(live.t1ServeOrder?.length >= 3 || live.t2ServeOrder?.length >= 3) && (
        <RotateRow on={live.rotateOnFirstPoint} onChange={live.setRotateOnFirstPoint} />
      )}
    </SetupShell>
  )
}
