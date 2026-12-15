/**
 * Loading placeholders: grey shapes in the layout of the screen that is
 * about to appear, so the page never looks empty while data loads.
 *
 *   <Skeleton className="h-4 w-24" />    one shimmering block
 *   <ScreenSkeleton variant="league" />  a whole screen (league | tournament | profile)
 *
 * Shapes follow the Mixto layouts (large title, segmented tabs, 18px cards).
 */
export function Skeleton({ className = '', rounded = 'rounded-lg' }) {
  return <div className={`skeleton ${rounded} ${className}`} aria-hidden="true" />
}

function NavRow({ right = true }) {
  return (
    <div className="flex items-center justify-between h-11">
      <Skeleton className="w-7 h-7" rounded="rounded-full" />
      {right && <Skeleton className="w-9 h-9" rounded="rounded-full" />}
    </div>
  )
}

function TitleBlock() {
  return (
    <>
      <Skeleton className="h-3.5 w-32 mt-1" />
      <Skeleton className="h-8 w-56 mt-2" />
    </>
  )
}

function Tabs({ count = 3 }) {
  return (
    <div className="flex gap-1 bg-alt rounded-[10px] p-0.5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`flex-1 h-9 rounded-lg ${i === 0 ? 'bg-surface' : ''}`} />
      ))}
    </div>
  )
}

function Row() {
  return (
    <div className="flex items-center gap-3 py-3">
      <Skeleton className="w-6 h-4" />
      <Skeleton className="w-10 h-10" rounded="rounded-full" />
      <div className="flex-1">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-3 w-20 mt-2" />
      </div>
      <Skeleton className="w-10 h-6" />
    </div>
  )
}

function CardList({ rows = 5 }) {
  return (
    <div className="bg-surface rounded-[18px] px-4 py-1">
      {Array.from({ length: rows }).map((_, i) => <Row key={i} />)}
    </div>
  )
}

function LeagueBody({ withCard }) {
  return (
    <>
      {withCard && <Skeleton className="h-[92px] w-full mb-3" rounded="rounded-[18px]" />}
      <Tabs />
      <Skeleton className="h-5 w-28 mt-6 mb-3" />
      <CardList rows={5} />
    </>
  )
}

function ProfileBody() {
  return (
    <>
      <div className="flex items-center gap-4 mt-2">
        <Skeleton className="w-[72px] h-[72px]" rounded="rounded-full" />
        <div className="flex-1">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-3.5 w-28 mt-2" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-5 mb-5">
        {[0, 1, 2].map(i => (
          <div key={i} className="bg-surface rounded-[18px] p-3">
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-3 w-14 mt-2" />
          </div>
        ))}
      </div>
      <Tabs />
      <Skeleton className="h-5 w-28 mt-6 mb-3" />
      <CardList rows={4} />
    </>
  )
}

export default function ScreenSkeleton({ variant = 'league' }) {
  return (
    <div className="screen bg-bg text-text" role="status" aria-label="Loading">
      <div className="px-4 pt-1 overflow-hidden">
        <NavRow right={variant !== 'profile'} />
        {variant === 'profile' ? (
          <ProfileBody />
        ) : (
          <>
            <TitleBlock />
            <div className="mt-4">
              <LeagueBody withCard={variant === 'league'} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
