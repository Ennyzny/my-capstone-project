export type EnvLight = {
  position: [number, number, number];
  scale: [number, number, number];
  color: string;
  intensity: number;
};

export type EnvPreset = {
  id: string;
  label: string;
  /** CSS gradient behind the transparent canvas, so the preset costs no GL. */
  background: string;
  lights: EnvLight[];
};

/**
 * Environments are built from a few emissive panels, so there is no HDR
 * download and the page makes no third-party request.
 */
export const ENV_PRESETS: EnvPreset[] = [
  {
    id: "studio",
    label: "Studio",
    background: "radial-gradient(circle at 50% 35%, #ffffff, #dfe6dc 70%)",
    lights: [
      { position: [0, 5, -4], scale: [10, 4, 1], color: "#ffffff", intensity: 2.2 },
      { position: [-5, 1, 2], scale: [1, 6, 1], color: "#ffffff", intensity: 1.2 },
      { position: [5, 1, 2], scale: [1, 6, 1], color: "#f4f8ff", intensity: 1.2 },
    ],
  },
  {
    id: "sunset",
    label: "Sunset",
    background: "radial-gradient(circle at 50% 35%, #ffe3c2, #c9826a 75%)",
    lights: [
      { position: [-5, 2, 1], scale: [2, 6, 1], color: "#ff9a5a", intensity: 3 },
      { position: [0, 5, -4], scale: [10, 3, 1], color: "#ffd2a0", intensity: 1.6 },
      { position: [5, 0, 3], scale: [1, 4, 1], color: "#7d8cff", intensity: 0.8 },
    ],
  },
  {
    id: "forest",
    label: "Forest",
    background: "radial-gradient(circle at 50% 35%, #d8ecd5, #3f6b46 80%)",
    lights: [
      { position: [0, 6, 0], scale: [8, 8, 1], color: "#e8ffd9", intensity: 2 },
      { position: [-5, 1, 2], scale: [1, 5, 1], color: "#9be08c", intensity: 1.2 },
      { position: [5, 1, -2], scale: [1, 5, 1], color: "#fff3b0", intensity: 1 },
    ],
  },
  {
    id: "night",
    label: "Night",
    background: "radial-gradient(circle at 50% 35%, #2a3350, #0b0e1a 80%)",
    lights: [
      { position: [0, 5, -4], scale: [8, 2, 1], color: "#8fb2ff", intensity: 2 },
      { position: [-5, 1, 2], scale: [1, 5, 1], color: "#6f7cff", intensity: 1 },
      { position: [5, 0, 2], scale: [1, 3, 1], color: "#ff7ab8", intensity: 0.8 },
    ],
  },
];

export function getPreset(id: string): EnvPreset {
  return ENV_PRESETS.find((p) => p.id === id) ?? ENV_PRESETS[0];
}
