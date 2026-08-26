"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { InlineCreateListForm } from "@/components/collections/inline-create-list-form";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/ui/fade-in";
import { Input } from "@/components/ui/input";
import type { ListScope } from "@/lib/collections/list-scope";
import type { ItemKind } from "@/lib/items/types";
import type { RestaurantDraft } from "@/lib/places/ingest/types";
import { useCollaborationStore } from "@/store/collaboration-store";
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
  const memberships = useCollaborationStore((state) => state.memberships);
  const activeUserId = useCollaborationStore((state) => state.activeUserId);

  const restaurantLists = useMemo(
    () =>
      createdCollections
        .filter((collection) => (collection.itemKind ?? "movie") === "place")
        .filter((collection) => {
          const collectionMemberships = memberships.filter(
            (membership) => membership.collectionId === collection.id,
          );
          return (
            collectionMemberships.length === 0 ||
            collectionMemberships.some(
              (membership) => membership.userId === activeUserId,
            )
          );
        }),
    [activeUserId, createdCollections, memberships],
  );

  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [locality, setLocality] = useState("");
  const [address, setAddress] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [listId, setListId] = useState(presetListId);
  const [creatingList, setCreatingList] = useState(false);
  const [lookupDone, setLookupDone] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractNote, setExtractNote] = useState<string | null>(null);

  function applyDraft(draft: RestaurantDraft) {
    if (draft.sourceUrl) setUrl(draft.sourceUrl);
    if (draft.name) setTitle(draft.name);
    if (draft.locality) setLocality(draft.locality);
    if (draft.address) setAddress(draft.address);
    if (draft.cuisine?.length) setCuisine(draft.cuisine.join(", "));
    if (draft.imageUrl) setImageUrl(draft.imageUrl);
  }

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
        draft?: RestaurantDraft;
        message?: string;
        error?: string;
      };
      if (!res.ok && data.error) {
        setError(data.error);
        setLookupDone(true);
        setExtractNote(
          "We couldn't read that link — add the restaurant details and save it anyway.",
        );
        return;
      }
      if (data.draft) {
        applyDraft(data.draft);
      }
      setLookupDone(true);
      if (!data.ok) {
        setExtractNote(
          data.message ??
            "We couldn't read that link — add the restaurant details and save it anyway.",
        );
      }
    } catch {
      setLookupDone(true);
      setExtractNote(
        "We couldn't read that link — add the restaurant details and save it anyway.",
      );
    } finally {
      setExtracting(false);
    }
  }

  function handleInlineCreate(input: {
    name: string;
    emoji: string;
    scope: ListScope;
    itemKind: ItemKind;
  }) {
    const created = createCollection({
      name: input.name,
      emoji: input.emoji,
      itemKind: input.itemKind,
      scope: input.scope,
    });
    setListId(created.id);
    setCreatingList(false);
  }

  async function save() {
    if (!listId) {
      setError("Choose a list or create one first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await addPlaceToCollection(listId, {
        title: title.trim() || "Untitled restaurant",
        sourceUrl: url.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        locality: locality.trim() || undefined,
        address: address.trim() || undefined,
        cuisine: cuisine.trim() || undefined,
      });
      if (!result.ok) {
        setError(result.error ?? "Could not save restaurant.");
        return;
      }
      router.push(`/collection/${listId}`);
    } finally {
      setSaving(false);
    }
  }

  const showDetails = lookupDone || Boolean(title.trim());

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
        Paste a link, review the details, pick a list, and save.
      </p>

      <div className="mt-8 space-y-6">
        <section className="space-y-2">
          <label className="text-sm text-netflix-muted" htmlFor="restaurant-url">
            1. Restaurant link (optional)
          </label>
          <div className="flex gap-2">
            <Input
              id="restaurant-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="Google Maps, Zomato, or website…"
            />
            <Button
              variant="secondary"
              disabled={extracting || !url.trim()}
              onClick={() => void extract()}
            >
              {extracting ? "…" : "Lookup"}
            </Button>
          </div>
        </section>

        {extractNote ? (
          <p className="text-sm text-amber-200/90">{extractNote}</p>
        ) : null}

        {(showDetails || lookupDone) && (
          <section className="space-y-4 rounded-2xl bg-white/[0.03] p-4">
            <p className="text-sm font-medium text-white">
              2. Review restaurant details
            </p>
            {title ? (
              <p className="text-lg font-semibold text-white">{title}</p>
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
              placeholder="Neighborhood / locality"
              aria-label="Locality"
            />
            <Input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Full address (optional)"
              aria-label="Address"
            />
            <Input
              value={cuisine}
              onChange={(event) => setCuisine(event.target.value)}
              placeholder="Cuisine (optional)"
              aria-label="Cuisine"
            />
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt=""
                className="h-32 w-full rounded-xl object-cover"
              />
            ) : null}
          </section>
        )}

        {(showDetails || restaurantLists.length > 0) && (
          <section className="space-y-3">
            <p className="text-sm font-medium text-white">3. Save to list</p>
            {creatingList ? (
              <InlineCreateListForm
                itemKind="place"
                defaultName="Restaurants to Try"
                onCreate={handleInlineCreate}
                onCancel={() => setCreatingList(false)}
              />
            ) : (
              <>
                <select
                  id="restaurant-list"
                  value={listId}
                  onChange={(event) => {
                    if (event.target.value === "__create__") {
                      setCreatingList(true);
                      return;
                    }
                    setListId(event.target.value);
                  }}
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-netflix-red/50"
                >
                  <option value="">Select a list…</option>
                  {restaurantLists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.emoji} {list.name}
                    </option>
                  ))}
                  <option value="__create__">+ Create new list</option>
                </select>
              </>
            )}
          </section>
        )}

        {error ? <p className="text-sm text-rose-400">{error}</p> : null}

        <Button
          className="w-full"
          disabled={saving || !title.trim() || !listId}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save restaurant"}
        </Button>
      </div>
    </FadeIn>
  );
}
