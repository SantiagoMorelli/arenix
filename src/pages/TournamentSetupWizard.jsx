import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useLeague } from '../hooks/useLeague'
import { useLeagueRole } from '../hooks/useLeagueRole'
import { createTournament, updateTournamentScoringConfig } from '../services/tournamentService'
import { addPlayer } from '../services/playerService'
import { createNotificationsForLeagueMembers } from '../services/notificationService'
import { uid, levelOf, generateRoundRobinSchedule } from '../lib/utils'
import {
  buildTeamGroups, paramDescription, playerColor, playerInitials,
  formatDateDisplay, shortName, genderLabel, getValidGroupOptions, buildPreviewGroups,
} from '../lib/teamBuilder'
import { useToast } from '../contexts/ToastContext'
import AddPlayerSheet from '../components/AddPlayerSheet'
import SplashScreen from '../components/SplashScreen'
import ScoringLevelSelect from '../components/ScoringLevelSelect'
import { ensureTournamentFoldersInBackground } from '../services/driveService'
import { DESK_NARROW } from '../lib/desktop'

// From md up the wizard is a centred reading column. Header rows already carry
// px-4, so they take DESK_NARROW as is; blocks inside the padded body and
// footer add the same inner padding so all three line up.
const WIZ_COL = `${DESK_NARROW} md:px-4 lg:px-0`

const FORMAT_OPTIONS = [
  { id: 'group',    label: 'Group + Knockout' },
  { id: 'freeplay', label: 'Round-robin'       },
]

export default function TournamentSetupWizard() {
  const navigate  = useNavigate()
  const { id }    = useParams()
  const { showError } = useToast()

  // No quiet refresh on return here: the wizard's form is built from this data.
  const { league, refetch } = useLeague(id, { refreshOnReturn: false })
  const { isAdmin } = useLeagueRole(id)

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)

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

  // ── Redirect non-admins ───────────────────────────────────────────────────
  if (!isAdmin && league) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-bg text-text gap-2 px-6 text-center">
        <div className="text-[18px] font-bold">Admin only</div>
        <div className="text-[15px] text-dim">Only league admins can create tournaments.</div>
        <button onClick={() => navigate(`/league/${id}`)} className="mt-4 text-[15px] text-accent font-semibold bg-transparent border-0 cursor-pointer">
          ← Back to league
        </button>
      </div>
    )
  }

  // ── Player picking ────────────────────────────────────────────────────────
  const togglePickedPlayer = pid =>
    setPickedPlayers(prev => prev.includes(pid) ? prev.filter(x => x !== pid) : [...prev, pid])

  async function handleAddPlayer({ name, level, sex }) {
    const newPlayer = await addPlayer(id, { name, level, sex })
    await refetch()
    setPickedPlayers(prev => [...prev, newPlayer.id])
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

      await createNotificationsForLeagueMembers(
        id,
        'tournament_started',
        '🏐 Tournament started!',
        `${name.trim()} is now live`,
        { leagueId: id, tournamentId: tournament.id },
      )

      navigate(`/league/${id}/tournament/${tournament.id}`)
    } catch (err) {
      console.error('Failed to create tournament:', err)
      showError(err, 'Failed to create tournament')
      setSaving(false)
    }
  }

  if (!league) {
    return <SplashScreen />
  }

  const totalSteps = 4

  return (
    <div className="screen bg-bg text-text">
      <div className="screen__top">
        <div className={`flex items-center px-4 pt-1.5 ${DESK_NARROW}`}>
          <button
            onClick={() => step > 0 ? setStep(step - 1) : navigate('/')}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text flex-shrink-0"
          >
            <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>
        </div>
        <div className={`px-4 pb-4 ${DESK_NARROW}`}>
          <div className="text-[14px] text-dim mb-0.5">Step {step + 1} of {totalSteps}</div>
          <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight lg:text-[34px]">New tournament</h1>
        </div>
        <div className={`px-4 pb-3 ${DESK_NARROW}`}>
          <div className="h-1 bg-alt rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-[width] duration-300 ease-in-out"
              style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <main className="screen__body px-4 pb-6 lg:[scrollbar-gutter:stable_both-edges]">
        <div className={WIZ_COL}>
        {/* ══ Step 0: Settings ═════════════════════════════════════════════════ */}
        {step === 0 && (
          <div className="flex flex-col gap-5 pt-1">
            {/* Name */}
            <div>
              <div className="text-[14px] font-semibold text-text mb-2">Name</div>
              <div className="bg-surface rounded-[18px] px-4 py-3.5">
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Spring Cup 2026"
                  className="w-full bg-transparent border-0 outline-none text-[16px] font-semibold text-text placeholder:text-dim"
                />
              </div>
            </div>

            {/* Start date */}
            <div>
              <div className="text-[14px] font-semibold text-text mb-2">Start date</div>
              <div className="relative">
                <div className="w-full bg-surface rounded-[18px] px-4 py-3.5 flex items-center gap-3 pointer-events-none">
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-dim flex-shrink-0">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                  </svg>
                  <span className="text-[14px] font-semibold text-text">{formatDateDisplay(date)}</span>
                </div>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>

            {/* Team size */}
            <div>
              <div className="text-[14px] font-semibold text-text mb-2">Team size</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { v: 2, title: '2 players', sub: 'Doubles' },
                  { v: 3, title: '3 players', sub: 'Triples' },
                  { v: 4, title: '4 players', sub: 'Quads' },
                ].map(o => (
                  <button
                    key={o.v}
                    onClick={() => setTeamSize(o.v)}
                    className={`rounded-xl border-2 py-3.5 text-center cursor-pointer transition-colors ${
                      teamSize === o.v
                        ? 'border-accent bg-surface'
                        : 'border-line bg-surface hover:border-accent/40'
                    }`}
                  >
                    <div className={`text-[18px] font-extrabold leading-tight ${teamSize === o.v ? 'text-accent' : 'text-text'}`}>{o.title}</div>
                    <div className="text-[13px] text-dim mt-1">{o.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Match length */}
            <div>
              <div className="text-[14px] font-semibold text-text mb-2">Match length</div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { v: 1, title: '1 set',     sub: 'Quick play' },
                  { v: 3, title: 'Best of 3', sub: 'Standard'   },
                ].map(o => (
                  <button
                    key={o.v}
                    onClick={() => setSetsPerMatch(o.v)}
                    className={`rounded-xl border-2 py-3.5 text-center cursor-pointer transition-colors ${
                      setsPerMatch === o.v
                        ? 'border-accent bg-surface'
                        : 'border-line bg-surface hover:border-accent/40'
                    }`}
                  >
                    <div className={`text-[18px] font-extrabold leading-tight ${setsPerMatch === o.v ? 'text-accent' : 'text-text'}`}>{o.title}</div>
                    <div className="text-[13px] text-dim mt-1">{o.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Scoring detail */}
            <div>
              <div className="text-[14px] font-semibold text-text mb-2">Scoring detail</div>
              <ScoringLevelSelect
                value={scoringLevel}
                onChange={setScoringLevel}
                showInherit
              />
            </div>

          </div>
        )}

        {/* ══ Step 1: Players ══════════════════════════════════════════════════ */}
        {step === 1 && (
          <div className="pt-1">
            {(() => {
              const allPlayerIds = (league.players || []).map(p => p.id)
              const allSelected  = allPlayerIds.length > 0 && pickedPlayers.length === allPlayerIds.length
              return (
                <div className="flex items-center justify-between mb-3">
                  <div className="text-[13px] font-bold text-accent">
                    Players ({pickedPlayers.length} selected)
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowAddPlayer(true)}
                      className="w-[34px] h-[34px] rounded-[10px] bg-surface flex items-center justify-center text-dim cursor-pointer flex-shrink-0 hover:text-text hover:bg-alt"
                    >
                      <Plus size={16} />
                    </button>
                    <button
                      onClick={() => setPickedPlayers(allSelected ? [] : allPlayerIds)}
                      className="text-[13px] font-semibold text-accent bg-transparent border-0 cursor-pointer"
                    >
                      {allSelected ? 'Deselect all' : 'Select all'}
                    </button>
                  </div>
                </div>
              )
            })()}
            <div className="flex flex-col gap-1.5 mb-4 md:grid md:grid-cols-2 md:gap-2">
              {(league.players || [])
                .slice()
                .sort((a, b) => (a.displayName || a.name || '').localeCompare(b.displayName || b.name || ''))
                .map(player => {
                  const on = pickedPlayers.includes(player.id)
                  return (
                    <button
                      key={player.id}
                      onClick={() => togglePickedPlayer(player.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border-[1.5px] bg-surface cursor-pointer text-left transition-colors ${
                        on ? 'border-accent' : 'border-line hover:border-accent/40'
                      }`}
                    >
                      <div
                        className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[14px] font-bold text-white flex-shrink-0"
                        style={{ backgroundColor: playerColor(player.name) }}
                      >
                        {playerInitials(player.name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-semibold text-text leading-tight">{player.name}</div>
                        {player.level && (
                          <div className="text-[12px] text-dim mt-0.5">
                            {levelOf(player.level).label}{genderLabel(player.sex || player.gender) ? ` · ${genderLabel(player.sex || player.gender)}` : ''}
                          </div>
                        )}
                      </div>
                      <div className={`w-[22px] h-[22px] rounded-[6px] flex items-center justify-center flex-shrink-0 ${
                        on ? 'bg-accent border-0' : 'bg-transparent border-[1.5px] border-line'
                      }`}>
                        {on && (
                          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        )}
                      </div>
                    </button>
                  )
                })}
            </div>
            <AddPlayerSheet
              open={showAddPlayer}
              onClose={() => setShowAddPlayer(false)}
              onAdd={handleAddPlayer}
            />
          </div>
        )}

        {/* ══ Step 2: Teams ════════════════════════════════════════════════════ */}
        {step === 2 && (
          <div>
            <div className="text-[16px] font-bold mb-1">Create teams</div>
            <div className="text-[14px] text-dim mb-4">{invitedPlayers.length} players · {teamSize} per team</div>

            {/* Mode toggle */}
            <div className="flex bg-alt rounded-[18px] p-1 mb-4 gap-1">
              {[{ id: 'auto', label: 'Auto generate' }, { id: 'manual', label: 'Manual' }].map(opt => (
                <button key={opt.id} onClick={() => { setTeamMode(opt.id); setProposedTeams([]); setConfirmedAuto(false) }}
                  className={`flex-1 py-2.5 rounded-[10px] text-[15px] font-bold cursor-pointer border-0 transition-all ${
                    teamMode === opt.id
                      ? 'bg-surface text-text shadow-sm'
                      : 'bg-transparent text-dim'
                  }`}>
                  {opt.label}
                </button>
              ))}
            </div>

            {/* ── AUTO SECTION ── */}
            {teamMode === 'auto' && (
              <div className="flex flex-col gap-3 mb-4">

                {/* Balance by label */}
                <div className="text-[13px] font-bold text-accent">
                  Balance by · tap to set priority
                </div>

                {/* Balance buttons */}
                <div className="grid grid-cols-2 gap-2">
                  {[{ id: 'sex', label: 'Sex' }, { id: 'level', label: 'Level' }].map(({ id, label }) => {
                    const idx    = params.indexOf(id)
                    const active = idx !== -1
                    return (
                      <button key={id} onClick={() => toggleParam(id)}
                        className={`flex items-center justify-center gap-2 rounded-xl border-2 py-3.5 text-[15px] font-bold cursor-pointer transition-all ${
                          active ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-surface text-text'
                        }`}>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-accent text-white text-[12px] font-bold flex items-center justify-center leading-none shrink-0">
                            {idx + 1}
                          </span>
                        )}
                        {label}
                      </button>
                    )
                  })}
                </div>

                {/* Info text */}
                <div className="bg-alt rounded-xl px-3.5 py-3 text-[14px] text-dim leading-relaxed">
                  {paramDescription(params)}
                </div>

                {/* Generate / Regenerate button */}
                {(() => {
                  const leftover     = invitedPlayers.length % teamSize
                  const notEnough    = invitedPlayers.length < teamSize * 2
                  const canGenerate  = !notEnough && leftover === 0
                  return (
                    <>
                      {notEnough && (
                        <div className="text-[14px] text-dim bg-alt rounded-xl px-3.5 py-2.5 leading-relaxed">
                          Need at least <strong>{teamSize * 2}</strong> players for team size <strong>{teamSize}</strong>. Currently invited: <strong>{invitedPlayers.length}</strong>.
                        </div>
                      )}
                      {!notEnough && leftover > 0 && (
                        <div className="text-[14px] bg-error/10 text-error rounded-xl px-3.5 py-2.5 leading-relaxed">
                          <strong>{invitedPlayers.length} players</strong> don&apos;t divide evenly into teams of <strong>{teamSize}</strong> — <strong>{leftover}</strong> player{leftover > 1 ? 's' : ''} would be left out. Go back and invite <strong>{teamSize - leftover}</strong> more, or remove <strong>{leftover}</strong>.
                        </div>
                      )}
                      {proposedTeams.length === 0 && !confirmedAuto ? (
                        <button onClick={propose} disabled={!canGenerate}
                          className="w-full min-h-[50px] rounded-xl bg-accent text-white font-bold text-[14px] border-0 cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2">
                          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                          </svg>
                          Generate teams
                        </button>
                      ) : (
                        <button onClick={propose} disabled={!canGenerate}
                          className="w-full min-h-[50px] rounded-xl bg-surface text-accent font-bold text-[14px] cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2">
                          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                          </svg>
                          Regenerate teams
                        </button>
                      )}
                    </>
                  )
                })()}

                {/* Preview */}
                {(proposedTeams.length > 0 || confirmedAuto) && (() => {
                  const displayTeams = proposedTeams.length > 0 ? proposedTeams : teams
                  return (
                    <>
                      <div className="text-[13px] font-bold text-accent">
                        Preview · {displayTeams.length} teams
                      </div>
                      <div className="flex flex-col gap-2 md:grid md:grid-cols-2">
                        {displayTeams.map(tm => (
                          <div key={tm.id} className="bg-accent/10 rounded-xl px-3.5 py-3 flex items-center gap-3">
                            <div className="text-[15px] font-bold text-accent leading-snug w-16 flex-shrink-0">
                              {tm.name}
                            </div>
                            <div className="flex flex-wrap gap-1.5 flex-1">
                              {tm.players.map(pid => {
                                const pl = invitedPlayers.find(p => p.id === pid)
                                return pl ? (
                                  <span key={pid} className="flex items-center gap-1.5 bg-surface rounded-full px-2.5 py-1 text-[13px] font-medium text-text">
                                    <span
                                      className="w-2 h-2 rounded-full flex-shrink-0"
                                      style={{ backgroundColor: playerColor(pl.name) }}
                                    />
                                    {shortName(pl.name)}
                                  </span>
                                ) : null
                              })}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Confirm / Confirmed button */}
                      {proposedTeams.length > 0 ? (
                        <button onClick={confirmProposed}
                          className="w-full min-h-[50px] rounded-xl bg-accent text-white font-bold text-[14px] border-0 cursor-pointer flex items-center justify-center gap-2">
                          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                          Confirm teams
                        </button>
                      ) : (
                        <div className="w-full min-h-[50px] rounded-xl bg-success/10 text-success font-bold text-[14px] flex items-center justify-center gap-2">
                          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                          Teams confirmed
                        </div>
                      )}
                    </>
                  )
                })()}
              </div>
            )}

            {/* ── MANUAL SECTION ── */}
            {teamMode === 'manual' && (
              <div className="flex flex-col gap-3 mb-4 md:grid md:grid-cols-2 md:items-start">

                {/* Empty state */}
                {teams.length === 0 && (
                  <div className="border border-dashed border-line rounded-xl p-6 text-center text-[15px] text-dim md:col-span-2">
                    No teams yet. Tap <strong className="text-text font-bold">Add team</strong> to start building.
                  </div>
                )}

                {/* Team cards */}
                {teams.map((tm, ti) => {
                  const pickerOpen = pickingForTeamId === tm.id
                  return (
                    <div key={tm.id} className="bg-surface rounded-[18px] overflow-hidden">

                      {/* Header */}
                      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
                        <input
                          value={tm.name}
                          onChange={e => setTeams(prev => prev.map(t => t.id === tm.id ? { ...t, name: e.target.value } : t))}
                          placeholder={`Team ${ti + 1}`}
                          className="flex-1 bg-transparent outline-none text-[16px] font-semibold text-dim border-0 border-b border-dashed border-line pb-0.5"
                        />
                        <span className="text-[14px] font-semibold text-dim flex-shrink-0">{tm.players.length}/{teamSize}</span>
                        <button
                          onClick={() => removeTeam(tm.id)}
                          className="bg-transparent border-0 cursor-pointer text-dim flex-shrink-0 p-0.5"
                        >
                          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                          </svg>
                        </button>
                      </div>

                      {/* Player chips */}
                      {tm.players.length > 0 && (
                        <div className="px-4 pb-3 flex flex-wrap gap-2">
                          {tm.players.map(pid => {
                            const pl = invitedPlayers.find(p => p.id === pid)
                            return pl ? (
                              <span key={pid} className="flex items-center gap-1.5 bg-accent/10 rounded-full pl-1 pr-2.5 py-1">
                                <div
                                  className="w-5 h-5 rounded-[6px] flex items-center justify-center text-[12px] font-bold text-white flex-shrink-0"
                                  style={{ backgroundColor: playerColor(pl.name) }}
                                >
                                  {playerInitials(pl.name)}
                                </div>
                                <span className="text-[14px] font-medium text-text">{shortName(pl.name)}</span>
                                <button
                                  onClick={() => removePlayerFromTeam(tm.id, pid)}
                                  className="bg-transparent border-0 cursor-pointer text-dim p-0 leading-none"
                                >
                                  <svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                                  </svg>
                                </button>
                              </span>
                            ) : null
                          })}
                        </div>
                      )}

                      {/* Add player dashed button */}
                      {tm.players.length < teamSize && !pickerOpen && (
                        <div className="px-4 pb-4">
                          <button
                            onClick={() => setPickingForTeamId(tm.id)}
                            className="w-full border border-dashed border-line rounded-xl py-3 text-[15px] text-dim font-medium flex items-center justify-center gap-1.5 cursor-pointer bg-transparent hover:text-text hover:border-dim"
                          >
                            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                            </svg>
                            Add player
                          </button>
                        </div>
                      )}

                      {/* Inline picker */}
                      {pickerOpen && (
                        <div className="border-t border-line px-4 pt-3.5 pb-2">
                          <div className="text-[12px] font-bold text-dim mb-3">Select player</div>
                          {(() => {
                            const pool = availablePlayers
                              .filter(p => !tm.players.includes(p.id))
                              .slice()
                              .sort((a, b) => (a.displayName || a.name || '').localeCompare(b.displayName || b.name || ''))
                            if (pool.length === 0) return (
                              <div className="text-[14px] text-dim py-2">All invited players are assigned.</div>
                            )
                            return pool.map(p => (
                              <button
                                key={p.id}
                                onClick={() => assignPlayer(tm.id, p.id)}
                                className="w-full flex items-center gap-3 py-2.5 cursor-pointer bg-transparent border-0 text-left hover:opacity-80"
                              >
                                <div
                                  className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[14px] font-bold text-white flex-shrink-0"
                                  style={{ backgroundColor: playerColor(p.name) }}
                                >
                                  {playerInitials(p.name)}
                                </div>
                                <div>
                                  <div className="text-[15px] font-semibold text-text">{p.name}</div>
                                  <div className="text-[12px] text-dim">
                                    {levelOf(p.level).label}{genderLabel(p.sex || p.gender) ? ` · ${genderLabel(p.sex || p.gender)}` : ''}
                                  </div>
                                </div>
                              </button>
                            ))
                          })()}
                          <button
                            onClick={() => setPickingForTeamId(null)}
                            className="w-full py-3 text-[14px] text-dim font-semibold text-center cursor-pointer bg-transparent border-0"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}

                {/* Add team button */}
                <button
                  onClick={addManualTeam}
                  className="w-full min-h-[50px] bg-surface rounded-[18px] text-[15px] flex items-center justify-center gap-2 cursor-pointer md:col-span-2 hover:bg-alt/60"
                >
                  <span className="text-text font-medium">+</span>
                  <span className="text-accent font-semibold">Add team</span>
                </button>
              </div>
            )}

          </div>
        )}

        {/* ══ Step 3: Schedule ═════════════════════════════════════════════════ */}
        {step === 3 && (
          <div>
            <div className="text-[16px] font-bold mb-1">Generate schedule</div>
            <div className="text-[14px] text-dim mb-4">
              {teams.length} teams · {setsPerMatch === 1 ? '1 set' : `${setsPerMatch} sets`}
            </div>

            <div className="bg-surface rounded-[18px] p-3.5 mb-3.5">
              <div className="text-[13px] font-bold text-dim mb-2">Tournament format</div>
              <div className="grid grid-cols-2 gap-2">
                {FORMAT_OPTIONS.map(opt => {
                  const disabled = opt.id === 'group' && !canGroupStage
                  return (
                    <button key={opt.id} onClick={() => !disabled && setFormatMode(opt.id)} disabled={disabled}
                      className={`px-3 py-2.5 rounded-lg border-2 text-[14px] text-left cursor-pointer disabled:opacity-50 ${effectiveFormat === opt.id ? 'border-accent bg-accent/10 text-accent font-bold' : 'border-line bg-bg text-text'}`}>
                      <div>{opt.label}</div>
                    </button>
                  )
                })}
              </div>

              {!canGroupStage && (
                <div className="text-[13px] text-dim mt-2">
                  Need at least 6 teams for Group + Knockout. Round-robin is selected automatically.
                </div>
              )}

              {effectiveFormat === 'group' && canGroupStage && (
                <div className="mt-3">
                  <div className="text-[13px] font-bold text-dim mb-2">Number of groups</div>
                  <div className="flex flex-wrap gap-1.5">
                    {validGroupOptions.map(n => (
                      <button key={n} onClick={() => setNumGroupsChoice(n)}
                        className={`px-2.5 py-1.5 rounded-md text-[14px] border cursor-pointer ${selectedGroups === n ? 'border-accent bg-accent/10 text-accent font-bold' : 'border-line bg-bg text-text'}`}>
                        {n} groups
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {effectiveFormat === 'group' && previewGroups.length > 0 && (
              <div className="mb-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-[13px] font-bold text-dim">Groups preview</div>
                  {selectedTeamId && (
                    <div className="text-[13px] text-accent font-semibold">Tap a group to move team</div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {previewGroups.map(group => (
                    <div
                      key={group.id}
                      onClick={() => handleGroupTap(group.id)}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        selectedTeamId
                          ? 'border-accent/60 bg-accent/5 cursor-pointer'
                          : 'border-line bg-surface'
                      }`}
                    >
                      <div className="text-[13px] font-bold text-dim mb-2">
                        {group.name}
                      </div>
                      {group.teamIds.map(teamId => {
                        const team = teams.find(t => t.id === teamId)
                        if (!team) return null
                        return (
                          <div
                            key={teamId}
                            onClick={e => { e.stopPropagation(); handleTeamTap(teamId) }}
                            className={`px-2 py-1.5 rounded-lg mb-1 cursor-pointer transition-colors ${
                              selectedTeamId === teamId
                                ? 'bg-accent text-white'
                                : 'bg-bg text-text'
                            }`}
                          >
                            <div className="text-[14px] font-medium">{team.name}</div>
                            {team.players.length > 0 && (
                              <div className={`text-[12px] mt-0.5 truncate ${selectedTeamId === teamId ? 'text-white/70' : 'text-dim'}`}>
                                {team.players.map(pid => {
                                  const p = invitedPlayers.find(x => x.id === pid)
                                  return p ? (p.displayName || p.nickname || p.name) : null
                                }).filter(Boolean).join(' · ')}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
        </div>
      </main>

      <div className="screen__bottom px-4 py-3.5 border-t border-line bg-surface">
        <div className={WIZ_COL}>
        {step === 0 && (
          <button
            onClick={() => setStep(1)}
            disabled={!name.trim()}
            className="w-full min-h-[50px] rounded-xl text-[14px] font-bold bg-accent text-white border-0 cursor-pointer disabled:opacity-50"
          >
            Continue
          </button>
        )}
        {step === 1 && (
          <button
            onClick={() => setStep(2)}
            disabled={pickedPlayers.length < teamSize}
            className="w-full min-h-[50px] rounded-xl text-[14px] font-bold bg-accent text-white border-0 cursor-pointer disabled:opacity-50"
          >
            Continue
          </button>
        )}
        {step === 2 && (
          <button
            onClick={() => setStep(3)}
            disabled={!canContinueFromTeams}
            className="w-full min-h-[50px] rounded-xl text-[14px] font-bold bg-accent text-white border-0 cursor-pointer disabled:opacity-50"
          >
            Continue
          </button>
        )}
        {step === 3 && (
          <button
            onClick={handleStartTournament}
            disabled={saving}
            className="w-full min-h-[50px] rounded-xl text-[14px] font-bold bg-accent text-white border-0 cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Creating…' : 'Start Tournament'}
          </button>
        )}
        </div>
      </div>
    </div>
  )
}
