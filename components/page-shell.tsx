type PageShellProps = {
  children: React.ReactNode;
  className?: string;
  wide?: boolean;
  top?: boolean;
  /**
   * Mobile: lock to the dynamic viewport (Movie Night decision).
   * Desktop (sm+): normal document scroll.
   */
  fillViewport?: boolean;
};

export function PageShell({
  children,
  className = "",
  wide = false,
  top = false,
  fillViewport = false,
}: PageShellProps) {
  const layout = fillViewport
    ? "h-[100dvh] max-h-[100dvh] overflow-hidden px-3 pt-[max(0.35rem,env(safe-area-inset-top))] pb-0 sm:h-auto sm:max-h-none sm:min-h-screen sm:overflow-x-hidden sm:overflow-y-auto sm:px-5 sm:py-8 sm:pb-10"
    : `min-h-screen overflow-x-hidden px-3 py-5 pb-24 sm:px-5 sm:py-8 sm:pb-26 ${
        top ? "items-start justify-start" : "items-center justify-center"
      }`;

  return (
    <main
      className={`relative flex bg-netflix-black text-white ${layout} ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(229,9,20,0.12)_0%,_transparent_55%)]"
      />
      <div
        className={`relative flex min-h-0 w-full min-w-0 flex-col ${
          wide ? "max-w-3xl" : "max-w-xl"
        } ${fillViewport ? "h-full sm:h-auto" : ""}`}
      >
        {children}
      </div>
    </main>
  );
}
