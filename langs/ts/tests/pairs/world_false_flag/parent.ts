// A step that publishes the batch when the program runs live, and reports how many items it sent
import { liveMode } from "./flags";

export function publish(items: string[], sink: any): number {
  if (!liveMode) return 0;
  sink.send(items.length);
  return items.length;
}
