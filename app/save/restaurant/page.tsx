import { Suspense } from "react";
import { SaveRestaurantClient } from "@/components/save/save-restaurant-client";
import { PageShell } from "@/components/page-shell";

export default function SaveRestaurantPage() {
  return (
    <PageShell top>
      <Suspense
        fallback={
          <div className="mx-auto flex min-h-[40vh] max-w-lg items-center justify-center text-sm text-netflix-muted">
            Loading…
          </div>
        }
      >
        <SaveRestaurantClient />
      </Suspense>
    </PageShell>
  );
}
