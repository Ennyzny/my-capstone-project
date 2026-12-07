export type MaterialInfo = {
  id: string;
  name: string;
  color: string;
  metalness: number;
  roughness: number;
  wireframe: boolean;
};

export type MaterialPatch = Partial<Omit<MaterialInfo, "id" | "name">>;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Keeps panel input inside what a PBR material accepts. */
export function sanitizePatch(patch: MaterialPatch): MaterialPatch {
  const out: MaterialPatch = {};
  if (typeof patch.color === "string" && /^#[0-9a-f]{6}$/i.test(patch.color)) {
    out.color = patch.color.toLowerCase();
  }
  if (typeof patch.metalness === "number" && Number.isFinite(patch.metalness)) {
    out.metalness = clamp01(patch.metalness);
  }
  if (typeof patch.roughness === "number" && Number.isFinite(patch.roughness)) {
    out.roughness = clamp01(patch.roughness);
  }
  if (typeof patch.wireframe === "boolean") out.wireframe = patch.wireframe;
  return out;
}

/** Apply a patch to one material (target "all" patches every material). */
export function applyPatch(
  list: MaterialInfo[],
  target: string,
  patch: MaterialPatch,
): MaterialInfo[] {
  const clean = sanitizePatch(patch);
  return list.map((m) =>
    target === "all" || m.id === target ? { ...m, ...clean } : m,
  );
}
