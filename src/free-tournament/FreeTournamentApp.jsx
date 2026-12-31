/**
 * Free tournament maker: the interactive part of
 * volleyball-tournament-maker.html. No account, no server: everything is
 * kept in this browser (lib/freeTournament.js). Separate from the app on
 * purpose (it doesn't load the app, Supabase or the router).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Trophy, Trash2, ChevronLeft, Pencil } from 'lucide-react'
import {
  createTournament, recordResult, clearResult, loadAll, saveOne, removeOne,
  groupOptions, finalsOptions, cleanTeamNames, roundRobin, teamLabel,
  groupStandings, champion, progress, canEdit, finalsCount, MIN_TEAMS, MAX_TEAMS,
} from '../lib/freeTournament.js'

const card = 'bg-surface border border-line rounded-[18px] p-4'
const btnPrimary = 'h-12 px-5 rounded-[14px] bg-accent text-on-accent font-bold text-[15px] border-0 cursor-pointer disabled:opacity-40 disabled:cursor-default'
const btnGhost = 'h-11 px-4 rounded-[14px] bg-surface text-text font-semibold text-[14px] border border-line cursor-pointer'
const input = 'w-full h-12 px-3.5 rounded-[12px] bg-alt text-text border border-line text-[16px] outline-none focus:border-accent'

function Segmented({ value, options, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 p-1 rounded-[14px] bg-alt">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 min-h-10 px-2 rounded-[11px] text-[14px] font-semibold border-0 cursor-pointer ${
            value === o.value ? 'bg-surface text-text shadow-sm' : 'bg-transparent text-dim'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function SavedNote() {
  return (
    <p className="text-[13px] text-dim m-0">
      Saved only in this browser, on this device. Clearing your browser data deletes it.
    </p>
  )
}

// ─── Setup ────────────────────────────────────────────────────────────────

const FINALS_LABEL = { none: 'No finals', final: 'Final', semis: 'Semis + final' }

function Setup({ onCreate, onCancel }) {
  const [name, setName] = useState('')
  const [teamsText, setTeamsText] = useState('')
  const [numGroups, setNumGroups] = useState(1)
  const [finals, setFinals] = useState('final')
  const [scoring, setScoring] = useState('points')
  const [error, setError] = useState('')

  const names = useMemo(() => cleanTeamNames(teamsText.split('\n')), [teamsText])
  const gOpts = groupOptions(names.length)
  const g = gOpts.includes(numGroups) ? numGroups : 1
  const fOpts = finalsOptions(names.length, g)
  const f = fOpts.includes(finals) ? finals : fOpts.includes('final') ? 'final' : fOpts[0]

  const groupMatches = useMemo(() => {
    if (names.length < MIN_TEAMS) return 0
    const sizes = Array.from({ length: g }, (_, i) => Math.floor(names.length / g) + (i < names.length % g ? 1 : 0))
    return sizes.reduce((s, n) => s + roundRobin(Array.from({ length: n }, (_, i) => i)).flat().length, 0)
  }, [names.length, g])
  const finalsMatches = finalsCount({ finals: f, groups: { length: g } })

  function submit(e) {
    e.preventDefault()
    try {
      onCreate(createTournament({ name, teamNames: names, numGroups: g, finals: f, scoring }))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form onSubmit={submit} className={`${card} sm:p-5 flex flex-col gap-5`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-display font-normal text-[32px] leading-none">New tournament</h2>
        {onCancel && <button type="button" onClick={onCancel} className={btnGhost}>Back</button>}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold">Tournament name</span>
        <input className={input} value={name} onChange={e => setName(e.target.value)} placeholder="Saturday beach cup" maxLength={60} />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold">Teams, one per line</span>
        <textarea
          className={`${input} h-auto min-h-[168px] py-3 leading-snug resize-y`}
          value={teamsText}
          onChange={e => { setTeamsText(e.target.value); setError('') }}
          placeholder={'Ana & Lucas\nMia & Tom\nSofi & Leo\nJess & Sam'}
        />
        <span className="text-[13px] text-dim">
          {names.length} {names.length === 1 ? 'team' : 'teams'}
          {names.length < MIN_TEAMS ? ` · at least ${MIN_TEAMS}` : names.length > MAX_TEAMS ? ` · up to ${MAX_TEAMS}` : ''}
        </span>
      </label>

      {gOpts.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] font-semibold">Format</span>
          <Segmented
            label="Format"
            value={g}
            onChange={setNumGroups}
            options={gOpts.map(n => ({ value: n, label: n === 1 ? 'One table' : `${n} groups` }))}
          />
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold">Finals</span>
        {g > 1 ? (
          <p className="m-0 text-[14px] text-dim">The top 2 of each group play a knockout to the final.</p>
        ) : (
          <Segmented label="Finals" value={f} onChange={setFinals} options={fOpts.map(v => ({ value: v, label: FINALS_LABEL[v] }))} />
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold">Each match</span>
        <Segmented
          label="Each match"
          value={scoring}
          onChange={setScoring}
          options={[{ value: 'points', label: '1 set' }, { value: 'sets', label: 'Best of 3' }]}
        />
      </div>

      {error && <p role="alert" className="m-0 text-[14px] text-error">{error}</p>}

      <div className="flex flex-col gap-2">
        <button type="submit" className={btnPrimary} disabled={names.length < MIN_TEAMS || names.length > MAX_TEAMS}>
          Create the schedule
        </button>
        {names.length >= MIN_TEAMS && names.length <= MAX_TEAMS && (
          <p className="m-0 text-[13px] text-dim text-center">
            {groupMatches + finalsMatches} matches · everyone plays everyone{g > 1 ? ' in their group' : ''}
          </p>
        )}
      </div>
      <SavedNote />
    </form>
  )
}

// ─── Playing ──────────────────────────────────────────────────────────────

function MatchRow({ t, m, onSave, onClear }) {
  const [editing, setEditing] = useState(false)
  const [s1, setS1] = useState('')
  const [s2, setS2] = useState('')
  const [error, setError] = useState('')
  const ready = m.team1 && m.team2
  const open = ready && (!m.played || editing)
  const editable = m.played && canEdit(t, m.id)
  const unit = t.scoring === 'sets' ? 'sets' : 'points'

  function startEdit() {
    setS1(String(m.score1)); setS2(String(m.score2)); setError(''); setEditing(true)
  }
  function save(e) {
    e.preventDefault()
    const err = onSave(m.id, s1, s2)
    if (err) { setError(err); return }
    setEditing(false); setS1(''); setS2(''); setError('')
  }

  const name = id => (id ? teamLabel(t, id) : 'TBD')
  const won = side => m.played && (side === 1 ? m.score1 > m.score2 : m.score2 > m.score1)

  if (!open) {
    return (
      <div className="flex items-center gap-3 py-2.5 border-b border-line last:border-b-0">
        <div className="flex-1 min-w-0 text-[15px]">
          <div className={`truncate ${won(1) ? 'font-bold' : ''} ${!m.team1 ? 'text-dim' : ''}`}>{name(m.team1)}</div>
          <div className={`truncate ${won(2) ? 'font-bold' : ''} ${!m.team2 ? 'text-dim' : ''}`}>{name(m.team2)}</div>
        </div>
        {m.played && (
          <div className="font-display text-[22px] leading-[1.1] text-right tabular-nums">
            <div className={won(1) ? 'text-accent' : ''}>{m.score1}</div>
            <div className={won(2) ? 'text-accent' : ''}>{m.score2}</div>
          </div>
        )}
        {editable && (
          <button type="button" onClick={startEdit} aria-label="Change result" className="w-10 h-10 grid place-items-center rounded-full bg-alt text-dim border-0 cursor-pointer">
            <Pencil size={16} />
          </button>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={save} className="py-2.5 border-b border-line last:border-b-0">
      <div className="flex items-center gap-2">
        <label className="flex-1 min-w-0 text-[15px] truncate" htmlFor={`${m.id}-1`}>{name(m.team1)}</label>
        <input id={`${m.id}-1`} className="w-16 h-11 rounded-[10px] bg-alt border border-line text-center text-[18px] text-text outline-none focus:border-accent"
          inputMode="numeric" pattern="[0-9]*" value={s1} onChange={e => setS1(e.target.value.replace(/\D/g, ''))} aria-label={`${name(m.team1)} ${unit}`} />
      </div>
      <div className="flex items-center gap-2 mt-1.5">
        <label className="flex-1 min-w-0 text-[15px] truncate" htmlFor={`${m.id}-2`}>{name(m.team2)}</label>
        <input id={`${m.id}-2`} className="w-16 h-11 rounded-[10px] bg-alt border border-line text-center text-[18px] text-text outline-none focus:border-accent"
          inputMode="numeric" pattern="[0-9]*" value={s2} onChange={e => setS2(e.target.value.replace(/\D/g, ''))} aria-label={`${name(m.team2)} ${unit}`} />
      </div>
      {error && <p role="alert" className="m-0 mt-1.5 text-[13px] text-error">{error}</p>}
      <div className="flex gap-2 mt-2 justify-end">
        {editing && (
          <>
            <button type="button" className={btnGhost} onClick={() => { onClear(m.id); setEditing(false) }}>Clear</button>
            <button type="button" className={btnGhost} onClick={() => setEditing(false)}>Cancel</button>
          </>
        )}
        <button type="submit" className={`${btnPrimary} h-11`} disabled={s1 === '' || s2 === ''}>Save {t.scoring === 'sets' ? 'sets' : 'score'}</button>
      </div>
    </form>
  )
}

function Table({ t, group }) {
  const rows = groupStandings(t, group)
  return (
    <table className="w-full border-collapse text-[14px]">
      <thead>
        <tr className="text-[11px] font-bold tracking-[.08em] uppercase text-dim">
          <th className="text-left py-1.5 pr-1 w-6"></th>
          <th className="text-left py-1.5">Team</th>
          <th className="text-right py-1.5 px-1.5">P</th>
          <th className="text-right py-1.5 px-1.5">W</th>
          <th className="text-right py-1.5 px-1.5">L</th>
          <th className="text-right py-1.5 pl-1.5">+/−</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.teamId} className="border-t border-line">
            <td className="py-2 pr-1 font-display text-[18px] text-dim">{i + 1}</td>
            <td className="py-2 font-semibold truncate max-w-[160px]">{teamLabel(t, r.teamId)}</td>
            <td className="py-2 px-1.5 text-right tabular-nums">{r.played}</td>
            <td className="py-2 px-1.5 text-right tabular-nums">{r.wins}</td>
            <td className="py-2 px-1.5 text-right tabular-nums">{r.losses}</td>
            <td className="py-2 pl-1.5 text-right tabular-nums">{r.pd > 0 ? `+${r.pd}` : r.pd}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Play({ t, onChange, onBack, onNew }) {
  const [tab, setTab] = useState('matches')
  const champ = champion(t)
  const { played, total } = progress(t)

  function save(id, s1, s2) {
    try { onChange(recordResult(t, id, s1, s2)); return null } catch (err) { return err.message }
  }
  function clear(id) {
    try { onChange(clearResult(t, id)) } catch { /* nothing to clear */ }
  }

  const rounds = t.groups.length === 1
    ? [...new Set(t.groups[0].matches.map(m => m.round))].map(r => ({
        key: `r${r}`, title: `Round ${r}`, matches: t.groups[0].matches.filter(m => m.round === r),
      }))
    : t.groups.map(gr => ({ key: gr.id, title: gr.name, matches: gr.matches }))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="All tournaments" className="w-10 h-10 grid place-items-center rounded-full bg-alt text-text border-0 cursor-pointer shrink-0">
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0">
          <h2 className="m-0 font-display font-normal text-[30px] leading-none truncate">{t.name}</h2>
          <div className="text-[13px] text-dim">{played} of {total} matches played</div>
        </div>
      </div>

      {champ && (
        <div className={`${card} flex flex-col gap-3`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-accent text-on-accent grid place-items-center shrink-0"><Trophy size={24} /></div>
            <div className="min-w-0">
              <div className="text-[12px] font-bold tracking-[.08em] uppercase text-dim">Champion</div>
              <div className="font-display text-[30px] leading-none truncate">{teamLabel(t, champ)}</div>
            </div>
          </div>
          <div className="border-t border-line pt-3">
            <p className="m-0 mb-3 text-[14px]">
              Next time, let each referee score their court live on their phone, keep a league table across tournaments and give players their stats.
            </p>
            <a href="/signup" className={`${btnPrimary} inline-flex items-center justify-center no-underline w-full`}>
              Create a free account
            </a>
            <button type="button" onClick={onNew} className={`${btnGhost} w-full mt-2`}>New tournament</button>
          </div>
        </div>
      )}

      <Segmented label="View" value={tab} onChange={setTab} options={[{ value: 'matches', label: 'Matches' }, { value: 'table', label: 'Table' }]} />

      {tab === 'matches' ? (
        <>
          {rounds.map(r => (
            <section key={r.key} className={card}>
              <h3 className="m-0 mb-1 text-[12px] font-bold tracking-[.08em] uppercase text-dim">{r.title}</h3>
              {r.matches.map(m => <MatchRow key={m.id} t={t} m={m} onSave={save} onClear={clear} />)}
            </section>
          ))}
          {t.knockout?.rounds.map(r => (
            <section key={r.id} className={card}>
              <h3 className="m-0 mb-1 text-[12px] font-bold tracking-[.08em] uppercase text-accent">{r.name}</h3>
              {r.matches.map(m => <MatchRow key={m.id} t={t} m={m} onSave={save} onClear={clear} />)}
            </section>
          ))}
          {!t.knockout && t.finals !== 'none' && (
            <p className="m-0 text-[13px] text-dim text-center">
              The {t.finals === 'final' ? 'final is' : 'finals are'} drawn from the table when the last match is in.
            </p>
          )}
        </>
      ) : (
        t.groups.map(gr => (
          <section key={gr.id} className={card}>
            {t.groups.length > 1 && <h3 className="m-0 mb-1 text-[12px] font-bold tracking-[.08em] uppercase text-dim">{gr.name}</h3>}
            <Table t={t} group={gr} />
          </section>
        )).concat(
          <p key="ties" className="m-0 text-[13px] text-dim">
            Ties: wins between the tied teams, then their point difference in those matches, then total point difference, then points scored.
          </p>
        )
      )}

      <SavedNote />
    </div>
  )
}

// ─── Saved list ───────────────────────────────────────────────────────────

function SavedList({ list, onOpen, onDelete, onNew }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-display font-normal text-[32px] leading-none">Your tournaments</h2>
        <button type="button" onClick={onNew} className={btnPrimary}>New</button>
      </div>
      {list.map(t => {
        const { played, total } = progress(t)
        const champ = champion(t)
        return (
          <div key={t.id} className={`${card} flex items-center gap-3`}>
            <button type="button" onClick={() => onOpen(t.id)} className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer text-text">
              <div className="font-bold text-[16px] truncate">{t.name}</div>
              <div className="text-[13px] text-dim truncate">
                {champ ? `Won by ${teamLabel(t, champ)}` : `${played} of ${total} matches played`} · {t.teams.length} teams
              </div>
            </button>
            <button type="button" aria-label={`Delete ${t.name}`} onClick={() => onDelete(t)} className="w-10 h-10 grid place-items-center rounded-full bg-alt text-dim border-0 cursor-pointer shrink-0">
              <Trash2 size={16} />
            </button>
          </div>
        )
      })}
      <SavedNote />
    </div>
  )
}

// ─── App ──────────────────────────────────────────────────────────────────

export default function FreeTournamentApp() {
  const [list, setList] = useState(() => loadAll())
  const [currentId, setCurrentId] = useState(() => loadAll()[0]?.id ?? null)
  const [view, setView] = useState(() => (loadAll().length ? 'play' : 'setup'))
  const [saveFailed, setSaveFailed] = useState(false)
  const current = list.find(t => t.id === currentId) || null

  // Another tab changed the saved tournaments.
  useEffect(() => {
    const onStorage = () => setList(loadAll())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // On a change of screen (not on first load), bring the tool's top into view.
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    const top = document.getElementById('tool')?.getBoundingClientRect().top
    if (top != null && top < 0) window.scrollBy({ top: top - 12 })
  }, [view, currentId])

  function persist(t) {
    setSaveFailed(!saveOne(t))
    setList(prev => [t, ...prev.filter(x => x.id !== t.id)])
  }

  function del(t) {
    if (!window.confirm(`Delete "${t.name}"? This can't be undone.`)) return
    removeOne(t.id)
    const rest = list.filter(x => x.id !== t.id)
    setList(rest)
    if (currentId === t.id) setCurrentId(null)
    if (!rest.length) setView('setup')
  }

  return (
    <div className="flex flex-col gap-3">
      {saveFailed && (
        <p role="alert" className="m-0 text-[14px] text-error">
          This browser isn't saving (private mode or full storage). Keep this tab open until you finish.
        </p>
      )}
      {view === 'setup' && (
        <Setup
          onCancel={list.length ? () => setView('list') : null}
          onCreate={t => { persist(t); setCurrentId(t.id); setView('play') }}
        />
      )}
      {view === 'play' && current && (
        <Play t={current} onChange={persist} onBack={() => setView('list')} onNew={() => setView('setup')} />
      )}
      {(view === 'list' || (view === 'play' && !current)) && (
        list.length
          ? <SavedList list={list} onOpen={id => { setCurrentId(id); setView('play') }} onDelete={del} onNew={() => setView('setup')} />
          : <Setup onCreate={t => { persist(t); setCurrentId(t.id); setView('play') }} />
      )}
    </div>
  )
}
