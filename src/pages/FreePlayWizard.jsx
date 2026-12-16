import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import {
  createFreePlay,
  addFreePlayPlayer,
  createFreePlayTeam,
  notifyPlayersAddedToFreePlay,
} from '../services/freePlayService'
import { useAuth } from '../contexts/AuthContext'
import { getMyLeagues } from '../services/leagueService'
import { getLeaguePlayers } from '../services/playerService'
import { ConfirmModal } from '../components/ui-new'
import { MarcadorTitle, MarcadorPills } from '../components/Marcador'
import { BigButton } from '../components/mixto/MixtoParts'
import PlayerChip from '../components/freeplay/PlayerChip'
import TeamCard from '../components/freeplay/TeamCard'
import TeamModal from '../components/freeplay/TeamModal'
import { Skeleton } from '../components/ScreenSkeleton'
import { useToast } from '../contexts/ToastContext'
import { DESK_NARROW } from '../lib/desktop'

// From md up the wizard is a centred reading column. Header rows already carry
// px-4, so they take DESK_NARROW as is; blocks inside the padded body and
// footer add the same inner padding so all three line up.
const WIZ_COL = `${DESK_NARROW} md:px-4 lg:px-0`

const FIELD = 'w-full h-12 bg-surface rounded-[14px] px-4 text-[16px] text-text border border-transparent outline-none focus:border-accent placeholder:text-dim/60 transition-colors'

// Three short steps: the session (name + league), who plays, the teams.
const STEPS = [
  { title: 'New session',    hint: null },
  { title: "Who's playing?", hint: null },
  { title: 'Make teams',     hint: 'Optional. You can also make them later.' },
]

/** A ready-to-use name, so Continue works straight away ("Saturday session"). */
function defaultSessionName() {
  return `${new Date().toLocaleDateString('en-GB', { weekday: 'long' })} session`
}

// ─── Small helper: generate a temp local key ──────────────────────────────────
let _keyCounter = 1
function tempKey(prefix = 'k') {
  return `${prefix}_${Date.now().toString(36)}_${_keyCounter++}`
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN WIZARD
// ═════════════════════════════════════════════════════════════════════════════
export default function FreePlayWizard() {
  const navigate = useNavigate()
  const { showError } = useToast()
  const { session: authSession } = useAuth()
  const totalSteps = STEPS.length

  // Global wizard state
  const [step, setStep]         = useState(0)
  const [saving, setSaving]     = useState(false)
  const [saveError, setSaveErr] = useState('')
  const [showDiscard, setShowDiscard] = useState(false)

  // Step 1 — session name (prefilled, editable) and the league
  const [defaultName]           = useState(defaultSessionName)
  const [name, setName]         = useState(defaultName)
  const [leagueId, setLeagueId] = useState('')
  const [leagues, setLeagues]   = useState([])
  const [leaguesLoading, setLeaguesLoading] = useState(true)

  // Step 2 — players (staged locally; each has a temp key)
  // { key, name, leaguePlayerId|null, isGuest }
  const [players, setPlayers]   = useState([])

  // Step 3 — teams (staged locally)
  // { key, name, playerKeys: [...] }
  const [teams, setTeams]       = useState([])

  // Step 2 inner tab + data
  // tab is derived: if no league, force 'guest'; else use user's selection (default 'league')
  const [userPlayerTab, setUserPlayerTab] = useState('league') // user's explicit choice
  const [leaguePlayers, setLPlayers] = useState([])
  const [lpLoading, setLPLoading]    = useState(false)
  const [search, setSearch]          = useState('')
  const [guestName, setGuestName]    = useState('')
  const guestRef = useRef(null)

  // Team modal state
  const [showTeamModal, setShowTeamModal] = useState(false)
  const [editingTeam, setEditingTeam]     = useState(null)

  // Load leagues on mount
  useEffect(() => {
    getMyLeagues()
      .then(setLeagues)
      .catch(console.error)
      .finally(() => setLeaguesLoading(false))
  }, [])

  // Load league players whenever the league changes
  useEffect(() => {
    if (!leagueId) return
    let cancelled = false
    const run = async () => {
      setLPLoading(true)
      try {
        const list = await getLeaguePlayers(leagueId)
        if (!cancelled) setLPlayers(list)
      } catch (err) {
        console.error(err)
      } finally {
        if (!cancelled) setLPLoading(false)
      }
    }
    run()
    return () => { cancelled = true }
  }, [leagueId])

  // ── Derived ──────────────────────────────────────────────────────────────
  const hasLeague = !!leagueId
  const hasProgress = (name.trim() && name !== defaultName) || !!leagueId || players.length > 0 || teams.length > 0
  const canContinueStep0 = name.trim().length > 0
  const canFinish = !saving
  // If no league is linked, force guest tab; otherwise use user's choice.
  const playerTab = hasLeague ? userPlayerTab : 'guest'
  const setPlayerTab = setUserPlayerTab

  const alreadyAddedLeagueIds = useMemo(
    () => new Set(players.map(p => p.leaguePlayerId).filter(Boolean)),
    [players]
  )

  const filteredLeaguePlayers = useMemo(() => {
    const s = search.toLowerCase()
    return leaguePlayers
      .filter(p => !alreadyAddedLeagueIds.has(p.id))
      .filter(p => p.name.toLowerCase().includes(s))
  }, [leaguePlayers, alreadyAddedLeagueIds, search])

  // ── Player mutations (local) ─────────────────────────────────────────────
  const addLeaguePlayer = (p) => {
    setPlayers(prev => [
      ...prev,
      { key: tempKey('p'), name: p.name, leaguePlayerId: p.id, isGuest: false },
    ])
  }
  const addGuest = () => {
    const n = guestName.trim()
    if (!n) return
    setPlayers(prev => [
      ...prev,
      { key: tempKey('p'), name: n, leaguePlayerId: null, isGuest: true },
    ])
    setGuestName('')
    guestRef.current?.focus()
  }
  const removePlayer = (key) => {
    setPlayers(prev => prev.filter(p => p.key !== key))
    // Also clean up team rosters
    setTeams(prev => prev.map(t => ({
      ...t,
      playerKeys: t.playerKeys.filter(k => k !== key),
    })))
  }

  // ── Team mutations (local) ───────────────────────────────────────────────
  const createTeamLocal = (teamName, playerKeys) => {
    setTeams(prev => [
      ...prev,
      { key: tempKey('t'), name: teamName, playerKeys },
    ])
  }
  const updateTeamLocal = (teamKey, teamName, playerKeys) => {
    setTeams(prev => prev.map(t =>
      t.key === teamKey ? { ...t, name: teamName, playerKeys } : t
    ))
  }
  const deleteTeamLocal = (teamKey) => {
    setTeams(prev => prev.filter(t => t.key !== teamKey))
  }

  // ── Navigation ───────────────────────────────────────────────────────────
  const goBack = () => {
    if (step > 0) {
      setStep(step - 1)
      return
    }
    if (hasProgress) setShowDiscard(true)
    else navigate('/')
  }

  const handleDiscard = () => navigate('/')

  // ── Final submit ─────────────────────────────────────────────────────────
  const handleFinish = async () => {
    if (saving) return
    setSaving(true)
    setSaveErr('')
    try {
      // 1) Create the session
      const session = await createFreePlay(name.trim(), leagueId || null)

      // 2) Add players sequentially, mapping temp keys → real IDs
      //    suppressNotify = true here; we'll batch-notify once at the end
      const keyToId = new Map()
      for (const p of players) {
        const saved = await addFreePlayPlayer(session.id, {
          name:           p.name,
          leaguePlayerId: p.leaguePlayerId,
          freePlayName:   session.name,
          suppressNotify: true,
        })
        keyToId.set(p.key, saved.id)
      }

      // 3) Create teams using real player IDs
      for (const t of teams) {
        const realIds = t.playerKeys.map(k => keyToId.get(k)).filter(Boolean)
        await createFreePlayTeam(session.id, t.name, realIds)
      }

      // 4) Batch-notify all league-linked players that were added
      //    (non-blocking — don't fail the wizard if this errors)
      const leaguePlayerIds = players
        .map(p => p.leaguePlayerId)
        .filter(Boolean)
      if (leaguePlayerIds.length > 0) {
        const userId = authSession?.user?.id
        notifyPlayersAddedToFreePlay(session, leaguePlayerIds, userId).catch(console.error)
      }

      // 5) Go to Matches tab
      navigate(`/free-play/${session.id}`, { state: { tab: 'matches' } })
    } catch (err) {
      console.error(err)
      showError(err, 'Failed to create session')
      setSaveErr(err?.message || 'Failed to create session')
      setSaving(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────
  const current = STEPS[step]
  // The staged players and teams in the shape the session's pieces read.
  const asPlayers = players.map(p => ({ ...p, id: p.key }))
  const asTeam = t => ({ ...t, id: t.key, playerIds: t.playerKeys })

  return (
    <div className="screen bg-bg text-text">

      {/* Header: back, step and progress, then the question */}
      <div className="screen__top">
        <div className={`px-4 pt-1 ${DESK_NARROW}`}>
          <div className="flex items-center h-11">
            <button
              type="button"
              onClick={goBack}
              aria-label="Back"
              className="w-10 h-10 -ml-2 flex items-center justify-center bg-transparent border-0 cursor-pointer text-text"
            >
              <ChevronLeft size={26} strokeWidth={2} />
            </button>
          </div>
          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1.5">
            Free play · Step {step + 1} of {totalSteps}
          </div>
          <div className="h-1 bg-alt rounded-full overflow-hidden mb-4">
            <div
              className="h-full bg-accent rounded-full transition-[width] duration-300 ease-in-out"
              style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
            />
          </div>
          <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">{current.title}</h1>
          {current.hint && <p className="m-0 mt-2 text-[15px] text-dim">{current.hint}</p>}
          <div className="h-5" />
        </div>
      </div>

      {/* Body */}
      <main className="screen__body px-4 pb-6 lg:[scrollbar-gutter:stable_both-edges]">
        <div className={WIZ_COL}>

        {/* ══ Step 1: name and league ═══════════════════════════════════ */}
        {step === 0 && (
          <div className="flex flex-col gap-6">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Name</span>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                onFocus={e => e.target.select()}
                onKeyDown={e => e.key === 'Enter' && canContinueStep0 && setStep(1)}
                placeholder="e.g. Sunday at the beach"
                className={FIELD}
              />
            </label>

            {/* League: only when there is one to pick */}
            {leaguesLoading ? (
              <div className="flex flex-wrap gap-2" role="status" aria-label="Loading">
                <Skeleton className="h-11 w-28" rounded="rounded-full" />
                <Skeleton className="h-11 w-36" rounded="rounded-full" />
              </div>
            ) : leagues.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Players from</span>
                <MarcadorPills
                  items={[{ id: '', label: 'Guests only' }, ...leagues.map(l => ({ id: l.id, label: l.name }))]}
                  active={leagueId}
                  onChange={setLeagueId}
                  className="flex-wrap [&>button]:h-11"
                />
                {leagueId && (
                  <p className="m-0 mt-1 text-[14px] text-dim">
                    League players you add get a notification. Guests can still join.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ══ Step 2: players ══════════════════════════════════════════════ */}
        {step === 1 && (
          <div className="flex flex-col gap-6">
            {/* Add first, so the box stays put while the list below grows */}
            <section className="flex flex-col gap-3">
              {hasLeague && (
                <MarcadorPills
                  items={[{ id: 'league', label: 'From league' }, { id: 'guest', label: 'Guest' }]}
                  active={playerTab}
                  onChange={setPlayerTab}
                  className="[&>button]:h-11"
                />
              )}

              {/* League players */}
              {hasLeague && playerTab === 'league' && (
                <>
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search players"
                    aria-label="Search players"
                    className={FIELD}
                  />
                  {lpLoading ? (
                    <div className="flex flex-col gap-2 py-1" role="status" aria-label="Loading">
                      <Skeleton className="h-12 w-full" rounded="rounded-[12px]" />
                      <Skeleton className="h-12 w-full" rounded="rounded-[12px]" />
                      <Skeleton className="h-12 w-full" rounded="rounded-[12px]" />
                    </div>
                  ) : filteredLeaguePlayers.length === 0 ? (
                    <div className="text-center text-[15px] text-dim py-6">
                      {search ? 'No players match your search' : 'Every league player is in'}
                    </div>
                  ) : (
                    <div className="bg-surface rounded-[18px] px-4">
                      {filteredLeaguePlayers.map((p, i) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => addLeaguePlayer(p)}
                          className={`w-full min-h-12 flex items-center gap-3 py-1.5 bg-transparent border-0 text-left cursor-pointer active:opacity-70 ${
                            i < filteredLeaguePlayers.length - 1 ? 'border-b border-line' : ''
                          }`}
                        >
                          <span className="flex-1 min-w-0 truncate text-[16px] font-semibold text-text">{p.name}</span>
                          <span className="shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{p.level || 'beginner'}</span>
                          <span className="shrink-0 text-[15px] font-semibold text-accent">Add</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* Guests */}
              {(playerTab === 'guest' || !hasLeague) && (
                <>
                  <div className="flex gap-2">
                    <input
                      ref={guestRef}
                      value={guestName}
                      onChange={e => setGuestName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && addGuest()}
                      placeholder="Player name, e.g. Maria"
                      aria-label="Player name"
                      className={`${FIELD} flex-1 min-w-0`}
                    />
                    <button
                      type="button"
                      onClick={addGuest}
                      disabled={!guestName.trim()}
                      className="h-12 px-5 rounded-[14px] bg-alt text-text text-[16px] font-bold border-0 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      Add
                    </button>
                  </div>
                </>
              )}
            </section>

            <section>
              <MarcadorTitle aside={players.length ? `${players.length} in` : null}>In the session</MarcadorTitle>
              {players.length === 0 ? (
                <div className="text-[15px] text-dim">Nobody yet.</div>
              ) : (
                <div className="bg-surface rounded-[18px] px-4">
                  {asPlayers.map((p, i) => (
                    <PlayerChip key={p.key} player={p} onRemove={removePlayer} last={i === asPlayers.length - 1} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ══ Step 3: teams (optional) ═════════════════════════════════════ */}
        {step === 2 && (
          <div className="flex flex-col gap-3">
            {teams.length > 0 && (
              <>
                <MarcadorTitle aside={`${teams.length} ${teams.length === 1 ? 'team' : 'teams'}`}>Teams</MarcadorTitle>
                <div className="bg-surface rounded-[18px] px-4">
                  {teams.map((t, i) => (
                    <TeamCard
                      key={t.key}
                      team={asTeam(t)}
                      players={asPlayers}
                      confirmDelete={false}
                      onEdit={() => { setEditingTeam(t); setShowTeamModal(true) }}
                      onDelete={() => deleteTeamLocal(t.key)}
                      last={i === teams.length - 1}
                    />
                  ))}
                </div>
              </>
            )}

            <BigButton variant="soft" onClick={() => { setEditingTeam(null); setShowTeamModal(true) }}>
              New team
            </BigButton>

            {players.length === 0 && (
              <div className="text-[14px] text-dim">
                No players yet. You can add them inside the session.
              </div>
            )}

            {saveError && (
              <div className="text-[14px] text-error">
                <div className="text-[12px] font-semibold tracking-[0.08em] uppercase">Couldn&apos;t create</div>
                {saveError}
              </div>
            )}
          </div>
        )}

        </div>
      </main>

      {/* Footer: one big button */}
      <div className="screen__bottom px-4 py-3 bg-bg">
        <div className={WIZ_COL}>
          {step === 0 && (
            <BigButton onClick={() => setStep(1)} disabled={!canContinueStep0}>Continue</BigButton>
          )}
          {step === 1 && (
            <BigButton onClick={() => setStep(2)}>
              {players.length ? `Continue with ${players.length} ${players.length === 1 ? 'player' : 'players'}` : 'Continue'}
            </BigButton>
          )}
          {step === 2 && (
            <BigButton onClick={handleFinish} disabled={!canFinish}>
              {saving ? 'Creating…' : teams.length === 0 ? 'Skip teams and create' : 'Create session'}
            </BigButton>
          )}
        </div>
      </div>

      {/* Discard confirm */}
      <ConfirmModal
        open={showDiscard}
        title="Discard setup?"
        message="You lose everything you've added so far."
        confirmLabel="Discard"
        onConfirm={handleDiscard}
        onCancel={() => setShowDiscard(false)}
      />

      {/* Team sheet (staged locally, nothing is saved until Create) */}
      {showTeamModal && (
        <TeamModal
          session={{ players: asPlayers, teams }}
          team={editingTeam ? asTeam(editingTeam) : null}
          emptyText="Go back a step and add players first."
          onSave={(teamName, playerKeys) => {
            if (editingTeam) updateTeamLocal(editingTeam.key, teamName, playerKeys)
            else createTeamLocal(teamName, playerKeys)
          }}
          onClose={() => setShowTeamModal(false)}
        />
      )}

    </div>
  )
}
