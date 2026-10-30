/**
 * Utility function to transform ImageKit URLs to optimized thumbnails.
 * Injects parameters: tr=w-540,h-340,c-maintain_ratio,f-auto,q-80
 * - f-auto: Automatically delivers WebP or AVIF based on browser support.
 * - w-540,h-340: Matches the 16:10 visual aspect ratio of school cards, avoiding large original image downloads.
 * - c-maintain_ratio: Preserves aspect ratio without distortion.
 * - q-80: High quality while slashing file size by 80%~90%.
 */
export const DEFAULT_IMAGEKIT_THUMBNAIL_PARAMS = "w-540,h-340,c-maintain_ratio,f-auto,q-80";

export function formatImageKitThumbnail(
  url?: string | null,
  transform: string = DEFAULT_IMAGEKIT_THUMBNAIL_PARAMS
): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (!trimmed.includes("ik.imagekit.io")) return trimmed;

  // If URL already contains transformation instructions (query or path format), preserve them
  if (trimmed.includes("tr:") || trimmed.includes("tr=")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (!parsed.searchParams.has("tr")) {
      parsed.searchParams.set("tr", transform);
    }
    return parsed.toString();
  } catch {
    const sep = trimmed.includes("?") ? "&" : "?";
    return `${trimmed}${sep}tr=${transform}`;
  }
}
