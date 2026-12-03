import { CardGridSkeleton } from "@/components/Skeletons";

export default function HomestayLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="h-8 w-56 rounded bg-gray-200 animate-pulse" />
      <div className="mt-8">
        <CardGridSkeleton cards={6} />
      </div>
    </div>
  );
}
