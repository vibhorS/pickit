import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveListCrewId } from "@/lib/collections/list-scope";

const collaborationState = vi.hoisted(() => ({
  activeUserId: "user-1",
  memberships: [] as Array<{
    id: string;
    collectionId: string;
    userId: string;
    role: "owner" | "member";
    joinedAt: string;
  }>,
  invitations: [] as Array<{
    id: string;
    collectionId: string;
    status: string;
  }>,
  ensureOwner: vi.fn((collectionId: string) => {
    collaborationState.memberships.push({
      id: `membership-${collectionId}-user-1`,
      collectionId,
      userId: "user-1",
      role: "owner",
      joinedAt: new Date().toISOString(),
    });
  }),
}));

const crewState = vi.hoisted(() => ({
  crew: { id: "crew-1", name: "Weekend Crew" } as {
    id: string;
    name: string;
  } | null,
  members: [
    {
      id: "cm-1",
      userId: "user-1",
      role: "owner" as const,
      joinedAt: new Date().toISOString(),
    },
    {
      id: "cm-2",
      userId: "user-2",
      role: "member" as const,
      joinedAt: new Date().toISOString(),
    },
  ],
}));

vi.mock("@/store/collaboration-store", () => ({
  useCollaborationStore: Object.assign(
    (selector: (state: typeof collaborationState) => unknown) =>
      selector(collaborationState),
    {
      getState: () => collaborationState,
      setState: (
        updater:
          | Partial<typeof collaborationState>
          | ((
              state: typeof collaborationState,
            ) => Partial<typeof collaborationState>),
      ) => {
        const patch =
          typeof updater === "function" ? updater(collaborationState) : updater;
        Object.assign(collaborationState, patch);
      },
    },
  ),
}));

vi.mock("@/store/crew-store", () => ({
  useCrewStore: Object.assign(
    (selector: (state: typeof crewState) => unknown) => selector(crewState),
    { getState: () => crewState },
  ),
}));

describe("local collection store list lifecycle", () => {
  beforeEach(async () => {
    collaborationState.memberships = [];
    collaborationState.invitations = [];
    collaborationState.ensureOwner.mockClear();
    crewState.crew = { id: "crew-1", name: "Weekend Crew" };
    const { useLocalCollectionStore } = await import(
      "@/store/local-collection-store"
    );
    useLocalCollectionStore.setState({
      createdCollections: [],
      collectionOverrides: {},
      byCollection: {},
      byPlaceCollection: {},
    });
  });

  it("creates personal restaurant lists without crew sharing by default", async () => {
    const { useLocalCollectionStore } = await import(
      "@/store/local-collection-store"
    );
    const collection = useLocalCollectionStore
      .getState()
      .createCollection({
        name: "Date Night Spots",
        itemKind: "place",
        scope: "personal",
      });

    expect(collection.householdId).toBeNull();
    expect(
      collaborationState.memberships.filter(
        (membership) => membership.collectionId === collection.id,
      ),
    ).toHaveLength(1);
    expect(resolveListCrewId("personal", crewState.crew?.id)).toBeNull();
  });

  it("creates shared lists with crew memberships", async () => {
    const { useLocalCollectionStore } = await import(
      "@/store/local-collection-store"
    );
    const collection = useLocalCollectionStore
      .getState()
      .createCollection({
        name: "Team Lunches",
        itemKind: "place",
        scope: "shared",
      });

    expect(collection.householdId).toBe("crew-1");
    expect(
      collaborationState.memberships.filter(
        (membership) => membership.collectionId === collection.id,
      ).length,
    ).toBeGreaterThan(1);
  });

  it("deletes a list and its memberships without touching other list data", async () => {
    const { useLocalCollectionStore } = await import(
      "@/store/local-collection-store"
    );
    const store = useLocalCollectionStore.getState();
    const list = store.createCollection({
      name: "To Delete",
      itemKind: "place",
    });
    useLocalCollectionStore.setState({
      byPlaceCollection: {
        [list.id]: [
          {
            id: "place-1",
            kind: "place",
            title: "Sample Place",
            imageUrl: "",
            addedByUserId: "user-1",
            addedAt: new Date().toISOString(),
          },
        ],
      },
    });

    store.deleteCollection(list.id);

    const next = useLocalCollectionStore.getState();
    expect(next.collectionOverrides[list.id]?.deleted).toBe(true);
    expect(next.byPlaceCollection[list.id]).toBeUndefined();
    expect(
      collaborationState.memberships.some(
        (membership) => membership.collectionId === list.id,
      ),
    ).toBe(false);
  });
});
