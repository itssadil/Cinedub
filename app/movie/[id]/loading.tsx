export default function Loading() {
  return (
    <div className="pt-14 sm:pt-16">
      <div className="mx-auto max-w-[1400px] lg:px-10 lg:pt-4">
        <div className="skeleton aspect-video w-full lg:rounded-xl" />
      </div>
      <div className="mx-auto max-w-[1400px] space-y-4 px-4 pt-8 sm:px-6 lg:px-10">
        <div className="skeleton h-10 w-2/3 rounded" />
        <div className="skeleton h-4 w-1/3 rounded" />
        <div className="skeleton h-20 w-full max-w-3xl rounded" />
      </div>
    </div>
  );
}
