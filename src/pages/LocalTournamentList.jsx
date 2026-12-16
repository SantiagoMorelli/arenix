/**
 * LocalTournamentList — /local
 *
 * Every device-only tournament stored on this phone. Open to guests: the whole
 * point is that it works with no account and no signal.
 */
import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, WifiOff, Trash2 } from 'lucide-react'
import {
  getLocalTournaments,
  deleteLocalTournament,
} from '../services/localTournamentService'
import { isLocalStoreAvailable } from '../lib/localStore'
import { ConfirmModal } from '../components/ui-new'
import { PageNav, PageTitle, BigButton } from '../components/mixto/MixtoParts'
import SectionTitle from '../components/tournament/SectionTitle'
import { Skeleton } from '../components/ScreenSkeleton'
import { formatDateDisplay } from '../lib/teamBuilder'
import { useToast } from '../contexts/ToastContext'

function statusLabel(t) {
  if (t.status === 'completed') return { text: 'Finished', cls: 'bg-dim/15 text-dim' }
  if (t.phase === 'knockout')   return { text: 'Knockout', cls: 'bg-accent/15 text-accent' }
  return { text: 'In progress', cls: 'bg-success/15 text-success' }
}

export default function LocalTournamentList() {
  const navigate = useNavigate()
  const { showError } = useToast()

  const [items,   setItems]   = useState([])
  const [loading, setLoading] = useState(true)
  const [confirm, setConfirm] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await getLocalTournaments())
    } catch (err) {
      showError(err, 'Could not read tournaments stored on this device')
    } finally {
      setLoading(false)
    }
  // showError identity is stable enough here; re-running on it would loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the list when the screen opens
  useEffect(() => { load() }, [load])

  const handleDelete = (t) => setConfirm({
    title: 'Delete tournament?',
    message: `"${t.name}" is stored only on this device. Deleting it cannot be undone.`,
    onConfirm: async () => {
      setConfirm(null)
      try {
        await deleteLocalTournament(t.id)
        setItems(prev => prev.filter(x => x.id !== t.id))
      } catch (err) {
        showError(err, 'Could not delete the tournament')
      }
    },
  })

  if (!isLocalStoreAvailable()) {
    return (
      <div className="screen bg-bg text-text flex flex-col items-center justify-center p-6 text-center gap-2">
        <div className="text-[22px] font-bold">Not available here</div>
        <div className="text-[15px] text-dim max-w-[300px]">
          This browser has no local storage available, so a tournament could not
          be saved. Private browsing is the usual cause.
        </div>
        <button
          onClick={() => navigate('/')}
          className="mt-4 text-[15px] text-accent font-semibold bg-transparent border-0 cursor-pointer"
        >
          ← Back
        </button>
      </div>
    )
  }

  return (
    <div className="screen bg-bg text-text">
      <PageNav onBack={() => navigate('/')}>
        <button
          type="button"
          onClick={() => navigate('/local/new')}
          className="h-9 px-4 mr-2 rounded-full bg-accent text-white text-[14px] font-semibold border-0 cursor-pointer inline-flex items-center gap-1.5"
        >
          <Plus size={16} /> New
        </button>
      </PageNav>

      <main className="screen__body">
        {/* md+: the same wide column as other list pages (DESK), list as a card grid */}
        <div className="px-4 pb-8 max-w-[430px] mx-auto w-full md:max-w-[760px] lg:max-w-[1200px] lg:px-8">
          <PageTitle
            eyebrow="Stored on this phone only"
            title="Local tournaments"
          />

          <div className="flex items-start gap-3 p-4 mb-6 bg-surface rounded-[18px]">
            <div className="w-9 h-9 rounded-[10px] bg-accent/15 flex items-center justify-center text-accent shrink-0">
              <WifiOff size={18} />
            </div>
            <div className="flex-1 min-w-0 text-[14px] text-dim leading-snug">
              Runs with no signal and no account. Nothing here syncs, counts
              towards Elo, or appears in a league, and it lives only in this
              browser, so export a tournament you want to keep.
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col gap-2 md:grid md:grid-cols-2 xl:grid-cols-3 md:gap-3">
              <Skeleton className="h-[72px]" rounded="rounded-[18px]" />
              <Skeleton className="h-[72px]" rounded="rounded-[18px]" />
            </div>
          ) : items.length === 0 ? (
            <div className="bg-surface rounded-[18px] px-5 py-8 text-center md:max-w-[560px] md:mx-auto">
              <div className="text-[17px] font-bold mb-1">No local tournaments yet</div>
              <div className="text-[14px] text-dim mb-5">Set one up and play it right here, even offline.</div>
              <BigButton onClick={() => navigate('/local/new')}>
                <span className="inline-flex items-center justify-center gap-2">
                  <Plus size={18} /> New local tournament
                </span>
              </BigButton>
            </div>
          ) : (
            <>
              <SectionTitle aside={`${items.length}`}>On this device</SectionTitle>
              <div className="bg-surface rounded-[18px] overflow-hidden divide-y divide-line md:grid md:grid-cols-2 xl:grid-cols-3 md:gap-3 md:bg-transparent md:rounded-none md:overflow-visible md:divide-y-0">
                {items.map(t => {
                  const badge = statusLabel(t)
                  return (
                    <div key={t.id} className="flex items-center gap-2 pl-4 pr-2 min-h-[72px] md:bg-surface md:rounded-[18px] md:transition-colors md:hover:bg-alt/60">
                      <button
                        onClick={() => navigate(`/local/${t.id}`)}
                        className="flex-1 min-w-0 text-left bg-transparent border-0 cursor-pointer py-3 px-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[16px] font-semibold text-text truncate">{t.name}</span>
                          <span className={`shrink-0 px-2 py-0.5 rounded-full text-[12px] font-semibold ${badge.cls}`}>
                            {badge.text}
                          </span>
                        </div>
                        <div className="text-[14px] text-dim mt-0.5">
                          {formatDateDisplay(t.date)} · {t.teams?.length || 0} teams
                        </div>
                      </button>
                      <button
                        onClick={() => handleDelete(t)}
                        aria-label={`Delete ${t.name}`}
                        className="w-10 h-10 flex items-center justify-center rounded-full bg-transparent border-0 text-dim cursor-pointer shrink-0 active:text-error hover:text-error hover:bg-error/10"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </main>

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel="Delete"
        confirmVariant="error"
        onConfirm={confirm?.onConfirm}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}
