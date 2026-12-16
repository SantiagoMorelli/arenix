/**
 * Shared Tailwind class strings for the large-screen layouts.
 *
 * Phones (< 768px) are untouched: every class here is behind md:/lg:/xl:.
 *   md  (768+)  tablet: content centred in a 760px column
 *   lg  (1024+) laptop: side navigation (DesktopSidebar, 248px), so the
 *               content area is ~776px at 1024 and ~1190px at 1440;
 *               multi-column layouts per screen
 *   xl  (1280+) large desktop: roomier side columns
 */

/** Wide page column — dashboards with several columns (league, tournament, home). */
export const DESK = 'w-full md:mx-auto md:max-w-[760px] lg:max-w-[1200px] lg:px-8'

/** Reading column — forms, settings, wizards, simple lists. */
export const DESK_NARROW = 'w-full md:mx-auto md:max-w-[680px] lg:px-0'

/** Medium column — profile-like pages with a side panel. */
export const DESK_MID = 'w-full md:mx-auto md:max-w-[760px] lg:max-w-[1040px] lg:px-8'

/** Two columns on laptops: a wide main column and a 360px side column. */
export const DESK_SPLIT = 'lg:grid lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px] lg:gap-6 xl:gap-8 lg:items-start'

/** Sticky side column inside a scrolling .screen__body. */
export const DESK_STICKY = 'lg:sticky lg:top-0'
