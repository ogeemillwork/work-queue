export default function BoardSkeleton() {
  return (
    <div className="mx-auto max-w-[880px] px-4 py-6 sm:px-6" aria-busy="true" aria-label="Loading shop queue">
      <div className="shimmer h-4 w-28 rounded-full" />
      <div className="shimmer mt-3 h-10 w-36 rounded-[12px]" />
      <div className="shimmer mt-2 h-4 w-52 rounded-full" />
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="shimmer h-[96px] rounded-[20px]" />
        <div className="shimmer h-[96px] rounded-[20px]" />
      </div>
      <div className="shimmer mt-3 h-[72px] rounded-[20px]" />
      <div className="shimmer mt-8 h-48 rounded-[20px]" />
      <div className="shimmer mt-4 h-48 rounded-[20px]" />
    </div>
  );
}
