import { useState } from 'react'
import { AppSheet, AppButton } from '../ui-new'
import { describeTeam } from '../../lib/teamDisplay'
import { isDefaultTeamName } from '../../lib/tournament'
import { MarcadorTable } from './MarcadorParts'

/**
 * Group / round-robin standings in the Marcador look (MarcadorTable): big
 * numbers, the places that go through in orange, the viewer's team on an
 * orange row. Short shows W and L, Full every column.
 *
 * Renaming: an admin taps any team to rename it (renameHint shows "Tap a
 * team to rename it" under the table; pass false on all but the first
 * table); a player gets "Rename your team" under the table. Both open a
 * small sheet with the name field.
 */
export default function StandingsTable({ rows, teams, leaguePlayers, currentUserId, isAdmin, onRenameTeam, view = 'short', qualify = 2, renameHint = true }) {
  const [editing, setEditing] = useState(null) // team being renamed
  const [editName, setEditName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)

  const canEditAny = typeof onRenameTeam === 'function'
  const isMember = team => !!currentUserId && (team?.players || []).some(pid =>
    leaguePlayers?.find(pl => pl.id === pid)?.userId === currentUserId)
  const myTeam = currentUserId
    ? rows.map(r => teams?.find(t => t.id === r.id)).find(t => t && isMember(t)) || null
    : null

  const startEdit = team => {
    setEditing(team)
    // Start empty for an app-made name ("Team 7"): team numbers aren't shown.
    setEditName(isDefaultTeamName(team.name) ? '' : (team.name || ''))
    setSaveError(null)
  }
  const stopEdit = () => { setEditing(null); setSaveError(null) }

  async function handleSave() {
    const trimmed = editName.trim()
    if (!trimmed || !editing) return
    setSaving(true)
    setSaveError(null)
    try {
      await onRenameTeam(editing.id, trimmed)
      setEditing(null)
    } catch (err) {
      setSaveError(err?.message || 'Failed to save. Check your permissions.')
    } finally {
      setSaving(false)
    }
  }

  if (!rows.length) {
    return <div className="bg-surface rounded-[18px] px-4 py-5 text-[15px] text-dim">No results yet.</div>
  }

  const adminRename = canEditAny && isAdmin
  return (
    <>
      <MarcadorTable
        rows={rows}
        teams={teams || []}
        players={leaguePlayers || []}
        myTeamId={myTeam?.id || null}
        cutAfter={qualify}
        view={view}
        onRowClick={adminRename ? (_, team) => team && startEdit(team) : undefined}
      />
      {adminRename && renameHint && <div className="mt-2 text-[13px] text-dim">Tap a team to rename it.</div>}
      {canEditAny && !isAdmin && myTeam && (
        <button
          type="button"
          onClick={() => startEdit(myTeam)}
          className="mt-1 h-11 bg-transparent border-0 p-0 text-[14px] font-semibold text-accent cursor-pointer"
        >
          Rename your team
        </button>
      )}

      <AppSheet open={!!editing} onClose={stopEdit} title="Rename team">
        {editing && (
          <div className="flex flex-col gap-3">
            <span className="text-[15px] text-dim">{describeTeam(editing, leaguePlayers || []).title}</span>
            <label className="flex flex-col">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1.5">Team name</span>
              <input
                autoFocus
                value={editName}
                placeholder="A name for the team"
                onChange={e => { setEditName(e.target.value); setSaveError(null) }}
                onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') stopEdit() }}
                className="h-12 bg-alt rounded-[14px] px-4 text-[16px] text-text border-2 border-transparent focus:border-accent focus:outline-none"
              />
            </label>
            {saveError && <div className="text-[13px] text-error">{saveError}</div>}
            <div className="flex gap-2">
              <AppButton variant="outline" onClick={stopEdit}>Cancel</AppButton>
              <AppButton onClick={handleSave} disabled={saving || !editName.trim()}>
                {saving ? 'Saving…' : 'Save'}
              </AppButton>
            </div>
          </div>
        )}
      </AppSheet>
    </>
  )
}
