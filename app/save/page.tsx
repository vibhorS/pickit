import Link from "next/link";
import { Camera } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { FadeIn } from "@/components/ui/fade-in";

export default function SavePage() {
  return (
    <PageShell top>
      <FadeIn className="mx-auto w-full max-w-lg px-1 pb-28">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
          Save
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          What did you find?
        </h1>
        <p className="mt-2 text-sm text-netflix-muted">
          Save something now. Decide when you&apos;re ready.
        </p>
        <div className="mt-8 flex flex-col gap-4">
          <Link
            href="/capture"
            prefetch
            className="group flex min-h-[5.5rem] items-center gap-4 rounded-2xl border border-white/10 bg-netflix-surface px-5 py-4 shadow-[var(--shadow-card)] transition hover:border-white/20 hover:bg-white/[0.05]"
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-white/[0.06]">
              <Camera className="size-5 text-netflix-red" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold text-white">
                Movie or show
              </span>
              <span className="mt-1 block text-sm text-netflix-muted">
                Capture from a screenshot, link, or search
              </span>
            </span>
            <span className="text-netflix-muted transition group-hover:text-white">
              →
            </span>
          </Link>
          <Link
            href="/save/sneaker"
            prefetch
            className="group flex min-h-[5.5rem] items-center gap-4 rounded-2xl border border-white/10 bg-netflix-surface px-5 py-4 shadow-[var(--shadow-card)] transition hover:border-white/20 hover:bg-white/[0.05]"
          >
            <span className="text-3xl" aria-hidden="true">
              👟
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold text-white">
                Sneaker or product
              </span>
              <span className="mt-1 block text-sm text-netflix-muted">
                Paste a product URL to save for later
              </span>
            </span>
            <span className="text-netflix-muted transition group-hover:text-white">
              →
            </span>
          </Link>
        </div>
      </FadeIn>
    </PageShell>
  );
}
