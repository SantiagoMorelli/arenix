import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Check } from 'lucide-react'
import { useLeague } from '../hooks/useLeague'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { createTournament, updateTournamentScoringConfig, getTournamentsLeft, isTournamentLimitError } from '../services/tournamentService'
import { addPlayer } from '../services/playerService'
import { uid, levelOf, generateRoundRobinSchedule, nameMatches } from '../lib/utils'
import {
  buildTeamGroups,
  formatDateDisplay, shortName, genderLabel, getValidGroupOptions, buildPreviewGroups,
} from '../lib/teamBuilder'
import { isDefaultTeamName } from '../lib/tournament'
import { useToast } from '../contexts/ToastContext'
import AddPlayerSheet from '../components/AddPlayerSheet'
import { Skeleton } from '../components/ScreenSkeleton'
import ScoringLevelSelect from '../components/ScoringLevelSelect'
import { ensureTournamentFoldersInBackground } from '../services/driveService'
import { DESK_NARROW } from '../lib/desktop'
import { MarcadorTitle, MarcadorList, MarcadorExpandRow, MarcadorPills, MarcadorEmpty } from '../components/Marcador'

// From md up the wizard is a centred reading column. Header rows already carry
// px-4, so they take DESK_NARROW as is; blocks inside the padded body and
// footer add the same inner padding so all three line up.
const WIZ_COL = `${DESK_NARROW} md:px-4 lg:px-0`

const FORMAT_OPTIONS = [
  { id: 'group',    label: 'Group + Knockout' },
  { id: 'freeplay', label: 'Round-robin'       },
]

// One plain question per step (Marcador: Bebas title, kicker labels, pills).
const STEP_TITLES = ['The basics', 'Who’s playing?', 'Make the teams', 'Pick the format']

const TEAM_SIZES = [
  { v: 2, label: 'Doubles · 2' },
  { v: 3, label: 'Triples · 3' },
  { v: 4, label: 'Quads · 4' },
]

const MATCH_LENGTHS = [
  { v: 1, label: '1 set' },
  { v: 3, label: 'Best of 3' },
]

// Same words as ScoringLevelSelect, for the collapsed row.
const SCORING_NAMES = { 1: 'Basic', 2: 'Players', 3: 'Detailed' }

const PARAM_WORDS = { sex: 'mixed by sex', level: 'even by level' }

/** What "Balance by" will do, in a few plain words. */
function balanceText(params) {
  if (!params.length) return 'Random teams.'
  const [first, second] = params.map(p => PARAM_WORDS[p])
  const line = second ? `${first} first, then ${second}` : first
  return `Teams ${line}.`
}

/** A team's players in one line: "Ana & Bea" for pairs, "Ana, Bea, Caro" for more. */
function playersLine(ids, pool) {
  const names = ids.map(pid => {
    const p = pool.find(x => x.id === pid)
    return p ? shortName(p.displayName || p.nickname || p.name) : null
  }).filter(Boolean)
  return names.join(names.length > 2 ? ', ' : ' & ')
}

/** Loading placeholder in the wizard's layout: kicker, title, fields, button. */
function WizardSkeleton() {
  return (
    <div className="screen bg-bg text-text" role="status" aria-label="Loading">
      <div className={`px-4 pt-1.5 ${DESK_NARROW}`}>
        <Skeleton className="w-7 h-7 my-1.5" rounded="rounded-full" />
        <Skeleton className="h-3 w-44 mt-1" />
        <Skeleton className="h-10 w-52 mt-2" />
        <Skeleton className="h-1 w-full mt-5" rounded="rounded-full" />
        {[0, 1, 2].map(i => (
          <div key={i} className="mt-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-12 w-full mt-2" rounded="rounded-[14px]" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Small uppercase label. */
function Kicker({ children, className = '' }) {
  return (
    <span className={`block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim ${className}`}>{children}</span>
  )
}

/** One option pill; the picked one is orange. */
function Pill({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`h-10 px-4 rounded-full border-0 text-[15px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
        active ? 'bg-accent text-on-accent' : 'bg-surface text-dim'
      } ${disabled ? '' : 'cursor-pointer'}`}
    >
      {children}
    </button>
  )
}

/** Full-width 48px button: orange, or soft (surface with orange words). */
function BigButton({ children, variant = 'solid', className = '', ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`w-full h-12 rounded-[14px] border-0 text-[16px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:opacity-90 transition-opacity ${
        variant === 'soft' ? 'bg-surface text-accent' : 'bg-accent text-on-accent'
      } ${className}`}
    >
      {children}
    </button>
  )
}

export default function TournamentSetupWizard() {
  const navigate  = useNavigate()
  const { id }    = useParams()
  const { showError } = useToast()

  // No quiet refresh on return here: the wizard's form is built from this data.
  const { league, refetch } = useLeague(id, { refreshOnReturn: false })
  const { isAdmin, loading: roleLoading } = useLeagueRole(id)

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  // Free accounts can have 3 tournaments (all their leagues together).
  const [limitReached, setLimitReached] = useState(false)

  useEffect(() => {
    if (roleLoading || !isAdmin) return
    let cancelled = false
    getTournamentsLeft(id).then(left => {
      if (!cancelled && left === 0) setLimitReached(true)
    })
    return () => { cancelled = true }
  }, [id, isAdmin, roleLoading])

  // Step 0 state
  const [name,          setName]          = useState('')
  const [date,          setDate]          = useState(new Date().toISOString().slice(0, 10))
  const [teamSize,      setTeamSize]      = useState(2)
  const [setsPerMatch,  setSetsPerMatch]  = useState(1)
  const [scoringLevel,  setScoringLevel]  = useState(null) // null = inherit from league
  const [pickedPlayers, setPickedPlayers] = useState([])

  // Step 1 state — teams live fully in local state
  const [teams,            setTeams]            = useState([])
  const [teamMode,         setTeamMode]         = useState('auto')
  const [params,           setParams]           = useState([])       // ordered: ['sex','level']
  const [proposedTeams,    setProposedTeams]    = useState([])
  const [pickingForTeamId, setPickingForTeamId] = useState(null)
  const [confirmedAuto,    setConfirmedAuto]    = useState(false)

  const [showAddPlayer, setShowAddPlayer] = useState(false)
  const [addPlayerName, setAddPlayerName] = useState('')  // prefill for New player
  const [addPlayerKey,  setAddPlayerKey]  = useState(0)   // remounts the sheet so the prefill applies
  const [playerSearch,  setPlayerSearch]  = useState('')
  const searchRef = useRef(null)

  // Step 2 state
  const [formatMode,      setFormatMode]      = useState('group')
  const [numGroupsChoice, setNumGroupsChoice] = useState(null)
  const [previewGroups,   setPreviewGroups]   = useState([])
  const [selectedTeamId,  setSelectedTeamId]  = useState(null)

  // ── Derived ──────────────────────────────────────────────────────────────
  const invitedPlayers = useMemo(
    () => (league?.players || []).filter(p => pickedPlayers.includes(p.id)),
    [league?.players, pickedPlayers]
  )

  const availablePlayers = useMemo(
    () => invitedPlayers.filter(p => !teams.some(tm => tm.players.includes(p.id))),
    [invitedPlayers, teams]
  )

  const canContinueFromTeams = teams.length >= 2
  const validGroupOptions      = getValidGroupOptions(teams.length)
  const canGroupStage          = validGroupOptions.length > 0
  const effectiveFormat        = canGroupStage ? formatMode : 'freeplay'
  const selectedGroups         = numGroupsChoice || validGroupOptions[0] || 2

  // ── Group preview — regenerate when step/format/group-count changes ──────
  useEffect(() => {
    if (step === 3 && effectiveFormat === 'group') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- rebuild the group preview when step 3 opens
      setPreviewGroups(buildPreviewGroups(teams, selectedGroups))
      setSelectedTeamId(null)
    }
  }, [step, effectiveFormat, selectedGroups])

  // ── Redirect non-admins (once the role is known, so admins never see a flash) ──
  if (!roleLoading && !isAdmin && league) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2 px-6 text-center">
        <h1 className="m-0 font-display font-normal text-[40px] leading-none">Admins only</h1>
        <p className="m-0 text-[15px] text-dim max-w-[300px]">Only league admins can create tournaments.</p>
        <button
          onClick={() => navigate(`/league/${id}`)}
          className="mt-4 h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer"
        >
          Back to league
        </button>
      </div>
    )
  }

  if (limitReached) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2 px-6 text-center">
        <h1 className="m-0 font-display font-normal text-[40px] leading-none">Tournament limit</h1>
        <p className="m-0 text-[15px] text-dim max-w-[300px]">Free accounts can have up to 3 tournaments. To unlock unlimited tournaments, write to hello@sandnet.app.</p>
        <button
          onClick={() => navigate(`/league/${id}`)}
          className="mt-4 h-12 px-6 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer"
        >
          Back to league
        </button>
      </div>
    )
  }

  // ── Player picking ────────────────────────────────────────────────────────
  const togglePickedPlayer = pid =>
    setPickedPlayers(prev => prev.includes(pid) ? prev.filter(x => x !== pid) : [...prev, pid])

  // While searching, a pick clears the box and keeps the keyboard up so the
  // next name can be typed straight away.
  const pickFromList = pid => {
    togglePickedPlayer(pid)
    if (playerSearch) {
      setPlayerSearch('')
      searchRef.current?.focus()
    }
  }

  // New player starts with whatever is in the search box.
  const openAddPlayer = () => {
    setAddPlayerName(playerSearch.trim())
    setAddPlayerKey(k => k + 1)
    setShowAddPlayer(true)
  }

  // Returns false on failure so AddPlayerSheet stays open with the name typed.
  async function handleAddPlayer({ name, level, sex }) {
    try {
      const newPlayer = await addPlayer(id, { name, level, sex })
      await refetch()
      setPickedPlayers(prev => [...prev, newPlayer.id])
      setPlayerSearch('')
      return true
    } catch (err) {
      showError(err, 'Could not add the player. Try again.')
      return false
    }
  }

  // ── Auto-generate teams ───────────────────────────────────────────────────
  const toggleParam = p => {
    setParams(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])
    setProposedTeams([])
    setConfirmedAuto(false)
  }

  const propose = () => {
    const groups = buildTeamGroups(invitedPlayers, params, teamSize)
    setProposedTeams(groups.map((pIds, i) => ({
      id: uid(), name: `Team ${i + 1}`, players: pIds, wins: 0, losses: 0, points: 0,
    })))
    setTeams([])
    setConfirmedAuto(false)
  }

  const confirmProposed = () => {
    if (!proposedTeams.length) return
    setTeams([...proposedTeams])
    setProposedTeams([])
    setConfirmedAuto(true)
  }

  // ── Manual team creation ──────────────────────────────────────────────────
  const addManualTeam = () =>
    setTeams(prev => [...prev, { id: uid(), name: `Team ${prev.length + 1}`, players: [], wins: 0, losses: 0, points: 0 }])

  const assignPlayer = (teamId, pid) => {
    setTeams(prev => prev.map(t =>
      t.id !== teamId ? t : t.players.length < teamSize ? { ...t, players: [...t.players, pid] } : t
    ))
    setPickingForTeamId(null)
  }

  const removePlayerFromTeam = (teamId, pid) =>
    setTeams(prev => prev.map(t =>
      t.id !== teamId ? t : { ...t, players: t.players.filter(id => id !== pid) }
    ))

  const removeTeam = teamId => setTeams(prev => prev.filter(t => t.id !== teamId))

  // ── Group editing ─────────────────────────────────────────────────────────
  const handleTeamTap = teamId =>
    setSelectedTeamId(prev => prev === teamId ? null : teamId)

  const handleGroupTap = groupId => {
    if (!selectedTeamId) return
    setPreviewGroups(prev => prev.map(g => ({
      ...g,
      teamIds: g.id === groupId
        ? g.teamIds.includes(selectedTeamId) ? g.teamIds : [...g.teamIds, selectedTeamId]
        : g.teamIds.filter(id => id !== selectedTeamId),
    })))
    setSelectedTeamId(null)
  }

  // ── Final submit — write everything to Supabase at once ───────────────────
  const handleStartTournament = async () => {
    if (!league || teams.length < 2) return
    setSaving(true)

    try {
      let groups  = []
      let matches = []

      if (effectiveFormat === 'group') {
        groups = previewGroups.map(g => ({
          ...g,
          matches: generateRoundRobinSchedule(g.teamIds, `gm_${g.id}_`),
        }))
      } else {
        matches = generateRoundRobinSchedule(teams.map(t => t.id), "fp_")
      }

      const tournament = await createTournament(id, { name: name.trim(), date, teamSize, setsPerMatch, teams, groups, matches })
      // Drive folders in the background: never awaited, never blocks or fails the tournament.
      ensureTournamentFoldersInBackground(tournament.id)

      if (scoringLevel !== null) {
        await updateTournamentScoringConfig(tournament.id, { level: scoringLevel })
      }

      navigate(`/league/${id}/tournament/${tournament.id}`)
    } catch (err) {
      setSaving(false)
      if (isTournamentLimitError(err)) { setLimitReached(true); return }
      console.error('Failed to create tournament:', err)
      showError(err, 'Failed to create tournament')
    }
  }

  if (!league) {
    return <WizardSkeleton />
  }

  const totalSteps = 4
  const allPlayers = (league.players || [])
    .slice()
    .sort((a, b) => (a.displayName || a.name || '').localeCompare(b.displayName || b.name || ''))
  const playerLine = p => [levelOf(p.level).label, genderLabel(p.sex || p.gender)].filter(Boolean).join(' · ')
  const leagueLevel = league.scoringConfig?.level ?? 3
  const scoringName = scoringLevel === null
    ? `League default · ${SCORING_NAMES[leagueLevel] || `Level ${leagueLevel}`}`
    : SCORING_NAMES[scoringLevel] || `Level ${scoringLevel}`

  // How the picked players split into teams (shown from step 2 on).
  const picked      = invitedPlayers.length
  const leftover    = picked % teamSize
  const notEnough   = picked < teamSize * 2
  const canGenerate = !notEnough && leftover === 0
  const splitNote = notEnough
    ? null
    : leftover
      ? `${Math.floor(picked / teamSize)} teams of ${teamSize} · ${leftover} would sit out`
      : `${picked / teamSize} teams of ${teamSize}`

  // Teams step: one orange button, at the bottom. Auto mode walks it through
  // Generate → Use these teams (which also moves on) → Continue.
  let teamsFooter
  if (teamMode === 'auto' && proposedTeams.length > 0) {
    teamsFooter = { label: 'Use these teams', onClick: () => { confirmProposed(); setStep(3) }, disabled: false, hint: null }
  } else if (teamMode === 'auto' && !(confirmedAuto && canContinueFromTeams)) {
    // When it can't generate, the reason is written right above.
    teamsFooter = { label: 'Generate teams', onClick: propose, disabled: !canGenerate, hint: null }
  } else {
    teamsFooter = { label: 'Continue', onClick: () => setStep(3), disabled: !canContinueFromTeams, hint: 'Make at least 2 teams to continue' }
  }

  const subtitle = [
    'Name it and set the rules.',
    'Tap everyone who’s playing.',
    `${invitedPlayers.length} players · ${teamSize} per team`,
    `${teams.length} teams · ${setsPerMatch === 1 ? '1 set' : `best of ${setsPerMatch}`}`,
  ][step]

  const footer = [
    { label: 'Continue', onClick: () => setStep(1), disabled: !name.trim(), hint: 'Give it a name to continue' },
    {
      label: pickedPlayers.length ? `Continue with ${pickedPlayers.length}` : 'Continue',
      onClick: () => setStep(2),
      disabled: pickedPlayers.length < teamSize,
      hint: `Pick at least ${teamSize} players to continue`,
      note: splitNote,
    },
    teamsFooter,
    { label: saving ? 'Creating…' : 'Start tournament', onClick: handleStartTournament, disabled: saving, hint: null },
  ][step]

  return (
    <div className="screen bg-bg text-text">
      <div className="screen__top">
        <div className={`flex items-center px-4 pt-1.5 ${DESK_NARROW}`}>
          <button
            onClick={() => step > 0 ? setStep(step - 1) : navigate(`/league/${id}`)}
            aria-label={step > 0 ? 'Back to the previous step' : 'Back to the league'}
            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text flex-shrink-0"
          >
            <ChevronLeft size={26} strokeWidth={2} />
          </button>
        </div>
        <div className={`px-4 pb-4 ${DESK_NARROW}`}>
          <Kicker className="mb-0.5">New tournament · Step {step + 1} of {totalSteps}</Kicker>
          <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">{STEP_TITLES[step]}</h1>
          <p className="m-0 mt-2 text-[15px] text-dim">{subtitle}</p>
        </div>
        <div className={`px-4 pb-3 ${DESK_NARROW}`}>
          <div className="flex gap-1.5" aria-hidden="true">
            {Array.from({ length: totalSteps }, (_, i) => (
              <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= step ? 'bg-accent' : 'bg-alt'}`} />
            ))}
          </div>
        </div>
      </div>

      <main className="screen__body px-4 pb-6 lg:[scrollbar-gutter:stable_both-edges]">
        <div className={WIZ_COL}>
        {/* ══ Step 0: The basics ═══════════════════════════════════════════════ */}
        {step === 0 && (
          <div className="flex flex-col gap-6 pt-1">
            <label className="block">
              <Kicker className="mb-1.5">Name</Kicker>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Spring Cup 2026"
                className="w-full h-12 bg-surface rounded-[14px] px-4 text-[16px] font-semibold text-text outline-none border border-transparent focus:border-accent placeholder:text-dim/60"
              />
            </label>

            <div>
              <Kicker className="mb-1.5">Date</Kicker>
              <div className="relative">
                <div className="w-full h-12 bg-surface rounded-[14px] px-4 flex items-center justify-between gap-3 pointer-events-none">
                  <span className="text-[16px] font-semibold text-text">{formatDateDisplay(date)}</span>
                  <span className="text-[15px] font-semibold text-accent">Change</span>
                </div>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  aria-label="Date"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <Kicker className="mb-2">Team size</Kicker>
              <div className="flex flex-wrap gap-2">
                {TEAM_SIZES.map(o => (
                  <Pill key={o.v} active={teamSize === o.v} onClick={() => setTeamSize(o.v)}>{o.label}</Pill>
                ))}
              </div>
            </div>

            <div>
              <Kicker className="mb-2">Match length</Kicker>
              <div className="flex flex-wrap gap-2">
                {MATCH_LENGTHS.map(o => (
                  <Pill key={o.v} active={setsPerMatch === o.v} onClick={() => setSetsPerMatch(o.v)}>{o.label}</Pill>
                ))}
              </div>
            </div>

            <div>
              <Kicker className="mb-2">Scoring detail</Kicker>
              <MarcadorList>
                <MarcadorExpandRow title={scoringName} last>
                  <ScoringLevelSelect
                    value={scoringLevel}
                    onChange={setScoringLevel}
                    showInherit
                  />
                </MarcadorExpandRow>
              </MarcadorList>
            </div>
          </div>
        )}

        {/* ══ Step 1: Who's playing ════════════════════════════════════════════ */}
        {step === 1 && (
          <div className="pt-1">
            {(() => {
              const allPlayerIds = allPlayers.map(p => p.id)
              const allSelected  = allPlayerIds.length > 0 && pickedPlayers.length === allPlayerIds.length
              const searching    = playerSearch.trim() !== ''
              return (
                <div className="flex items-center justify-between gap-3 mb-2">
                  <Kicker>{allPlayerIds.length} {allPlayerIds.length === 1 ? 'player' : 'players'}</Kicker>
                  <div className="flex items-center gap-4 shrink-0">
                    <button
                      type="button"
                      onClick={openAddPlayer}
                      className="h-10 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
                    >
                      New player
                    </button>
                    {allPlayerIds.length > 0 && !searching && (
                      <button
                        type="button"
                        onClick={() => setPickedPlayers(allSelected ? [] : allPlayerIds)}
                        className="h-10 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
                      >
                        {allSelected ? 'Clear all' : 'Select all'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })()}

            {allPlayers.length > 0 && (
              <input
                ref={searchRef}
                type="search"
                value={playerSearch}
                onChange={e => setPlayerSearch(e.target.value)}
                placeholder="Search players"
                aria-label="Search players"
                enterKeyHint="search"
                autoComplete="off"
                className="w-full h-12 bg-surface rounded-[14px] px-4 mb-3 text-[16px] text-text border border-transparent outline-none focus:border-accent placeholder:text-dim/60 transition-colors"
              />
            )}

            {(() => {
              if (allPlayers.length === 0) {
                return <MarcadorEmpty title="No players yet" text="Add the first one with New player." />
              }
              const shownPlayers = allPlayers.filter(p => nameMatches(p.name, playerSearch))
              if (shownPlayers.length === 0) {
                return (
                  <MarcadorEmpty
                    className="mb-4"
                    title="No players match"
                    action={(
                      <button
                        type="button"
                        onClick={openAddPlayer}
                        className="h-10 bg-transparent border-0 p-0 text-[15px] font-semibold text-accent cursor-pointer"
                      >
                        Add “{playerSearch.trim()}” as new player
                      </button>
                    )}
                  />
                )
              }
              return (
              <div className="bg-surface rounded-[18px] px-4 mb-4 md:grid md:grid-cols-2 md:gap-x-8 [&>*:last-child]:border-b-0 md:[&>*:nth-last-child(2):nth-child(odd)]:border-b-0">
                {shownPlayers.map(player => {
                  const on = pickedPlayers.includes(player.id)
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onMouseDown={e => { if (playerSearch) e.preventDefault() }}
                      onClick={() => pickFromList(player.id)}
                      aria-pressed={on}
                      className="w-full flex items-center gap-3 py-3 bg-transparent border-0 border-b border-line text-left cursor-pointer active:opacity-70"
                    >
                      <span className="flex-1 min-w-0">
                        <span className={`block text-[16px] truncate ${on ? 'font-bold text-accent' : 'font-semibold text-text'}`}>{player.name}</span>
                        {player.level && <span className="block text-[14px] text-dim truncate">{playerLine(player)}</span>}
                      </span>
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${on ? 'bg-accent text-on-accent' : 'border-2 border-line'}`}>
                        {on && <Check size={15} strokeWidth={3} />}
                      </span>
                    </button>
                  )
                })}
              </div>
              )
            })()}
            <AddPlayerSheet
              key={addPlayerKey}
              initialName={addPlayerName}
              open={showAddPlayer}
              onClose={() => setShowAddPlayer(false)}
              onAdd={handleAddPlayer}
            />
          </div>
        )}

        {/* ══ Step 2: Teams ════════════════════════════════════════════════════ */}
        {step === 2 && (
          <div className="pt-1">
            <MarcadorPills
              className="mb-5"
              items={[{ id: 'auto', label: 'Auto' }, { id: 'manual', label: 'By hand' }]}
              active={teamMode}
              onChange={modeId => { setTeamMode(modeId); setProposedTeams([]); setConfirmedAuto(false) }}
            />

            {/* ── AUTO ── (Generate / Use these teams live in the footer) */}
            {teamMode === 'auto' && (
              <div className="flex flex-col gap-4 mb-4">
                <div>
                  <div className="flex items-baseline justify-between gap-3 mb-2">
                    <Kicker>Balance by</Kicker>
                    <span className="text-[13px] text-dim">Tap in order of priority</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[{ id: 'sex', label: 'Sex' }, { id: 'level', label: 'Level' }].map(({ id: paramId, label }) => {
                      const idx = params.indexOf(paramId)
                      return (
                        <Pill key={paramId} active={idx !== -1} onClick={() => toggleParam(paramId)}>
                          {idx !== -1 ? `${idx + 1}. ${label}` : label}
                        </Pill>
                      )
                    })}
                  </div>
                  <p className="m-0 mt-2 text-[14px] text-dim">{balanceText(params)}</p>
                </div>

                {notEnough && (
                  <p className="m-0 text-[14px] text-dim leading-relaxed">
                    Teams of {teamSize} need at least <strong className="text-text">{teamSize * 2}</strong> players. You picked <strong className="text-text">{picked}</strong>. Go back to add more.
                  </p>
                )}
                {!notEnough && leftover > 0 && (
                  <p className="m-0 text-[14px] text-error leading-relaxed">
                    {picked} players don&apos;t split into teams of {teamSize}: {leftover} would sit out. Go back and add {teamSize - leftover} more, or take {leftover} out.
                  </p>
                )}

                {(proposedTeams.length > 0 || confirmedAuto) && (() => {
                  const displayTeams = proposedTeams.length > 0 ? proposedTeams : teams
                  return (
                    <>
                      <section>
                        <MarcadorTitle aside={`${displayTeams.length} teams`}>
                          {proposedTeams.length > 0 ? 'Proposed teams' : 'Your teams'}
                        </MarcadorTitle>
                        <div className="bg-surface rounded-[18px] px-4 md:grid md:grid-cols-2 md:gap-x-8 [&>*:last-child]:border-b-0 md:[&>*:nth-last-child(2):nth-child(odd)]:border-b-0">
                          {displayTeams.map(tm => (
                            <div key={tm.id} className="min-h-12 py-3 border-b border-line text-[16px] font-semibold text-text truncate">
                              {playersLine(tm.players, invitedPlayers)}
                            </div>
                          ))}
                        </div>
                      </section>
                      <BigButton variant="soft" onClick={propose} disabled={!canGenerate}>Shuffle again</BigButton>
                    </>
                  )
                })()}
              </div>
            )}

            {/* ── BY HAND ── */}
            {teamMode === 'manual' && (
              <div className="flex flex-col gap-3 mb-4 md:grid md:grid-cols-2 md:items-start">
                {teams.length === 0 && (
                  <MarcadorEmpty className="md:col-span-2" title="No teams yet" text="Add a team, then pick its players." />
                )}

                {teams.map((tm, ti) => {
                  const pickerOpen = pickingForTeamId === tm.id
                  return (
                    <div key={tm.id} className="bg-surface rounded-[18px] px-4 pt-3 [&>*:last-child]:border-b-0">
                      {/* Name, count, remove */}
                      <div className="flex items-center gap-3 pb-2.5 border-b border-line">
                        <input
                          value={tm.name}
                          onChange={e => setTeams(prev => prev.map(t => t.id === tm.id ? { ...t, name: e.target.value } : t))}
                          placeholder={`Team ${ti + 1}`}
                          aria-label="Team name"
                          className="flex-1 min-w-0 bg-transparent outline-none p-0 font-display font-normal text-[26px] leading-none text-text border-0 border-b border-dashed border-line focus:border-accent"
                        />
                        <span className="font-display text-[22px] leading-none text-dim shrink-0">{tm.players.length}/{teamSize}</span>
                        <button
                          type="button"
                          onClick={() => removeTeam(tm.id)}
                          aria-label={`Delete ${tm.name || `team ${ti + 1}`}`}
                          className="h-11 px-1 bg-transparent border-0 text-[14px] font-semibold text-error cursor-pointer shrink-0"
                        >
                          Delete
                        </button>
                      </div>

                      {/* Players in the team */}
                      {tm.players.map(pid => {
                        const pl = invitedPlayers.find(p => p.id === pid)
                        return pl ? (
                          <div key={pid} className="flex items-center gap-3 min-h-12 border-b border-line">
                            <span className="flex-1 min-w-0 text-[16px] font-semibold text-text truncate">{pl.name}</span>
                            <button
                              type="button"
                              onClick={() => removePlayerFromTeam(tm.id, pid)}
                              className="h-11 px-1 bg-transparent border-0 text-[14px] font-semibold text-dim cursor-pointer shrink-0"
                            >
                              Take out
                            </button>
                          </div>
                        ) : null
                      })}

                      {/* Add a player */}
                      {tm.players.length < teamSize && !pickerOpen && (
                        <button
                          type="button"
                          onClick={() => setPickingForTeamId(tm.id)}
                          className="w-full h-12 bg-transparent border-0 p-0 text-left text-[15px] font-semibold text-accent cursor-pointer"
                        >
                          Add player
                        </button>
                      )}

                      {/* Inline picker */}
                      {pickerOpen && (
                        <div className="pt-3 pb-1">
                          <Kicker className="mb-1">Pick a player</Kicker>
                          {(() => {
                            const pool = availablePlayers
                              .filter(p => !tm.players.includes(p.id))
                              .slice()
                              .sort((a, b) => (a.displayName || a.name || '').localeCompare(b.displayName || b.name || ''))
                            if (pool.length === 0) return (
                              <div className="text-[14px] text-dim py-2">Everyone you picked is in a team.</div>
                            )
                            return pool.map(p => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => assignPlayer(tm.id, p.id)}
                                className="w-full flex flex-col py-2.5 bg-transparent border-0 border-b border-line text-left cursor-pointer active:opacity-70"
                              >
                                <span className="text-[16px] font-semibold text-text">{p.name}</span>
                                <span className="text-[14px] text-dim">{playerLine(p)}</span>
                              </button>
                            ))
                          })()}
                          <button
                            type="button"
                            onClick={() => setPickingForTeamId(null)}
                            className="w-full h-12 bg-transparent border-0 text-[15px] font-semibold text-dim cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}

                <BigButton variant="soft" className="md:col-span-2" onClick={addManualTeam}>Add team</BigButton>
              </div>
            )}
          </div>
        )}

        {/* ══ Step 3: Format ═══════════════════════════════════════════════════ */}
        {step === 3 && (
          <div className="pt-1 flex flex-col gap-6">
            <div>
              <Kicker className="mb-2">Format</Kicker>
              <div className="flex flex-wrap gap-2">
                {FORMAT_OPTIONS.map(opt => {
                  const disabled = opt.id === 'group' && !canGroupStage
                  return (
                    <Pill
                      key={opt.id}
                      active={effectiveFormat === opt.id}
                      disabled={disabled}
                      onClick={() => !disabled && setFormatMode(opt.id)}
                    >
                      {opt.label}
                    </Pill>
                  )
                })}
              </div>
              <p className="m-0 mt-2 text-[14px] text-dim leading-relaxed">
                {!canGroupStage
                  ? 'Group + Knockout needs at least 6 teams, so this one is round-robin.'
                  : effectiveFormat === 'group'
                    ? 'Teams play in groups first, then the top teams play a knockout.'
                    : 'Every team plays every other team.'}
              </p>
            </div>

            {effectiveFormat === 'group' && canGroupStage && (
              <div>
                <Kicker className="mb-2">How many groups</Kicker>
                <div className="flex flex-wrap gap-2">
                  {validGroupOptions.map(n => (
                    <Pill key={n} active={selectedGroups === n} onClick={() => setNumGroupsChoice(n)}>{n} groups</Pill>
                  ))}
                </div>
              </div>
            )}

            {effectiveFormat === 'group' && previewGroups.length > 0 && (
              <section>
                <MarcadorTitle aside={selectedTeamId ? 'Now pick its new group' : 'Tap a team to move it'}>Groups</MarcadorTitle>
                <div className="grid grid-cols-2 gap-2">
                  {previewGroups.map(group => {
                    const canMoveHere = selectedTeamId && !group.teamIds.includes(selectedTeamId)
                    return (
                      <div
                        key={group.id}
                        className={`bg-surface rounded-[18px] p-3 flex flex-col gap-1 transition-shadow ${canMoveHere ? 'ring-2 ring-accent/60' : ''}`}
                      >
                        <Kicker className="mb-1">{group.name}</Kicker>
                        {group.teamIds.map(teamId => {
                          const team = teams.find(t => t.id === teamId)
                          if (!team) return null
                          const picked = selectedTeamId === teamId
                          const players = playersLine(team.players, invitedPlayers)
                          const custom = isDefaultTeamName(team.name) ? null : team.name.trim()
                          return (
                            <button
                              key={teamId}
                              type="button"
                              onClick={() => handleTeamTap(teamId)}
                              aria-pressed={picked}
                              className={`w-full min-h-11 px-2.5 py-2 rounded-[12px] border-0 text-left cursor-pointer transition-colors ${picked ? 'bg-accent text-on-accent' : 'bg-bg text-text'}`}
                            >
                              <span className="block text-[15px] font-semibold truncate">{players || team.name}</span>
                              {custom && players && (
                                <span className={`block text-[13px] mt-0.5 truncate ${picked ? 'text-on-accent/75' : 'text-dim'}`}>{custom}</span>
                              )}
                            </button>
                          )
                        })}
                        {canMoveHere && (
                          <button
                            type="button"
                            onClick={() => handleGroupTap(group.id)}
                            className="w-full h-11 mt-1 rounded-[12px] border-0 bg-transparent text-[15px] font-semibold text-accent cursor-pointer"
                          >
                            Move here
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>
            )}
          </div>
        )}
        </div>
      </main>

      {/* .screen__bottom keeps at least 12px (or the safe area) under the button. */}
      <div className="screen__bottom px-4 pt-3 border-t border-line bg-bg">
        <div className={WIZ_COL}>
          {footer.disabled && footer.hint ? (
            <div className="text-[13px] text-dim text-center mb-2">{footer.hint}</div>
          ) : footer.note ? (
            <div className={`text-[13px] text-center mb-2 ${leftover ? 'text-error' : 'text-dim'}`}>{footer.note}</div>
          ) : null}
          <BigButton onClick={footer.onClick} disabled={footer.disabled}>{footer.label}</BigButton>
        </div>
      </div>
    </div>
  )
}
