// Geometry of the Arenix ball (the app icon): a solid ball with three curved
// seams from the centre. Shared by the in-app logo and the splash.

/** SVG path data for the three seams of a ball centred at (cx, cy), radius r. */
export function ballSeams(cx, cy, r, bend = 0.35) {
  return [90, 210, 330].map((deg) => {
    const a = (deg * Math.PI) / 180
    const ex = cx + r * Math.cos(a)
    const ey = cy - r * Math.sin(a)
    const qx = (cx + ex) / 2 - (ey - cy) * bend
    const qy = (cy + ey) / 2 + (ex - cx) * bend
    const f = (n) => +n.toFixed(2)
    return `M${cx} ${cy}Q${f(qx)} ${f(qy)} ${f(ex)} ${f(ey)}`
  })
}

/** Seam width for a ball of radius r, in the same proportion as the icon. */
export const seamWidth = (r) => +(r * 0.163).toFixed(2)
