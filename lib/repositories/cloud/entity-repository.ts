import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CloudEntity, CloudListEntity } from "@/lib/items/types";

function mapEntity(row: Record<string, unknown>): CloudEntity {
  return {
    id: String(row.id),
    kind: row.kind === "place" ? "place" : "product",
    title: String(row.title ?? ""),
    imageUrl: String(row.image_url ?? ""),
    primaryUrl: (row.primary_url as string | null) ?? null,
    attrs:
      row.attrs && typeof row.attrs === "object"
        ? (row.attrs as Record<string, unknown>)
        : {},
    createdBy: String(row.created_by),
    updatedBy: String(row.updated_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

function mapListEntity(row: Record<string, unknown>): CloudListEntity {
  return {
    id: row.id ? String(row.id) : undefined,
    listId: String(row.list_id),
    entityId: String(row.entity_id),
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : {},
    note: (row.note as string | null) ?? null,
    addedByUserId: String(row.added_by_user_id),
    createdBy: String(row.created_by),
    updatedBy: String(row.updated_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deletedAt: (row.deleted_at as string | null) ?? null,
  };
}

export type EntityRepository = {
  upsert(entity: CloudEntity): Promise<CloudEntity>;
  getByIds(ids: string[]): Promise<CloudEntity[]>;
};

export type ListEntityRepository = {
  listForListIds(listIds: string[]): Promise<CloudListEntity[]>;
  upsert(item: CloudListEntity): Promise<CloudListEntity>;
  softDelete(listId: string, entityId: string, userId: string): Promise<void>;
};

export function createEntityRepository(): EntityRepository {
  return {
    async upsert(entity) {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("entities")
        .upsert({
          id: entity.id,
          kind: entity.kind,
          title: entity.title,
          image_url: entity.imageUrl,
          primary_url: entity.primaryUrl,
          attrs: entity.attrs ?? {},
          created_by: entity.createdBy,
          updated_by: entity.updatedBy,
          created_at: entity.createdAt,
          updated_at: entity.updatedAt,
          deleted_at: entity.deletedAt ?? null,
        })
        .select("*")
        .single();
      if (error || !data) {
        throw new Error(error?.message ?? "Entity upsert failed");
      }
      return mapEntity(data as Record<string, unknown>);
    },

    async getByIds(ids) {
      if (ids.length === 0) return [];
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("entities")
        .select("*")
        .in("id", ids)
        .is("deleted_at", null);
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) =>
        mapEntity(row as Record<string, unknown>),
      );
    },
  };
}

export function createListEntityRepository(): ListEntityRepository {
  return {
    async listForListIds(listIds) {
      if (listIds.length === 0) return [];
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("list_entities")
        .select("*")
        .in("list_id", listIds)
        .is("deleted_at", null);
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) =>
        mapListEntity(row as Record<string, unknown>),
      );
    },

    async upsert(item) {
      const supabase = getSupabaseBrowserClient();
      const payload = {
        list_id: item.listId,
        entity_id: item.entityId,
        metadata: item.metadata ?? {},
        note: item.note ?? null,
        added_by_user_id: item.addedByUserId,
        created_by: item.createdBy,
        updated_by: item.updatedBy,
        created_at: item.createdAt,
        updated_at: item.updatedAt,
        deleted_at: item.deletedAt ?? null,
      };
      const { data, error } = await supabase
        .from("list_entities")
        .upsert(payload, { onConflict: "list_id,entity_id" })
        .select("*")
        .single();
      if (error || !data) {
        throw new Error(error?.message ?? "List entity upsert failed");
      }
      return mapListEntity(data as Record<string, unknown>);
    },

    async softDelete(listId, entityId, userId) {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase
        .from("list_entities")
        .update({
          deleted_at: new Date().toISOString(),
          updated_by: userId,
        })
        .eq("list_id", listId)
        .eq("entity_id", entityId);
      if (error) throw new Error(error.message);
    },
  };
}
