"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/ui/fade-in";
import { useLocalCollectionStore } from "@/store/local-collection-store";

export function SaveSneakerClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const presetListId = searchParams.get("listId") ?? "";
  const createCollection = useLocalCollectionStore(
    (state) => state.createCollection,
  );
  const addProductToCollection = useLocalCollectionStore(
    (state) => state.addProductToCollection,
  );
  const createdCollections = useLocalCollectionStore(
    (state) => state.createdCollections,
  );

  const sneakerLists = useMemo(
    () =>
      createdCollections.filter(
        (collection) => (collection.itemKind ?? "movie") === "product",
      ),
    [createdCollections],
  );

  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [listId, setListId] = useState(presetListId);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractNote, setExtractNote] = useState<string | null>(null);

  async function extract() {
    setError(null);
    setExtractNote(null);
    setExtracting(true);
    try {
      const res = await fetch("/api/product-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        title?: string;
        imageUrl?: string;
        productUrl?: string;
        store?: string;
        error?: string;
      };
      if (!res.ok && data.error) {
        setError(data.error);
        return;
      }
      if (data.productUrl) setUrl(data.productUrl);
      if (data.title) setTitle(data.title);
      if (data.imageUrl) setImageUrl(data.imageUrl);
      if (!data.ok) {
        setExtractNote(
          "Couldn't read that page fully — edit the name/image below and save anyway.",
        );
      }
    } catch {
      setExtractNote(
        "Lookup failed — enter a name manually and save with the URL.",
      );
    } finally {
      setExtracting(false);
    }
  }

  async function ensureList(): Promise<string> {
    if (listId) return listId;
    if (sneakerLists[0]) {
      setListId(sneakerLists[0].id);
      return sneakerLists[0].id;
    }
    const created = createCollection({
      name: "Sneakers I'm Considering",
      emoji: "👟",
      itemKind: "product",
    });
    setListId(created.id);
    return created.id;
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const targetListId = await ensureList();
      const result = await addProductToCollection(targetListId, {
        title: title.trim() || "Untitled sneaker",
        productUrl: url.trim(),
        imageUrl: imageUrl.trim() || undefined,
        brand: brand.trim() || undefined,
      });
      if (!result.ok) {
        setError(result.error ?? "Could not save.");
        return;
      }
      router.push(`/collection/${targetListId}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FadeIn className="mx-auto w-full max-w-lg px-1 pb-24">
      <Link href="/" className="btn-ghost -ml-3 inline-flex items-center gap-2">
        <span aria-hidden="true">←</span>
        Home
      </Link>
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-netflix-red">
        Save
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
        Save a sneaker
      </h1>
      <p className="mt-2 text-sm text-netflix-muted">
        Paste a product link. You can always edit the name if lookup misses.
      </p>

      <label className="mt-8 block text-xs font-medium text-netflix-muted">
        Product URL
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://…"
          className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none focus:border-netflix-red/50"
        />
      </label>
      <Button
        className="mt-3"
        variant="secondary"
        disabled={!url.trim() || extracting}
        onClick={() => void extract()}
      >
        {extracting ? "Looking up…" : "Look up"}
      </Button>
      {extractNote ? (
        <p className="mt-3 text-sm text-amber-200/80">{extractNote}</p>
      ) : null}

      <label className="mt-6 block text-xs font-medium text-netflix-muted">
        Name
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none focus:border-netflix-red/50"
        />
      </label>
      <label className="mt-4 block text-xs font-medium text-netflix-muted">
        Brand (optional)
        <input
          value={brand}
          onChange={(event) => setBrand(event.target.value)}
          className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none focus:border-netflix-red/50"
        />
      </label>
      <label className="mt-4 block text-xs font-medium text-netflix-muted">
        Image URL (optional)
        <input
          value={imageUrl}
          onChange={(event) => setImageUrl(event.target.value)}
          className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none focus:border-netflix-red/50"
        />
      </label>

      <label className="mt-4 block text-xs font-medium text-netflix-muted">
        List
        <select
          value={listId}
          onChange={(event) => setListId(event.target.value)}
          className="mt-2 w-full rounded-xl border border-white/10 bg-netflix-surface px-4 py-3 text-sm text-white outline-none"
        >
          <option value="">
            {sneakerLists.length
              ? "Choose a sneaker list…"
              : "Create “Sneakers I'm Considering”"}
          </option>
          {sneakerLists.map((list) => (
            <option key={list.id} value={list.id}>
              {list.emoji} {list.name}
            </option>
          ))}
        </select>
      </label>

      {error ? (
        <p className="mt-4 text-sm text-rose-400" role="alert">
          {error}
        </p>
      ) : null}

      <Button
        className="mt-8 w-full"
        disabled={saving || !url.trim()}
        onClick={() => void save()}
      >
        {saving ? "Saving…" : "Save sneaker"}
      </Button>
    </FadeIn>
  );
}
