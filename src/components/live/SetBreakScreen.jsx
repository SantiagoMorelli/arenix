import { useEffect, useState } from 'react'
import { Undo2, ArrowLeftRight, Volleyball } from 'lucide-react'
import { ChoicePair, ServeIcon } from './LiveSetupParts'
import { teamServeOrder, switchEveryFor } from '../../hooks/liveGame/serveRotation'

const KICKER = 'text-[12px] font-semibold tracking-[0.08em] uppercase'
const INLINE_ICON = 'inline-block shrink-0 align-[-0.2em]'
const BREAK_SECONDS = 60

/** Seconds left of the 1-minute break; runs by itself and never blocks. */
function useBreakClock(startedAt) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const elapsed = Math.max(0, Math.floor((now - (startedAt || now)) / 1000))
  return Math.max(0, BREAK_SECONDS - elapsed)
}

/**
 * The break between sets of a best-of-3 match (LiveScoreboard shows it while
 * `live.betweenSets` is set). The set that just ended is already saved.
 *
 *   - the set's score, who won it and the sets so far, big;
 *   - the next set: who serves first (proposed by the rules, "Change" to fix
 *     it; picked by the referee before the deciding set, a new toss) and the
 *     sides (where the teams finished, "Switch" if they change);
 *   - a 1-minute break clock that runs by itself and never blocks;
 *   - "Undo set point" for a mis-tapped set point, and "Start set N";
 *   - before set 2 only, "Finish with 1 set" when the teams don't play on.
 *
 * `T1` / `T2` are the team colours (Team 1 orange, Team 2 teal), `C` the
 * screen's colour (orange in tournaments, cyan in free play).
 */
export default function SetBreakScreen({ live, t1Name, t2Name, T1, T2, C }) {
  const { betweenSets } = live
  const left = useBreakClock(betweenSets?.startedAt)
  if (!betweenSets) return null

  const nextSet = betweenSets.nextSetNum
  const lastSet = live.sets[live.sets.length - 1] || { winner: 1, s1: 0, s2: 0 }
  const totalSets = live.setsPerMatch
  const deciding = totalSets > 1 && nextSet >= totalSets
  const nextPointsToWin = deciding ? 15 : 21
  const every = switchEveryFor(nextPointsToWin)

  const nameOf = (n) => (n === 1 ? t1Name : t2Name)
  const toneOf = (n) => (n === 1 ? T1 : T2)
  const leftNum = live.side.t1 === 'left' ? 1 : 2
  const rightNum = leftNum === 1 ? 2 : 1
  const scoreOf = (n) => (n === 1 ? lastSet.s1 : lastSet.s2)
  const setsOf = (n) => live.sets.filter(s => s.winner === n).length

  const serveTeam = live.pauseServeTeam
  const firstServer = serveTeam
    ? live.playerName(teamServeOrder(live.serveRotation, serveTeam)[0])
    : null
  const prevFirst = (live.log || []).find(e => e && e.setNum === nextSet - 1 && e.serverTeam)?.serverTeam

  const clock = left > 0 ? `0:${String(left).padStart(2, '0')}` : 'over'

  return (
    <div className="fixed inset-0 z-50 desk-offset bg-bg text-text flex flex-col px-5 pt-[max(40px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] lg:justify-center">
      <div className="flex-1 flex flex-col max-w-[440px] w-full mx-auto lg:flex-initial">
        {/* Undo a mis-tapped set point · break clock */}
        {live.pendingUndo ? (
          <div className="bg-error text-white rounded-[16px] pl-4 pr-1.5 py-1.5 flex items-center gap-2">
            <span className="flex-1 min-w-0 text-[16px] font-bold leading-tight">Undo set point?</span>
            <button type="button" onClick={live.cancelUndo} className="shrink-0 whitespace-nowrap h-11 px-3.5 rounded-full bg-transparent border-0 text-white text-[15px] font-semibold cursor-pointer hover:opacity-85">Cancel</button>
            <button type="button" onClick={live.confirmUndo} className="shrink-0 whitespace-nowrap h-11 px-5 rounded-full bg-white text-error text-[15px] font-bold border-0 cursor-pointer hover:opacity-90">Yes, undo</button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 min-h-11">
            {live.history.length > 0 ? (
              <button
                type="button"
                onClick={live.requestUndo}
                className="h-11 px-1 -ml-1 bg-transparent border-0 cursor-pointer text-[15px] font-semibold text-dim inline-flex items-center gap-1.5 hover:text-text"
              >
                <Undo2 size={18} className="shrink-0" /> Undo set point
              </button>
            ) : <span />}
            <span className={`${KICKER} h-8 px-3 rounded-full bg-surface text-dim inline-flex items-center gap-1.5`} aria-label={left > 0 ? `Break, ${left} seconds left` : 'Break over'}>
              Break <span className="text-text">{clock}</span>
            </span>
          </div>
        )}

        {/* The set that just ended */}
        <div className="text-center mt-4">
          <span className={`${KICKER} text-dim`}>Set {nextSet - 1} · saved</span>
          <div className="font-display leading-none text-[96px] mt-1 lg:text-[120px]">
            <span className={toneOf(leftNum).text}>{scoreOf(leftNum)}</span>
            <span className="text-dim px-2.5">–</span>
            <span className={toneOf(rightNum).text}>{scoreOf(rightNum)}</span>
          </div>
          <div className="text-[17px] font-bold mt-1 truncate">{nameOf(lastSet.winner)} win set {nextSet - 1}</div>
          <div className="inline-flex items-center gap-2.5 mt-3 h-9 px-4 rounded-full bg-surface" aria-label={`Sets ${setsOf(leftNum)} to ${setsOf(rightNum)}, best of ${totalSets}`}>
            <span className={`font-display text-[24px] leading-none ${toneOf(leftNum).text}`}>{setsOf(leftNum)}</span>
            <span className={`${KICKER} text-dim`}>Sets · best of {totalSets}</span>
            <span className={`font-display text-[24px] leading-none ${toneOf(rightNum).text}`}>{setsOf(rightNum)}</span>
          </div>
        </div>

        {/* The next set */}
        <div className="mt-7 flex items-baseline justify-between gap-3">
          <h1 className="m-0 font-display font-normal text-[34px] leading-none">Set {nextSet}</h1>
          <span className="text-[14px] text-dim">First to {nextPointsToWin} · switch every {every}</span>
        </div>

        <div className="mt-3 flex flex-col gap-2.5">
          {deciding ? (
            <div className="bg-surface rounded-[18px] px-4 py-3.5">
              <span className={`${KICKER} text-dim`}>Who serves first? · new toss</span>
              <div className="mt-2">
                <ChoicePair
                  stack
                  selected={serveTeam}
                  onSelect={live.setPauseServeTeam}
                  options={[
                    { key: leftNum, teamNum: leftNum, label: nameOf(leftNum), icon: <ServeIcon /> },
                    { key: rightNum, teamNum: rightNum, label: nameOf(rightNum), icon: <ServeIcon /> },
                  ]}
                />
              </div>
            </div>
          ) : (
            <div className="bg-surface rounded-[18px] pl-4 pr-2.5 py-3.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <span className={`${KICKER} text-dim`}>Serves first</span>
                <div className={`text-[17px] font-bold mt-0.5 truncate ${serveTeam ? toneOf(serveTeam).text : 'text-dim'}`}>
                  <Volleyball size={17} className={`${INLINE_ICON} mr-1.5`} />
                  {serveTeam ? `${nameOf(serveTeam)} · ${firstServer}` : 'Pick a team'}
                </div>
                {prevFirst && (
                  <div className="text-[13px] text-dim mt-0.5 truncate">{nameOf(prevFirst)} served first in set {nextSet - 1}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => live.setPauseServeTeam(serveTeam === 1 ? 2 : 1)}
                className="shrink-0 h-11 px-4 rounded-full bg-alt text-text text-[15px] font-bold border-0 cursor-pointer hover:opacity-85"
              >
                Change
              </button>
            </div>
          )}

          <div className="bg-surface rounded-[18px] pl-4 pr-2.5 py-3.5 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <span className={`${KICKER} text-dim`}>Sides</span>
              <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                <span className={`rounded-[10px] px-2 py-1.5 text-[14px] font-bold truncate ${toneOf(leftNum).bg10} ${toneOf(leftNum).text}`}>{nameOf(leftNum)}</span>
                <span className={`rounded-[10px] px-2 py-1.5 text-[14px] font-bold truncate ${toneOf(rightNum).bg10} ${toneOf(rightNum).text}`}>{nameOf(rightNum)}</span>
              </div>
              <div className="text-[13px] text-dim mt-1">Left · Right</div>
            </div>
            <button
              type="button"
              onClick={live.pauseSwitchSides}
              className="shrink-0 h-11 px-4 rounded-full bg-alt text-text text-[15px] font-bold border-0 cursor-pointer flex items-center gap-1.5 hover:opacity-85"
            >
              <ArrowLeftRight size={16} /> Switch
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-6" />
        {deciding && !serveTeam && (
          <div className="text-[14px] text-dim text-center mb-2.5">Pick who serves first to start</div>
        )}
        <button
          type="button"
          onClick={live.startNextSet}
          disabled={!serveTeam}
          className={`w-full h-16 rounded-[18px] ${C.bg} ${C.on} text-[18px] font-bold border-0 cursor-pointer active:scale-[0.98] transition-transform disabled:bg-surface disabled:text-dim disabled:cursor-not-allowed enabled:hover:opacity-90`}
        >
          Start set {nextSet}
        </button>
        {live.canFinishInOne && (
          <button
            type="button"
            onClick={live.finishInOneSet}
            className="w-full h-12 mt-1.5 bg-transparent border-0 cursor-pointer text-[15px] font-semibold text-dim hover:text-text active:opacity-70"
          >
            Finish with 1 set
          </button>
        )}
      </div>
    </div>
  )
}
