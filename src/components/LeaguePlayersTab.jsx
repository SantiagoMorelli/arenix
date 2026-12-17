import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import AddPlayerSheet from './AddPlayerSheet'
import { AppSheet, ConfirmModal } from './ui-new'
import { MarcadorTitle, MarcadorFigure, MarcadorEmpty } from './Marcador'
import { useToast } from '../contexts/ToastContext'

// ── Shared data ────────────────────────────────────────────────────────────────
const GENDERS      = [{ k: 'F', l: 'Female' }, { k: 'M', l: 'Male' }, { k: 'X', l: 'Other' }]
const LEVELS       = ['Beginner', 'Intermediate', 'Advanced']
const GENDER_LABEL = { F: 'Female', M: 'Male', X: 'Other', male: 'Male', female: 'Female', other: 'Other' }
const levelCap     = v => (v ? v[0].toUpperCase() + v.slice(1) : '—')
const nameOf       = p => p.displayName || p.name || 'Unknown'
const eloOf        = p => Math.round(p.elo ?? 1000)

/** Kicker label above a field. */
function FieldLabel({ children }) {
  return <span className="block text-[12px] font-semibold tracking-[0.08em] uppercase text-dim mb-1.5">{children}</span>
}

/** Pills to pick one value; the picked one orange. */
function PillChoice({ options, value, onPick, disabled }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          onClick={() => !disabled && onPick(o.value)}
          disabled={disabled}
          className={`h-10 px-4 rounded-full border-0 text-[15px] font-semibold transition-colors disabled:opacity-50 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${
            value === o.value ? 'bg-accent text-on-accent' : 'bg-bg text-dim'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** One text-only action row inside a sheet card. */
function ActionRow({ children, onClick, danger, last }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full min-h-12 px-4 text-left text-[16px] font-semibold bg-transparent border-0 cursor-pointer active:opacity-70 ${danger ? 'text-error' : 'text-text'} ${last ? '' : 'border-b border-line'}`}
    >
      {children}
    </button>
  )
}

// ── PlayerDetailSheet ──────────────────────────────────────────────────────────
/**
 * What an admin opens a player for: who it is (linked account or guest),
 * their Elo and level in big type, then the few details and the actions as
 * plain rows. Remove sits at the bottom in red.
 */
function PlayerDetailSheet({ player, onClose, onSave, onLink, onUnlink, onRemove }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState(null)
  const navigate              = useNavigate()

  const PROFILE_TO_SEX = { male: 'M', female: 'F', other: 'X' }

  useEffect(() => {
    if (player) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- load the draft when the sheet opens for a player
      setDraft({
        name:     player.fullName || player.name || '',
        nickname: player.nickname || '',
        gender:   player.sex || PROFILE_TO_SEX[player.gender] || '',
        level:    player.level || 'beginner',
      })
      setEditing(false)
    }
  }, [player?.id])

  if (!player || !draft) return null
  const isLinked = !!player.userId
  const gender   = (isLinked ? GENDER_LABEL[player.gender] || GENDER_LABEL[player.sex] : GENDER_LABEL[player.sex]) || '—'

  function handleSave() {
    onSave({ name: draft.name, nickname: draft.nickname, sex: draft.gender || null, level: draft.level })
    setEditing(false)
  }

  const inputCls = `w-full h-12 border border-transparent rounded-[14px] px-4 text-[16px] text-text bg-bg outline-none placeholder:text-dim/60 ${isLinked ? 'opacity-50 cursor-not-allowed' : 'focus:border-accent'}`

  return (
    <AppSheet open={!!player} onClose={onClose} title={editing ? 'Edit player' : nameOf(player)}>
      {!editing ? (
        <>
          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase -mt-2 mb-4 truncate text-dim">
            {isLinked ? `Linked account${player.email ? ` · ${player.email}` : ''}` : 'Guest player · no account'}
          </div>

          <div className="flex gap-4 mb-4">
            <MarcadorFigure value={eloOf(player)} label="Elo" />
            <MarcadorFigure value={levelCap(player.level)} label="Level" />
          </div>

          <div className="bg-bg rounded-[18px] px-4 mb-3">
            {[
              // The full name only when the title shows another name.
              (player.fullName || player.name) !== nameOf(player) && { label: 'Full name', value: player.fullName || player.name },
              { label: 'Nickname',  value: player.nickname || '—' },
              { label: 'Gender',    value: gender },
            ].filter(Boolean).map((r, i, arr) => (
              <div key={r.label} className={`flex items-center gap-3 min-h-12 ${i < arr.length - 1 ? 'border-b border-line' : ''}`}>
                <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim w-24 shrink-0">{r.label}</span>
                <span className="flex-1 min-w-0 text-right text-[16px] text-text truncate">{r.value}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setEditing(true)}
            className="w-full h-12 mb-3 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer"
          >
            Edit details
          </button>

          <div className="bg-bg rounded-[18px] overflow-hidden">
            <ActionRow onClick={() => { onClose(); navigate(`/league/${player.leagueId}/player/${player.id}`) }}>
              View profile
            </ActionRow>
            {isLinked
              ? <ActionRow onClick={onUnlink}>Unlink account</ActionRow>
              : <ActionRow onClick={onLink}>Link to a member</ActionRow>}
            <ActionRow onClick={onRemove} danger last>Remove from league</ActionRow>
          </div>
        </>
      ) : (
        <>
          {isLinked && (
            <p className="m-0 mb-4 text-[14px] text-dim leading-relaxed">
              This player has an account, so they manage their own details. You can only change their level here.
            </p>
          )}
          <div className="flex flex-col gap-4 mb-6">
            <label className="block">
              <FieldLabel>Full name</FieldLabel>
              <input
                value={draft.name}
                onChange={e => setDraft({ ...draft, name: e.target.value })}
                disabled={isLinked}
                className={inputCls}
              />
            </label>
            <label className="block">
              <FieldLabel>Nickname</FieldLabel>
              <input
                value={draft.nickname}
                onChange={e => setDraft({ ...draft, nickname: e.target.value })}
                placeholder="Optional"
                disabled={isLinked}
                className={inputCls}
              />
            </label>
            <div>
              <FieldLabel>Gender</FieldLabel>
              <PillChoice
                options={GENDERS.map(g => ({ value: g.k, label: g.l }))}
                value={draft.gender}
                onPick={k => setDraft({ ...draft, gender: k })}
                disabled={isLinked}
              />
            </div>
            <div>
              <FieldLabel>Level</FieldLabel>
              <PillChoice
                options={LEVELS.map(lv => ({ value: lv.toLowerCase(), label: lv }))}
                value={draft.level}
                onPick={lv => setDraft({ ...draft, level: lv })}
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="flex-1 h-12 rounded-[14px] bg-alt text-text text-[16px] font-bold cursor-pointer border-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!draft.name.trim()}
              className="flex-1 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold cursor-pointer border-0 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </>
      )}
    </AppSheet>
  )
}

// ── LinkSheet ──────────────────────────────────────────────────────────────────
/** Pick which league member plays as this guest player. */
function LinkSheet({ player, members, onCancel, onConfirm }) {
  const [selectedUserId, setSelectedUserId] = useState('')

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the pick when a different player opens
  useEffect(() => { setSelectedUserId('') }, [player?.id])

  if (!player) return null

  return (
    <AppSheet open onClose={onCancel} title="Link account">
      <p className="m-0 mb-4 text-[15px] text-dim">
        Who plays as <span className="font-semibold text-text">{nameOf(player)}</span>? Pick their account.
      </p>

      {members.length === 0 ? (
        <div className="bg-bg rounded-[18px] px-5 py-6 mb-6 flex flex-col items-center text-center gap-1.5">
          <span className="font-display text-[26px] leading-none text-text">No one to link</span>
          <span className="text-[14px] text-dim max-w-[280px]">Every member already has a player. Share the join link so they can join first.</span>
        </div>
      ) : (
        <div className="bg-bg rounded-[18px] px-2 py-1 mb-6">
          {members.map((m, i, arr) => {
            const on = selectedUserId === m.userId
            return (
              <button
                key={m.userId}
                type="button"
                onClick={() => setSelectedUserId(m.userId)}
                aria-pressed={on}
                className={`w-full flex items-center gap-3 px-2 py-2.5 min-h-12 border-0 text-left cursor-pointer ${on ? 'bg-alt rounded-[12px]' : 'bg-transparent'} ${i < arr.length - 1 && !on ? 'border-b border-line' : ''}`}
              >
                <span className="flex-1 min-w-0">
                  <span className={`block text-[16px] truncate ${on ? 'font-bold text-accent' : 'font-semibold text-text'}`}>{m.fullName || 'Unknown'}</span>
                  <span className="block text-[14px] text-dim">{levelCap(m.role)}</span>
                </span>
                {on && <span className="shrink-0 text-[12px] font-semibold tracking-[0.08em] uppercase text-accent">Picked</span>}
              </button>
            )
          })}
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 h-12 rounded-[14px] bg-alt text-text text-[16px] font-bold cursor-pointer border-0"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => selectedUserId && onConfirm(selectedUserId)}
          disabled={!selectedUserId}
          className="flex-1 h-12 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold cursor-pointer border-0 disabled:opacity-50"
        >
          Link
        </button>
      </div>
    </AppSheet>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────
/**
 * Players tab (admins): a search, an Add button and one list sorted by Elo.
 * Each row is the name first, then in words whether it's a linked account or
 * a guest and the level, with the Elo in big type. A tap opens the player's
 * sheet with every action (edit, link/unlink, profile, remove).
 */
export default function LeaguePlayersTab({ league, isAdmin, onAdd, onDelete, onUpdate, showTitle = true }) {
  const { showSuccess } = useToast()
  const [search,      setSearch]      = useState('')
  const [selectedId,  setSelectedId]  = useState(null)
  const [confirm,     setConfirm]     = useState(null) // { kind: 'remove'|'unlink', player }
  const [linkTarget,  setLinkTarget]  = useState(null) // player being linked
  const [showAdd,     setShowAdd]     = useState(false)

  const allPlayers  = league?.players || []
  const linkedCount = allPlayers.filter(p => !!p.userId).length

  // Members not yet linked to any player
  const unlinkedMembers = (league?.members || []).filter(m =>
    !allPlayers.some(p => p.userId === m.userId)
  )

  const filtered = search.trim()
    ? allPlayers.filter(p => (p.displayName || p.name || '').toLowerCase().includes(search.toLowerCase()))
    : allPlayers
  const sorted = [...filtered].sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000))

  const selected = allPlayers.find(p => p.id === selectedId) || null

  // onUpdate / onDelete return false when they failed (they show the error
  // themselves), so "Done" only shows when the change went through.
  async function handleSavePlayer(patch) {
    const ok = await onUpdate(selectedId, patch)
    if (ok !== false) showSuccess('Player updated')
  }

  async function handleConfirm() {
    if (!confirm) return
    if (confirm.kind === 'remove') {
      const ok = await onDelete(confirm.player.id)
      if (ok !== false) {
        setSelectedId(null)
        showSuccess('Player removed')
      }
    } else {
      const ok = await onUpdate(confirm.player.id, { userId: null })
      if (ok !== false) showSuccess('Account unlinked')
    }
    setConfirm(null)
  }

  async function handleLinkConfirm(userId) {
    if (!linkTarget) return
    const ok = await onUpdate(linkTarget.id, { userId })
    if (ok !== false) {
      setLinkTarget(null)
      showSuccess('Account linked')
    }
  }

  const confirmName = confirm ? nameOf(confirm.player) : ''

  return (
    <div className="pt-1">
      {showTitle && (
        <MarcadorTitle aside={isAdmin && allPlayers.length ? `${linkedCount} of ${allPlayers.length} linked` : null}>
          Players
        </MarcadorTitle>
      )}

      {/* Search + Add */}
      <div className="flex gap-2 mb-4">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={`Search ${allPlayers.length} players`}
          aria-label="Search players"
          className="flex-1 min-w-0 h-12 bg-surface rounded-[14px] px-4 text-[16px] text-text outline-none border border-transparent focus:border-accent placeholder:text-dim/60"
        />
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="h-12 px-5 rounded-[14px] bg-accent text-on-accent text-[16px] font-bold border-0 cursor-pointer shrink-0 active:opacity-90"
          >
            Add player
          </button>
        )}
      </div>

      {/* Player list (two columns on laptops) */}
      {sorted.length === 0 ? (
        <MarcadorEmpty
          title={search.trim() ? 'No players found' : 'No players yet'}
          text={search.trim() ? 'Try another name.' : isAdmin ? 'Tap Add player to add the first one.' : null}
        />
      ) : (
        <div className="bg-surface rounded-[18px] px-4 lg:grid lg:grid-cols-2 lg:gap-x-8 [&>*:last-child]:border-b-0 lg:[&>*:nth-last-child(2):nth-child(odd)]:border-b-0">
          {sorted.map(p => {
            const Tag = isAdmin ? 'button' : 'div'
            return (
              <Tag
                key={p.id}
                {...(isAdmin ? { type: 'button', onClick: () => setSelectedId(p.id) } : {})}
                className={`w-full flex items-center gap-3 py-3 border-0 border-b border-line bg-transparent text-left ${isAdmin ? 'cursor-pointer active:opacity-70' : ''}`}
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-[16px] font-semibold text-text truncate">{nameOf(p)}</span>
                  {isAdmin && (
                    <span className="block text-[14px] text-dim truncate">
                      {p.userId ? 'Linked' : 'Guest'}
                      {p.level ? ` · ${levelCap(p.level)}` : ''}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-display text-[24px] leading-none text-text">{eloOf(p)}</span>
              </Tag>
            )
          })}
        </div>
      )}

      <PlayerDetailSheet
        player={selected}
        onClose={() => setSelectedId(null)}
        onSave={handleSavePlayer}
        onLink={() => setLinkTarget(selected)}
        onUnlink={() => setConfirm({ kind: 'unlink', player: selected })}
        onRemove={() => setConfirm({ kind: 'remove', player: selected })}
      />

      <ConfirmModal
        open={!!confirm}
        title={confirm?.kind === 'remove' ? 'Remove player?' : 'Unlink account?'}
        message={confirm?.kind === 'remove'
          ? `This takes ${confirmName} out of the league. Their match history is kept.`
          : `The account stays, but ${confirmName} becomes a guest player you manage.`}
        confirmLabel={confirm?.kind === 'remove' ? 'Remove' : 'Unlink'}
        confirmVariant="error"
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
      />

      <LinkSheet
        player={linkTarget}
        members={unlinkedMembers}
        onCancel={() => setLinkTarget(null)}
        onConfirm={handleLinkConfirm}
      />

      <AddPlayerSheet
        open={showAdd}
        onClose={() => setShowAdd(false)}
        onAdd={onAdd}
      />
    </div>
  )
}
