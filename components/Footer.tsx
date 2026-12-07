import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-10 text-sm text-white/45 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-10">
        <div className="space-y-2">
          <Logo className="text-white" />
          <p className="max-w-md text-xs leading-relaxed">
            Demo application. Movie metadata from TMDB when an API key is configured. Streams are public-domain /
            Creative Commons test videos from the Blender Foundation.
          </p>
        </div>
        <p className="text-xs">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </div>
    </footer>
  );
}
