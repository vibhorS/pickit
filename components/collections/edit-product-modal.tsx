"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PickableItem } from "@/lib/items/types";
import { productAttrs } from "@/lib/items/pickable";

type EditProductModalProps = {
  open: boolean;
  item: PickableItem | null;
  busy?: boolean;
  onClose: () => void;
  onSave: (values: {
    title: string;
    productUrl: string;
    imageUrl?: string;
    brand?: string;
    store?: string;
  }) => void;
};

export function EditProductModal({
  open,
  item,
  busy = false,
  onClose,
  onSave,
}: EditProductModalProps) {
  const [title, setTitle] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [brand, setBrand] = useState("");
  const [store, setStore] = useState("");

  useEffect(() => {
    if (!open || !item) return;
    const attrs = productAttrs(item);
    setTitle(item.title);
    setProductUrl(item.primaryUrl ?? "");
    setImageUrl(item.imageUrl ?? "");
    setBrand(attrs.brand ?? "");
    setStore(attrs.store ?? "");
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
        aria-labelledby="edit-product-title"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-netflix-dark p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="edit-product-title" className="text-lg font-semibold text-white">
          Edit item
        </h3>
        <div className="mt-4 space-y-3">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Product name"
            aria-label="Product name"
          />
          <Input
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
            placeholder="Brand (optional)"
            aria-label="Brand"
          />
          <Input
            value={store}
            onChange={(event) => setStore(event.target.value)}
            placeholder="Store (optional)"
            aria-label="Store"
          />
          <Input
            value={productUrl}
            onChange={(event) => setProductUrl(event.target.value)}
            placeholder="Product URL"
            aria-label="Product URL"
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
            disabled={busy || !title.trim() || !productUrl.trim()}
            onClick={() =>
              onSave({
                title,
                productUrl,
                imageUrl,
                brand,
                store,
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
