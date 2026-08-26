import { Suspense } from "react";
import { DecideFlow } from "@/components/decide/decide-flow";
import { PageShell } from "@/components/page-shell";

export default function DecidePage() {
  return (
    <PageShell top wide>
      <Suspense
        fallback={
          <div className="mx-auto flex min-h-[40vh] max-w-lg items-center justify-center text-sm text-netflix-muted">
            Loading…
          </div>
        }
      >
        <DecideFlow />
      </Suspense>
    </PageShell>
  );
}
