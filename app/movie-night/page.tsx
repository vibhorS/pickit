import { Suspense } from "react";
import { MovieNightFlow } from "@/components/movie-night/movie-night-flow";
import { PageShell } from "@/components/page-shell";
import type { MovieNightCollectionCard } from "@/lib/movie-night-types";
import { collectionService } from "@/lib/services/collection-service";
import { movieService } from "@/lib/services/movie-service";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export default function MovieNightPage() {
  const cards: MovieNightCollectionCard[] = isSupabaseConfigured()
    ? []
    : collectionService.getAll().map((collection) => {
        const items = movieService.getCollectionMovies(collection.items);
        return {
          collection,
          items,
          movieCount: items.length,
        };
      });

  return (
    <PageShell top wide fillViewport>
      <Suspense
        fallback={
          <div className="mx-auto flex min-h-[40vh] max-w-lg items-center justify-center text-sm text-netflix-muted">
            Loading…
          </div>
        }
      >
        <MovieNightFlow cards={cards} />
      </Suspense>
    </PageShell>
  );
}
