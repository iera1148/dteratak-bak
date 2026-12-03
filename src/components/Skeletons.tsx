export function StatSkeleton() {
  return (
    <div className="card p-4 animate-pulse">
      <div className="h-3 w-24 rounded bg-gray-200" />
      <div className="mt-3 h-6 w-16 rounded bg-gray-200" />
    </div>
  );
}
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card p-5 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <div className="h-3 w-32 rounded bg-gray-200" />
          <div className="h-3 flex-1 rounded bg-gray-100" />
          <div className="h-6 w-24 rounded-full bg-gray-200" />
        </div>
      ))}
    </div>
  );
}
export function CardGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="card overflow-hidden animate-pulse">
          <div className="h-52 w-full bg-gray-200" />
          <div className="space-y-2 p-5">
            <div className="h-4 w-3/4 rounded bg-gray-200" />
            <div className="h-3 w-1/2 rounded bg-gray-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
