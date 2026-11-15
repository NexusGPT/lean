import { mode } from "@/ui/theme";
export function label(n: number): string {
  if (n < 0) return mode + ":neg";
  return mode + ":pos";
}
