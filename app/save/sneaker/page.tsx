import { Suspense } from "react";
import { SaveSneakerClient } from "@/components/save/save-sneaker-client";
import { PageShell } from "@/components/page-shell";

export default function SaveSneakerPage() {
  return (
    <PageShell top>
      <Suspense
        fallback={
          <div className="mx-auto flex min-h-[40vh] max-w-lg items-center justify-center text-sm text-netflix-muted">
            Loading…
          </div>
        }
      >
        <SaveSneakerClient />
      </Suspense>
    </PageShell>
  );
}
