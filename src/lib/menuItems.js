/**
 * The items a ⋯ menu shows: hidden ones left out, and a group (an item with
 * `children`, like Download) keeps only its visible children, or goes away
 * when none is left. Dividers ('-') pass through.
 */
export function visibleMenuItems(items) {
  return (items || [])
    .filter(it => it && (it === '-' || !it.hidden))
    .map(it => (it !== '-' && Array.isArray(it.children))
      ? { ...it, children: it.children.filter(c => c && !c.hidden) }
      : it)
    .filter(it => it === '-' || !it.children || it.children.length > 0)
}
