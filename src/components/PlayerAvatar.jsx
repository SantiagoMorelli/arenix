import { playerAvatarStyle, playerInitials } from '../lib/utils'

/**
 * PlayerAvatar — the player's profile photo when they have one, otherwise
 * their initials on a colour picked from their id (the look used before).
 *
 * Props:
 *   player     league player ({ id, name, displayName, avatarUrl })
 *   label      name the initials come from (defaults to displayName/name)
 *   className  size, shape and text classes, e.g. "w-9 h-9 rounded-full text-[14px]"
 */
export default function PlayerAvatar({ player, label, className = '' }) {
  const name = label || player?.displayName || player?.name || '?'
  const photo = player?.avatarUrl?.startsWith('http') ? player.avatarUrl : null

  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        loading="lazy"
        className={`object-cover shrink-0 ${className}`}
      />
    )
  }

  return (
    <div
      className={`flex items-center justify-center font-semibold text-white shrink-0 ${className}`}
      style={playerAvatarStyle(player?.id || name)}
    >
      {playerInitials(name)}
    </div>
  )
}
