import { Volleyball, Link2, Unlink, ShieldCheck, ClipboardList, Video, Play, Trophy, Zap, UserPlus, Users, Bell } from 'lucide-react'
import { supabase } from '../lib/supabase'

const NOTIF_CATEGORY = {
  match_result:        'match_reminders',
  scorer_assigned:     'match_reminders',
  camera_assigned:     'match_reminders',
  tournament_started:  'tournament_updates',
  tournament_finished: 'tournament_updates',
  league_welcome:      'league_invites',
  member_joined:       'league_invites',
  role_admin:          'league_invites',
  profile_linked:      'league_invites',
  profile_unlinked:    'league_invites',
  free_play_added:     'league_invites',
}

/** Returns true if the notification type is allowed by the user's prefs object. */
export function isNotifAllowed(type, prefs) {
  if (!prefs) return true
  const category = NOTIF_CATEGORY[type]
  if (!category) return true
  return prefs[category] !== false
}

export const NOTIF_META = {
  league_welcome:      { icon: Volleyball,   iconBg: 'bg-accent/15 text-accent' },
  profile_linked:      { icon: Link2,        iconBg: 'bg-free/15 text-free' },
  profile_unlinked:    { icon: Unlink,       iconBg: 'bg-alt text-dim' },
  role_admin:          { icon: ShieldCheck,  iconBg: 'bg-accent/15 text-accent' },
  scorer_assigned:     { icon: ClipboardList, iconBg: 'bg-alt text-text' },
  camera_assigned:     { icon: Video,        iconBg: 'bg-alt text-text' },
  tournament_started:  { icon: Play,         iconBg: 'bg-success/15 text-success' },
  tournament_finished: { icon: Trophy,       iconBg: 'bg-success/15 text-success' },
  match_result:        { icon: Zap,          iconBg: 'bg-accent/15 text-accent' },
  member_joined:       { icon: UserPlus,     iconBg: 'bg-free/15 text-free' },
  free_play_added:     { icon: Users,        iconBg: 'bg-free/15 text-free' },
}

export const NOTIF_FALLBACK = { icon: Bell, iconBg: 'bg-alt text-dim' }

/** Older notifications were saved with emojis in their text; hide them on screen. */
export function stripEmoji(text) {
  if (!text) return text
  return text.replace(/\uFE0F/g, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s{2,}/g, ' ').trim()
}

export function formatRelativeTime(isoString) {
  const diff = Date.now() - new Date(isoString).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)  return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export async function getMyNotifications() {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) { console.error('getMyNotifications:', error); return [] }
  return data
}

export async function markRead(id) {
  await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', id)
}

export async function markAllRead() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', user.id)
    .eq('read', false)
}

export async function createNotification(userId, type, title, body, data = null) {
  const { error } = await supabase
    .from('notifications')
    .insert({ user_id: userId, type, title, body, data })

  if (error) console.error('createNotification:', error)
}

/**
 * Broadcast a notification to every member of a league.
 * Pass filterFn to restrict to a subset (e.g. only admins).
 */
export async function createNotificationsForLeagueMembers(
  leagueId,
  type,
  title,
  body,
  data = null,
  filterFn = null,
) {
  const { data: rows, error } = await supabase
    .from('league_member_roles')
    .select('user_id')
    .eq('league_id', leagueId)

  if (error) { console.error('createNotificationsForLeagueMembers fetch:', error); return }

  let userIds = [...new Set(rows.map(r => r.user_id))]
  if (filterFn) userIds = userIds.filter(filterFn)
  if (userIds.length === 0) return

  const { error: insertError } = await supabase
    .from('notifications')
    .insert(userIds.map(user_id => ({ user_id, type, title, body, data })))

  if (insertError) console.error('createNotificationsForLeagueMembers insert:', insertError)
}

export function getNotificationTarget(notif) {
  const { leagueId, tournamentId } = notif.data || {}

  switch (notif.type) {
    case 'league_welcome':
    case 'scorer_assigned':
    case 'camera_assigned':
      return leagueId ? { path: `/league/${leagueId}` } : null
    case 'profile_linked':
    case 'profile_unlinked':
    case 'member_joined':
      return leagueId ? { path: `/league/${leagueId}`, state: { tab: 'players' } } : null
    case 'role_admin':
      return leagueId ? { path: `/league/${leagueId}`, state: { tab: 'settings' } } : null
    case 'tournament_started':
      if (leagueId && tournamentId) return { path: `/league/${leagueId}/tournament/${tournamentId}` }
      return leagueId ? { path: `/league/${leagueId}` } : null
    case 'tournament_finished':
      if (leagueId && tournamentId) return { path: `/league/${leagueId}/tournament/${tournamentId}`, state: { tab: 'standings' } }
      return leagueId ? { path: `/league/${leagueId}` } : null
    case 'match_result':
      if (leagueId && tournamentId) return { path: `/league/${leagueId}/tournament/${tournamentId}`, state: { tab: 'standings' } }
      return leagueId ? { path: `/league/${leagueId}` } : null
    case 'free_play_added': {
      const { freePlayId } = notif.data || {}
      return freePlayId ? { path: `/free-play/${freePlayId}` } : null
    }
    default:
      return null
  }
}

/**
 * Subscribe to new notifications for a user via Supabase Realtime.
 * Returns an unsubscribe function.
 */
export function subscribeToNotifications(userId, onNew) {
  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event:  'INSERT',
        schema: 'public',
        table:  'notifications',
        filter: `user_id=eq.${userId}`,
      },
      payload => onNew(payload.new),
    )
    .subscribe()

  return () => supabase.removeChannel(channel)
}
