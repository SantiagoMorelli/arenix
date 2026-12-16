import { useState } from 'react'
import { Pencil, Check } from 'lucide-react'
import { describeTeam } from '../../lib/teamDisplay'
import TeamName from '../TeamName'

const fmtPd = pd => (pd > 0 ? `+${pd}` : `${pd}`)

/**
 * Group / round-robin standings ("Mixto" style).
 * view="short" → P, W, +/-, Pts · view="full" adds L, PF, PA.
 * The first `qualify` ranks (top 2 go through) get an orange rank number.
 */
export default function StandingsTable({ rows, teams, leaguePlayers, currentUserId, isAdmin, onRenameTeam, view = 'short', qualify = 2 }) {
  const full = view === 'full'
  const num = full ? 'w-7 text-center text-[13px]' : 'w-8 text-center text-[15px]'
  const head = full ? 'w-7 text-center' : 'w-8 text-center'
  const [editingTeamId, setEditingTeamId] = useState(null)
  const [editName, setEditName]           = useState('')
  const [saving, setSaving]               = useState(false)
  const [saveError, setSaveError]         = useState(null)

  const canEditAny = typeof onRenameTeam === 'function'

  async function handleSave(teamId) {
    const trimmed = editName.trim()
    if (!trimmed) return
    setSaving(true)
    setSaveError(null)
    try {
      await onRenameTeam(teamId, trimmed)
      setEditingTeamId(null)
    } catch (err) {
      setSaveError(err?.message || 'Failed to save. Check your permissions.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-surface rounded-[18px] px-4 py-1">
      {/* Column headers */}
      <div className="flex items-center h-9 text-[12px] font-semibold text-dim">
        <span className="w-6">#</span>
        <span className="flex-1">Team</span>
        <span className={head}>P</span>
        <span className={head}>W</span>
        {full && <span className={head}>L</span>}
        {full && <span className={head}>PF</span>}
        {full && <span className={head}>PA</span>}
        <span className={full ? 'w-9 text-center' : 'w-10 text-center'}>+/-</span>
        <span className="w-10 text-right">Pts</span>
      </div>

      {rows.length === 0 ? (
        <div className="text-center text-[15px] text-dim py-4 border-t border-line">No data yet</div>
      ) : rows.map((row, i) => {
        const team = teams?.find(t => t.id === row.id)
        const isMember = canEditAny && team && currentUserId && (team.players || []).some(pid => {
          const p = leaguePlayers?.find(pl => pl.id === pid)
          return p?.userId === currentUserId
        })
        const canEdit   = canEditAny && team && (isAdmin || isMember)
        const isEditing = editingTeamId === row.id

        return (
          <div key={row.id} className="flex items-center min-h-14 border-t border-line">
            <span className={`w-6 text-[15px] font-semibold ${i < qualify ? 'text-accent' : 'text-dim'}`}>
              {i + 1}
            </span>
            <div className="flex-1 min-w-0 py-2 pr-2">
              {isEditing ? (
                <div className="flex flex-col gap-1.5 mb-1">
                  <div className="flex items-center gap-1">
                    <input
                      autoFocus
                      value={editName}
                      onChange={e => { setEditName(e.target.value); setSaveError(null) }}
                      onKeyDown={e => { if (e.key === 'Enter') handleSave(row.id); if (e.key === 'Escape') { setEditingTeamId(null); setSaveError(null) } }}
                      className="w-full min-w-0 bg-bg border border-accent rounded px-1.5 py-1 text-[13px] font-bold text-text outline-none"
                    />
                    <button
                      onClick={() => handleSave(row.id)}
                      disabled={saving || !editName.trim()}
                      className="text-[12px] font-bold text-white bg-accent px-2 py-1 rounded border-0 cursor-pointer disabled:opacity-50"
                    >
                      {saving ? '…' : <Check size={14} strokeWidth={3} />}
                    </button>
                    <button
                      onClick={() => { setEditingTeamId(null); setSaveError(null) }}
                      className="text-[12px] font-semibold text-dim bg-transparent border-0 cursor-pointer px-1"
                    >
                      ✕
                    </button>
                  </div>
                  {saveError && (
                    <div className="text-[12px] text-error font-medium px-0.5">{saveError}</div>
                  )}
                </div>
              ) : (
                <TeamName
                  info={team
                    ? describeTeam(team, leaguePlayers || [])
                    : { badge: null, title: row.name, subtitle: row.playerNames || null }}
                  titleClassName="text-[16px] font-semibold text-text"
                  after={canEdit && (
                    <button
                      onClick={() => { setEditingTeamId(row.id); setEditName(team.name); setSaveError(null) }}
                      className="text-dim hover:text-accent transition-colors bg-transparent border-0 cursor-pointer p-1 -m-1 flex-shrink-0"
                      title="Rename team"
                    >
                      <Pencil size={13} strokeWidth={2} />
                    </button>
                  )}
                />
              )}
            </div>
            <span className={`${num} text-dim`}>{row.wins + row.losses}</span>
            <span className={`${num} text-text`}>{row.wins}</span>
            {full && <span className={`${num} text-text`}>{row.losses}</span>}
            {full && <span className={`${num} text-text`}>{row.pf}</span>}
            {full && <span className={`${num} text-text`}>{row.pa}</span>}
            <span className={`${full ? 'w-9 text-center text-[13px]' : 'w-10 text-center text-[15px]'} text-dim`}>{fmtPd(row.pd)}</span>
            <span className="w-10 text-right font-display text-[26px] leading-none text-accent">{row.pts}</span>
          </div>
        )
      })}
    </div>
  )
}
