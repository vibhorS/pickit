"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/ui/fade-in";
import { Input } from "@/components/ui/input";
import { useLocalCollectionStore } from "@/store/local-collection-store";

export function SaveRestaurantClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const presetListId = searchParams.get("listId") ?? "";
  const createCollection = useLocalCollectionStore(
    (state) => state.createCollection,
  );
  const addPlaceToCollection = useLocalCollectionStore(
    (state) => state.addPlaceToCollection,
  );
  const createdCollections = useLocalCollectionStore(
    (state) => state.createdCollections,
  );

  const restaurantLists = useMemo(
    () =>
      createdCollections.filter(
        (collection) => (collection.itemKind ?? "movie") === "place",
      ),
    [createdCollections],
  );

  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [locality, setLocality] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [listId, setListId] = useState(presetListId);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractNote, setExtractNote] = useState<string | null>(null);

  async function extract() {
    if (!url.trim()) return;
    setError(null);
    setExtractNote(null);
    setExtracting(true);
    try {
      const res = await fetch("/api/place-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        title?: string;
        imageUrl?: string;
        sourceUrl?: string;
        locality?: string;
        cuisine?: string;
        error?: string;
      };
      if (!res.ok && data.error) {
        setError(data.error);
        return;
      }
      if (data.sourceUrl) setUrl(data.sourceUrl);
      if (data.title) setTitle(data.title);
      if (data.imageUrl) setImageUrl(data.imageUrl);
      if (data.locality) setLocality(data.locality);
      if (data.cuisine) setCuisine(data.cuisine);
      if (!data.ok) {
        setExtractNote(
          "Couldn't read that page fully — edit the details below and save anyway.",
        );
      }
    } catch {
      setExtractNote("Lookup failed — enter the name manually and save.");
    } finally {
      setExtracting(false);
    }
  }

  async function ensureList(): Promise<string> {
    if (listId) return listId;
    if (restaurantLists[0]) {
      setListId(restaurantLists[0].id);
      return restaurantLists[0].id;
    }
    const created = createCollection({
      name: "Restaurants to Try",
      emoji: "🍽️",
      itemKind: "place",
    });
    setListId(created.id);
    return created.id;
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const targetListId = await ensureList();
      const result = await addPlaceToCollection(targetListId, {
        title: title.trim() || "Untitled restaurant",
        sourceUrl: url.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        locality: locality.trim() || undefined,
        cuisine: cuisine.trim() || undefined,
      });
      if (!result.ok) {
        setError(result.error ?? "Could not save restaurant.");
        return;
      }
      router.push(`/collection/${targetListId}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FadeIn className="mx-auto w-full max-w-lg px-1 pb-28">
      <Link href="/save" className="btn-ghost -ml-3 mb-6 inline-flex items-center gap-2">
        <span aria-hidden="true">←</span>
        Save
      </Link>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
        Save
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
        Save a restaurant
      </h1>
      <p className="mt-2 text-sm text-netflix-muted">
        Paste a link or enter details manually — saving always works.
      </p>

      <div className="mt-8 space-y-4">
        <div className="space-y-2">
          <label className="text-sm text-netflix-muted" htmlFor="restaurant-url">
            Restaurant URL (optional)
          </label>
          <div className="flex gap-2">
            <Input
              id="restaurant-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://…"
            />
            <Button
              variant="secondary"
              disabled={extracting || !url.trim()}
              onClick={() => void extract()}
            >
              {extracting ? "…" : "Lookup"}
            </Button>
          </div>
        </div>

        {extractNote ? (
          <p className="text-sm text-amber-200/90">{extractNote}</p>
        ) : null}

        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Restaurant name"
          aria-label="Restaurant name"
        />
        <Input
          value={locality}
          onChange={(event) => setLocality(event.target.value)}
          placeholder="Location / neighborhood"
          aria-label="Location"
        />
        <Input
          value={cuisine}
          onChange={(event) => setCuisine(event.target.value)}
          placeholder="Cuisine (optional)"
          aria-label="Cuisine"
        />
        <Input
          value={imageUrl}
          onChange={(event) => setImageUrl(event.target.value)}
          placeholder="Image URL (optional)"
          aria-label="Image URL"
        />

        {restaurantLists.length > 0 ? (
          <div className="space-y-2">
            <label className="text-sm text-netflix-muted" htmlFor="restaurant-list">
              Save to list
            </label>
            <select
              id="restaurant-list"
              value={listId}
              onChange={(event) => setListId(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-netflix-red/50"
            >
              {restaurantLists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.emoji} {list.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {error ? <p className="text-sm text-rose-400">{error}</p> : null}

        <Button
          className="w-full"
          disabled={saving || !title.trim()}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save restaurant"}
        </Button>
      </div>
    </FadeIn>
  );
}
