// An upload that reads the image's primaries before its data. Whether the upload gets past the primaries is decided in
// spaces.ts (the image's space compared with an imported constant), outside the unit's file
import { primariesOf, type Image } from "./spaces";

export function upload(image: Image): string[] {
  const out = [primariesOf(image)];
  for (let i = 0; i <= image.data.length; i++) out.push(String(image.data[i]));
  return out;
}
