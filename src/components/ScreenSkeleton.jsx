/**
 * Loading placeholders: grey shapes in the layout of the screen that is
 * about to appear, so the page never looks empty while data loads.
 *
 *   <Skeleton className="h-4 w-24" />    one shimmering block
 *   <ScreenSkeleton variant="league" />  a whole screen (league | tournament | profile | form)
 *
 * Shapes follow the Marcador layouts (kicker + Bebas title, pill tabs,
 * 18px cards with kicker + name rows).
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
      <Skeleton className="h-3 w-28 mt-1" />
      <Skeleton className="h-10 w-56 mt-2" />
    </>
  )
}

function Tabs({ count = 3 }) {
  return (
    <div className="flex gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-9 w-20" rounded="rounded-full" />
      ))}
    </div>
  )
}

function Row() {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-line last:border-b-0">
      <Skeleton className="w-6 h-6" />
      <div className="flex-1">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-36 mt-2" />
      </div>
      <Skeleton className="w-10 h-7" />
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
      <Skeleton className="h-7 w-28 mt-6 mb-3" />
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
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-9 w-44 mt-2" />
        </div>
      </div>
      <div className="flex gap-4 mt-5 mb-5">
        {[0, 1, 2].map(i => (
          <div key={i} className="flex-1">
            <Skeleton className="h-8 w-12" />
            <Skeleton className="h-3 w-14 mt-2" />
          </div>
        ))}
      </div>
      <Tabs />
      <Skeleton className="h-7 w-28 mt-6 mb-3" />
      <CardList rows={4} />
    </>
  )
}

/** A plain form page (edit profile): title, photo row and a few fields. */
function FormBody() {
  return (
    <>
      <Skeleton className="h-10 w-48 mt-2" />
      <div className="flex items-center gap-4 mt-6 mb-7">
        <Skeleton className="w-24 h-24" rounded="rounded-full" />
        <div className="flex-1">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-4 w-28 mt-2" />
        </div>
      </div>
      {[0, 1, 2].map(i => (
        <div key={i} className="mb-5">
          <Skeleton className="h-3 w-20 mb-2" />
          <Skeleton className="h-12 w-full" rounded="rounded-[14px]" />
        </div>
      ))}
    </>
  )
}

export default function ScreenSkeleton({ variant = 'league' }) {
  if (variant === 'form') {
    return (
      <div className="screen bg-bg text-text" role="status" aria-label="Loading">
        <div className="px-4 pt-1 overflow-hidden md:mx-auto md:w-full md:max-w-[680px]">
          <NavRow right={false} />
          <FormBody />
        </div>
      </div>
    )
  }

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
