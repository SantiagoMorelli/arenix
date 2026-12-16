import { useState } from 'react'
import { MarcadorMenu } from '../Marcador'
import { ConfirmModal } from '../ui-new'
import { describeTeam } from '../../lib/teamDisplay'

/**
 * One team as a list row (Marcador style): the players' names, with the
 * name the admin chose under it. When it can be edited, tapping the row
 * edits it and the ⋯ menu holds Edit and Delete (Delete asks first unless
 * `confirmDelete` is false). (File name kept so imports don't move.)
 */
export default function TeamCard({ team, players, onEdit, onDelete, readonly, last = false, confirmDelete = true }) {
  const [confirmDel, setConfirmDel] = useState(false)
  const info = describeTeam({ ...team, players: team.playerIds || [] }, players)
  const empty = !(team.playerIds || []).some(pid => players.find(p => p.id === pid))

  const body = (
    <span className="flex-1 min-w-0 flex flex-col gap-0.5">
      <span className="text-[16px] font-semibold text-text truncate">{info.title}</span>
      {empty
        ? <span className="text-[13px] text-dim">No players yet</span>
        : info.subtitle && <span className="text-[13px] text-dim truncate">{info.subtitle}</span>}
    </span>
  )

  const askDelete = () => (confirmDelete ? setConfirmDel(true) : onDelete())

  return (
    <div className={`flex items-center gap-2 min-h-[56px] py-1.5 ${last ? '' : 'border-b border-line'}`}>
      {readonly ? body : (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${info.title}`}
          className="flex-1 min-w-0 flex items-center bg-transparent border-0 p-0 text-left cursor-pointer active:opacity-70"
        >
          {body}
        </button>
      )}
      {!readonly && (
        <MarcadorMenu
          ariaLabel={`${info.title} menu`}
          className="-mr-2"
          items={[
            { label: 'Edit team', onClick: onEdit },
            '-',
            { label: 'Delete team', onClick: askDelete, danger: true },
          ]}
        />
      )}
      <ConfirmModal
        open={confirmDel}
        title="Delete team?"
        message={`${info.title} is removed from the session.`}
        confirmLabel="Delete"
        onConfirm={() => { setConfirmDel(false); onDelete() }}
        onCancel={() => setConfirmDel(false)}
      />
    </div>
  )
}
