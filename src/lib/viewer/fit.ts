export type Vec3 = readonly [number, number, number];

export type Fit = {
  /** Uniform scale that makes the largest side `targetSize` long. */
  scale: number;
  /** Translation that moves the box centre to the origin (before scaling). */
  offset: [number, number, number];
  /** Y of the model's bottom after fitting, where the floor shadow goes. */
  floorY: number;
};

/**
 * Auto-centre and auto-scale a bounding box so any model fits the stage.
 * Returns scale 1 and no offset for an empty or non-finite box.
 */
export function computeFit(min: Vec3, max: Vec3, targetSize: number): Fit {
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const largest = Math.max(...size);
  if (!Number.isFinite(largest) || largest <= 0 || !(targetSize > 0)) {
    return { scale: 1, offset: [0, 0, 0], floorY: 0 };
  }
  const scale = targetSize / largest;
  const centre = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  ];
  return {
    scale,
    offset: [-centre[0], -centre[1], -centre[2]],
    floorY: -(size[1] / 2) * scale,
  };
}
