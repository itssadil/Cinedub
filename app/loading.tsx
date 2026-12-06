export default function Loading() {
  return (
    <div>
      <div className="skeleton h-[78vh] min-h-[480px] w-full sm:h-[85vh]" />
      <div className="space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        {[0, 1].map((r) => (
          <div key={r}>
            <div className="skeleton h-6 w-48 rounded" />
            <div className="mt-3 flex gap-3 overflow-hidden">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="skeleton aspect-[2/3] w-[34vw] shrink-0 rounded-lg sm:w-[18vw] lg:w-[12vw]" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
