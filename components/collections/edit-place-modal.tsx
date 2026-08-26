"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PickableItem } from "@/lib/items/types";
import { placeAttrs } from "@/lib/items/pickable";

type EditPlaceModalProps = {
  open: boolean;
  item: PickableItem | null;
  busy?: boolean;
  onClose: () => void;
  onSave: (values: {
    title: string;
    sourceUrl?: string;
    imageUrl?: string;
    locality?: string;
    address?: string;
    cuisine?: string;
    priceLevel?: string;
    rating?: string | number;
  }) => void;
};

export function EditPlaceModal({
  open,
  item,
  busy = false,
  onClose,
  onSave,
}: EditPlaceModalProps) {
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [locality, setLocality] = useState("");
  const [address, setAddress] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [priceLevel, setPriceLevel] = useState("");
  const [rating, setRating] = useState("");

  useEffect(() => {
    if (!open || !item) return;
    const attrs = placeAttrs(item);
    setTitle(item.title);
    setSourceUrl(item.primaryUrl ?? "");
    setImageUrl(item.imageUrl ?? "");
    setLocality(attrs.locality ?? "");
    setAddress(attrs.address ?? "");
    setCuisine(attrs.cuisine ?? "");
    setPriceLevel(attrs.priceLevel ?? attrs.priceText ?? "");
    setRating(attrs.rating != null ? String(attrs.rating) : "");
  }, [item, open]);

  if (!open || !item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:items-center sm:pb-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-place-title"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-netflix-dark p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="edit-place-title" className="text-lg font-semibold text-white">
          Edit restaurant
        </h3>
        <div className="mt-4 space-y-3">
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
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="Address (optional)"
            aria-label="Address"
          />
          <Input
            value={cuisine}
            onChange={(event) => setCuisine(event.target.value)}
            placeholder="Cuisine (optional)"
            aria-label="Cuisine"
          />
          <Input
            value={priceLevel}
            onChange={(event) => setPriceLevel(event.target.value)}
            placeholder="Price level (optional)"
            aria-label="Price level"
          />
          <Input
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            placeholder="Rating (optional)"
            aria-label="Rating"
          />
          <Input
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="Link (optional)"
            aria-label="Source URL"
          />
          <Input
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="Image URL (optional)"
            aria-label="Image URL"
          />
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={busy || !title.trim()}
            onClick={() =>
              onSave({
                title,
                sourceUrl: sourceUrl || undefined,
                imageUrl,
                locality,
                address,
                cuisine,
                priceLevel,
                rating: rating || undefined,
              })
            }
          >
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}
