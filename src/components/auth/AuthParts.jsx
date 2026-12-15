/**
 * Shared layout for the sign-in and sign-up screens, in the Mixto style:
 * brand at the top, big left-aligned title, 16px fields, 48px buttons.
 */
import { ChevronLeft } from 'lucide-react'
import { BrandLockup } from '../home/HomeParts'

export function AuthScreen({ title, subtitle, onBack, children, footer }) {
  return (
    <div className="screen bg-bg text-text">
      <div className="screen__top flex items-center gap-2 px-2 py-1.5 bg-bg">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 flex items-center justify-center rounded-full bg-transparent border-0 cursor-pointer text-text"
        >
          <ChevronLeft size={24} />
        </button>
        <BrandLockup />
      </div>
      <main className="screen__body">
        <div className="px-5 pb-10 pt-4 max-w-[440px] mx-auto">
          <h1 className="m-0 text-[30px] font-bold tracking-tight leading-tight text-text">{title}</h1>
          {subtitle && <p className="m-0 mt-1.5 text-[15px] text-dim">{subtitle}</p>}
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

export function AuthField({ label, icon, hint, ...inputProps }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[14px] font-semibold text-text">{label}</span>
      <span className="flex items-center gap-3 bg-surface rounded-[14px] px-4 h-12 border border-transparent focus-within:border-accent transition-colors">
        {icon && <span className="text-dim shrink-0 flex">{icon}</span>}
        <input
          {...inputProps}
          className="flex-1 min-w-0 bg-transparent text-[16px] text-text outline-none border-0 placeholder:text-dim/60"
        />
      </span>
      {hint && <span className="text-[13px] text-dim">{hint}</span>}
    </label>
  )
}

export function AuthPrimaryButton({ children, ...props }) {
  return (
    <button
      {...props}
      className="w-full h-12 rounded-[14px] bg-accent text-white font-bold text-[16px] border-0 cursor-pointer disabled:opacity-60 active:opacity-90 transition-opacity"
    >
      {children}
    </button>
  )
}

export function AuthLink({ children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="text-accent font-semibold bg-transparent border-0 cursor-pointer p-0 text-[15px]">
      {children}
    </button>
  )
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 my-5">
      <div className="flex-1 h-px bg-line" />
      <span className="text-[13px] text-dim">or</span>
      <div className="flex-1 h-px bg-line" />
    </div>
  )
}

export function GoogleButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-12 rounded-[14px] bg-surface border-0 text-text font-semibold text-[16px] cursor-pointer flex items-center justify-center gap-3 active:opacity-80 transition-opacity"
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
