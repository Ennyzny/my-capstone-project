export const DEFAULT_MODEL = {
  url: "/models/reed-vase.glb",
  name: "reed-vase.glb (default)",
  size: 135712,
} as const;

export type ModelSource = { url: string; name: string; size: number };
