export default function BoardSkeleton() {
  return (
    <div className="mx-auto max-w-[760px] px-4 py-5" aria-busy="true" aria-label="Loading shop queue">
      <div className="shimmer h-8 w-28 rounded-[10px]" />
      <div className="shimmer mt-2 h-4 w-44 rounded-[8px]" />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="shimmer h-[76px] rounded-[16px]" />
        <div className="shimmer h-[76px] rounded-[16px]" />
      </div>
      <div className="shimmer mt-2 h-14 rounded-[16px]" />
      <div className="shimmer mt-5 h-40 rounded-[16px]" />
      <div className="shimmer mt-4 h-40 rounded-[16px]" />
    </div>
  );
}
