import { Moon, Sun, User, Shield } from 'lucide-react'
import { DIRECTIONS } from './directions'

/**
 * Lab toolbar: switches direction, light/dark and player/admin view.
 * Deliberately neutral (zinc) so it never looks like part of a direction.
 */
export default function LabControls({ dirKey, onDir, light, onLight, admin, onAdmin }) {
  const current = DIRECTIONS.find(d => d.key === dirKey)
  return (
    <div className="bg-zinc-950 text-zinc-100 border-b border-zinc-800 px-3 pt-2 pb-2.5 font-sans">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[12px] font-bold tracking-wide text-zinc-400">ARENIX · LAB DE ESTILOS</span>
        <div className="flex gap-1.5">
          <button
            onClick={() => onAdmin(!admin)}
            className="h-8 px-2.5 rounded-lg bg-zinc-800 border-0 text-zinc-100 text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {admin ? <Shield size={14} /> : <User size={14} />}
            {admin ? 'Admin' : 'Jugador'}
          </button>
          <button
            onClick={() => onLight(!light)}
            aria-label="Modo claro u oscuro"
            className="h-8 w-8 rounded-lg bg-zinc-800 border-0 text-zinc-100 flex items-center justify-center cursor-pointer"
          >
            {light ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {DIRECTIONS.map((d, i) => (
          <button
            key={d.key}
            onClick={() => onDir(d.key)}
            className={`h-9 rounded-lg border-0 text-[12px] font-semibold cursor-pointer leading-tight px-1 ${
              d.key === dirKey ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {i + 1} · {d.name}
          </button>
        ))}
      </div>
      <div className="text-[12px] text-zinc-400 mt-2 leading-snug">
        <span className="text-zinc-200 font-semibold">{current.ref}.</span> {current.summary}
      </div>
    </div>
  )
}
