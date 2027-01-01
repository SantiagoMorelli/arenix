/**
 * inviteService — league invite-code management and member role/permission helpers.
 */
import { supabase } from '../lib/supabase'

// Default permissions per role.
// score_match is NOT included for player — it must be granted explicitly.
const ROLE_PERMISSIONS = {
  admin:  ['manage_league', 'create_tournament', 'invite_players', 'score_match', 'edit_profile'],
  player: ['edit_profile'],
  viewer: ['edit_profile'],
  member: ['edit_profile'],
}

/**
 * Look up a league by its invite code.
 * Returns { id, name, season } or null if not found.
 */
export async function getLeagueByInviteCode(code) {
  const { data, error } = await supabase
    .from('leagues')
    .select('id, name, season')
    .eq('invite_code', code.toUpperCase())
    .single()

  if (error) return null
  return data
}

/**
 * Resolve an invite code to a league id only.
 * Works for anon (public leagues) and authenticated users.
 * Returns the league id string, or null if not found.
 */
export async function getLeagueIdByInviteCode(code) {
  const { data, error } = await supabase
    .from('leagues')
    .select('id, visibility')
    .eq('invite_code', code.toUpperCase())
    .single()

  if (error || !data) return null
  return data
}

/**
 * True when the user already belongs to the league (any role), or is a
 * superadmin, who can open every league. Used by league links to decide
 * between the league and its invite screen.
 */
export async function isLeagueMember(leagueId, userId) {
  if (!leagueId || !userId) return false
  const [{ data: role }, { data: profile }] = await Promise.all([
    supabase.from('league_member_roles').select('role')
      .eq('league_id', leagueId).eq('user_id', userId).limit(1).maybeSingle(),
    supabase.from('profiles').select('is_super_admin').eq('id', userId).maybeSingle(),
  ])
  return !!role || !!profile?.is_super_admin
}

/**
 * Join a league as 'player' (default role for invite links).
 * Safely handles the case where the user is already a member.
 */
/**
 * Join a league as 'player' (default role for invite links).
 * Superadmins can call this directly without an invite code — the platform
 * grants them access to all leagues regardless, but calling joinLeague
 * formally sets up their role and permission rows.
 */
export async function joinLeague(leagueId) {
  const { data: { user } } = await supabase.auth.getUser()

  // Check if already a member via new roles table
  const { data: existing } = await supabase
    .from('league_member_roles')
    .select('role')
    .eq('league_id', leagueId)
    .eq('user_id', user.id)
    .limit(1)
    .single()

  if (existing) return { role: existing.role, alreadyMember: true }

  await Promise.all([
    supabase.from('league_member_roles').insert({
      league_id: leagueId,
      user_id:   user.id,
      role:      'member',
    }),
    supabase.from('league_member_permissions').insert(
      ROLE_PERMISSIONS.member.map(permission => ({
        league_id: leagueId,
        user_id:   user.id,
        permission,
      }))
    ),
  ])

  return { role: 'player', alreadyMember: false }
}

/**
 * Regenerate the invite code for a league (admin only).
 * Returns the new code.
 */
export async function regenerateInviteCode(leagueId) {
  const newCode = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(7, '0').slice(1, 9).toUpperCase()

  const { data, error } = await supabase
    .from('leagues')
    .update({ invite_code: newCode })
    .eq('id', leagueId)
    .select('invite_code')
    .single()

  if (error) throw error
  return data.invite_code
}

/**
 * Build the shareable invite link for a given invite code.
 */
export function buildInviteLink(code) {
  return `${window.location.origin}/join/${code}`
}

/**
 * The league's link to share: the short one (sandnet.app/l/<slug>, made
 * from the league name by the database) when it has one, else the view
 * link with its invite code.
 */
export function buildLeagueLink(league) {
  if (league?.slug) return `${window.location.origin}/l/${league.slug}`
  return buildViewLink(league?.inviteCode || '')
}

/**
 * A short league link's league, or null when there is none the user can see
 * (a guest only sees public leagues). Old slugs stay, so a renamed league's
 * first link still works.
 *   → { id, visibility, inviteCode }
 */
export async function getLeagueBySlug(slug) {
  const { data, error } = await supabase
    .from('league_slugs')
    .select('league_id, leagues(visibility, invite_code)')
    .eq('slug', String(slug || '').toLowerCase())
    .maybeSingle()
  if (error) throw error
  if (!data?.leagues) return null
  return { id: data.league_id, visibility: data.leagues.visibility, inviteCode: data.leagues.invite_code }
}

/**
 * Build the read-only view link for a given invite code.
 * Anyone with this link can view the league (public leagues only).
 */
export function buildViewLink(code) {
  return `${window.location.origin}/league/view/${code}`
}

/**
 * Change a member's role (admin only). Legacy shim — calls addMemberRole internally.
 */
export async function changeMemberRole(leagueId, userId, newRole) {
  await addMemberRole(leagueId, userId, newRole)
}

/**
 * Grant a role to a member and upsert the default permissions for that role.
 */
export async function addMemberRole(leagueId, userId, role) {
  const permissions = ROLE_PERMISSIONS[role] || []

  const { error: roleError } = await supabase
    .from('league_member_roles')
    .upsert({ league_id: leagueId, user_id: userId, role })

  if (roleError) throw roleError

  if (permissions.length > 0) {
    const { error: permError } = await supabase
      .from('league_member_permissions')
      .upsert(permissions.map(permission => ({ league_id: leagueId, user_id: userId, permission })))

    if (permError) throw permError
  }
}

/**
 * Remove a single role from a member and revoke the permissions that were
 * automatically granted for that role (leaves independently-granted perms
 * for other roles untouched by design, but cleans up the role's own set).
 */
export async function removeMemberRole(leagueId, userId, role) {
  const { error } = await supabase
    .from('league_member_roles')
    .delete()
    .eq('league_id', leagueId)
    .eq('user_id', userId)
    .eq('role', role)

  if (error) throw error

  // Revoke every permission that belongs to this role so leftover DB rows
  // don't keep canManage / canScore true for a demoted member.
  const rolePerms = (ROLE_PERMISSIONS[role] || []).filter(p => p !== 'edit_profile')
  if (rolePerms.length > 0) {
    const { error: permError } = await supabase
      .from('league_member_permissions')
      .delete()
      .eq('league_id', leagueId)
      .eq('user_id', userId)
      .in('permission', rolePerms)

    if (permError) throw permError
  }
}

/**
 * Grant an ad-hoc permission to a member (without changing their roles).
 */
export async function grantMemberPermission(leagueId, userId, permission) {
  const { error } = await supabase
    .from('league_member_permissions')
    .upsert({ league_id: leagueId, user_id: userId, permission })

  if (error) throw error
}

/**
 * Revoke a specific permission from a member.
 */
export async function revokeMemberPermission(leagueId, userId, permission) {
  const { error } = await supabase
    .from('league_member_permissions')
    .delete()
    .eq('league_id', leagueId)
    .eq('user_id', userId)
    .eq('permission', permission)

  if (error) throw error
}
