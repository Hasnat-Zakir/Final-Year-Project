export default function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse skeleton-sh rounded bg-sand/70 ${className}`} aria-hidden />
}
export const CardSkeleton = () => (
  <div className="card overflow-hidden"><Skeleton className="h-44 w-full rounded-none" />
    <div className="space-y-2 p-4"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-full" /></div></div>
)
