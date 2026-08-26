import { Suspense } from "react";
import { SoloPickFlow } from "@/components/solo/solo-pick-flow";
import { PageShell } from "@/components/page-shell";

export default function SoloPickPage() {
  return (
    <PageShell top wide fillViewport>
      <Suspense
        fallback={
          <div className="mx-auto flex min-h-[40vh] max-w-lg items-center justify-center text-sm text-netflix-muted">
            Loading…
          </div>
        }
      >
        <SoloPickFlow />
      </Suspense>
    </PageShell>
  );
}
