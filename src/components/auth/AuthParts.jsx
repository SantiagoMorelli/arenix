/**
 * Shared layout for the sign-in and sign-up screens, in the Marcador style:
 * brand at the top, 40px Bebas title, fields with kicker labels, 48px
 * buttons. Words only (no icons in the fields); password fields have a
 * Show / Hide word so people can check what they typed on a phone.
 *
 * Laptops (no side navigation on these pages): two halves, the brand and
 * what Sandnet does on the left, the form centred on the right.
 */
import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { BrandLockup, BrandMark } from '../home/HomeParts'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { FREE_PLAY_ENABLED } from '../../lib/features'

const HIGHLIGHTS = [
  { label: 'Scoring',      text: 'Score matches point by point from your phone' },
  { label: 'Leagues',      text: 'Standings, brackets and player stats for your league' },
  { label: 'Free play',    text: 'Quick games with friends, no tournament needed' },
].filter(h => FREE_PLAY_ENABLED || h.label !== 'Free play')

function DesktopAuthScreen({ title, subtitle, onBack, children, footer }) {
  return (
    <div className="screen bg-bg text-text">
      <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <aside className="relative overflow-hidden bg-surface flex flex-col justify-between p-12 xl:p-16">
          <div aria-hidden="true" className="absolute -right-28 -bottom-28 opacity-40 pointer-events-none">
            <BrandMark size={420} />
          </div>
          <div className="relative">
            <BrandLockup />
          </div>
          <div className="relative max-w-[440px]">
            <h2 className="m-0 font-display font-normal text-[64px] leading-[0.95] text-text">
              Beach volley, scored live.
            </h2>
            <ul className="m-0 mt-8 p-0 list-none flex flex-col">
              {HIGHLIGHTS.map((h, i) => (
                <li key={h.label} className={`flex flex-col gap-0.5 py-3 ${i < HIGHLIGHTS.length - 1 ? 'border-b border-line' : ''}`}>
                  <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-accent">{h.label}</span>
                  <span className="text-[16px] text-text">{h.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">Sandnet · beach volleyball leagues and tournaments</div>
        </aside>

        <main className="min-h-0 overflow-y-auto flex flex-col">
          <div className="px-8 pt-6">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-11 h-11 -ml-2.5 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text hover:bg-alt/60"
            >
              <ChevronLeft size={24} />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center px-8 pt-4 pb-16">
            <div className="w-full max-w-[420px]">
              <h1 className="m-0 font-display font-normal text-[52px] leading-none text-text">{title}</h1>
              {subtitle && <p className="m-0 mt-2 text-[15px] text-dim">{subtitle}</p>}
              <div className="mt-7">{children}</div>
              {footer && <div className="mt-6 text-center text-[15px] text-dim">{footer}</div>}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export function AuthScreen(props) {
  const isDesktop = useIsDesktop()
  if (isDesktop) return <DesktopAuthScreen {...props} />
  return <PhoneAuthScreen {...props} />
}

function PhoneAuthScreen({ title, subtitle, onBack, children, footer }) {
  return (
    <div className="screen bg-bg text-text">
      <div className="screen__top flex items-center gap-2 px-2 py-1.5 bg-bg">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-11 h-11 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text"
        >
          <ChevronLeft size={24} />
        </button>
        <BrandLockup />
      </div>
      <main className="screen__body">
        <div className="px-5 pb-10 pt-4 max-w-[440px] mx-auto">
          <h1 className="m-0 font-display font-normal text-[40px] leading-none text-text">{title}</h1>
          {subtitle && <p className="m-0 mt-2 text-[15px] text-dim">{subtitle}</p>}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-6 text-center text-[15px] text-dim">{footer}</div>}
        </div>
      </main>
    </div>
  )
}

export function AuthError({ children }) {
  if (!children) return null
  return (
    <div role="alert" className="bg-error/10 text-error text-[14px] font-semibold rounded-[14px] px-4 py-3 mb-4">
      {children}
    </div>
  )
}

/** Text field with a kicker label. `icon` is ignored (words only). */
// eslint-disable-next-line no-unused-vars
export function AuthField({ label, icon, hint, type, ...inputProps }) {
  const [shown, setShown] = useState(false)
  const isPassword = type === 'password'
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">{label}</span>
      <span className="relative flex">
        <input
          {...inputProps}
          type={isPassword && shown ? 'text' : type}
          className={`w-full h-12 bg-surface rounded-[14px] px-4 text-[16px] text-text outline-none border border-transparent focus:border-accent placeholder:text-dim/60 transition-colors ${isPassword ? 'pr-20' : ''}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown(v => !v)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            className="absolute right-1 top-0.5 h-11 px-3 text-[14px] font-semibold text-accent bg-transparent border-0 cursor-pointer"
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        )}
      </span>
      {hint && <span className="text-[13px] text-dim">{hint}</span>}
    </label>
  )
}

export function AuthPrimaryButton({ children, ...props }) {
  return (
    <button
      {...props}
      className="w-full h-12 rounded-[14px] bg-accent text-on-accent font-bold text-[16px] border-0 cursor-pointer disabled:opacity-60 active:opacity-90 transition-opacity enabled:hover:opacity-90"
    >
      {children}
    </button>
  )
}

export function AuthLink({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="text-accent font-semibold bg-transparent border-0 cursor-pointer p-0 text-[15px] hover:underline">
      {children}
    </button>
  )
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 my-5">
      <div className="flex-1 h-px bg-line" />
      <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-dim">or</span>
      <div className="flex-1 h-px bg-line" />
    </div>
  )
}

export function GoogleButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-12 rounded-[14px] bg-surface border-0 text-text font-semibold text-[16px] cursor-pointer flex items-center justify-center gap-3 active:opacity-80 transition-opacity hover:bg-alt"
    >
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
      </svg>
      Continue with Google
    </button>
  )
}
