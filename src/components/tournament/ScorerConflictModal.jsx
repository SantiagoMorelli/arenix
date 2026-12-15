import { AlertTriangle } from 'lucide-react'

export default function ScorerConflictModal({ scorerName, onGoBack, onContinue }) {
  return (
    <div className="absolute inset-0 z-[60] bg-black/60 flex items-center justify-center p-5">
      <div className="bg-surface p-5 rounded-[24px] max-w-[340px] w-full shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
        <div className="w-11 h-11 rounded-full bg-accent/15 text-accent flex items-center justify-center mb-3">
          <AlertTriangle size={22} />
        </div>
        <div className="text-[22px] font-bold mb-1.5 text-text">Already being scored</div>
        <div className="text-[15px] text-dim mb-6 leading-relaxed">
          <strong className="text-text">{scorerName}</strong> is already scoring this match.
          If you continue, only the first saved result will count.
        </div>
        <button
          onClick={onGoBack}
          className="w-full h-14 bg-alt text-text text-[16px] font-bold rounded-[16px] mb-2.5 border-0 cursor-pointer active:opacity-80"
        >
          Go back
        </button>
        <button
          onClick={onContinue}
          className="w-full h-14 bg-accent text-white text-[16px] font-bold rounded-[16px] border-0 cursor-pointer active:opacity-90"
        >
          Continue anyway
        </button>
      </div>
    </div>
  )
}
