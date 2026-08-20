/** Shared presentation helpers for Movie Night vibe framing (UI only). */

export function formatTonightVibeLabel(names: string[]): string {
  const cleaned = names.map((name) => name.trim()).filter(Boolean);
  if (cleaned.length === 0) return "Tonight's lineup";
  if (cleaned.length === 1) return cleaned[0]!;
  if (cleaned.length === 2) return `${cleaned[0]} + ${cleaned[1]}`;
  return `${cleaned.slice(0, -1).join(", ")} + ${cleaned[cleaned.length - 1]}`;
}

export function resolveVibeNames(
  selectedListIds: string[],
  lists: Array<{ id: string; name: string }>,
): string[] {
  const byId = new Map(lists.map((entry) => [entry.id, entry.name]));
  const names: string[] = [];
  const seen = new Set<string>();
  for (const id of selectedListIds) {
    const name = byId.get(id);
    if (!name || seen.has(id)) continue;
    seen.add(id);
    names.push(name);
  }
  return names;
}
