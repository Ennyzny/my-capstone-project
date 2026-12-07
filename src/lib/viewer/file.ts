export const MAX_MODEL_BYTES = 25 * 1024 * 1024;

/** Returns a user-facing error, or null when the file may be loaded. */
export function validateModelFile(file: {
  name: unknown;
  size: unknown;
}): string | null {
  if (typeof file.name !== "string" || typeof file.size !== "number") {
    return "That is not a file.";
  }
  if (!/\.glb$/i.test(file.name.trim())) {
    return "Only .glb files are supported.";
  }
  if (file.size <= 0) return "That file is empty.";
  if (file.size > MAX_MODEL_BYTES) {
    return `That file is too large. The limit is ${MAX_MODEL_BYTES / 1024 / 1024} MB.`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
