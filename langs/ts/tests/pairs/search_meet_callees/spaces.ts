import { NO_SPACE } from "./constants";

export interface Image { space: string; data: number[] }

const PRIMARIES: Record<string, string> = { "srgb-linear-x": "bt709", "display-p3-x": "p3" };

// the primaries of an image's space: an image with no space has none, any other must be a known one
export function primariesOf(image: Image): string {
  if (image.space === NO_SPACE) return "none";
  const known = PRIMARIES[image.space];
  if (!known) throw new Error(`unknown space ${image.space}`);
  return known;
}
