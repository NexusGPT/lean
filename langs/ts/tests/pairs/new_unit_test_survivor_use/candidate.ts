// The start's word converted on every run (elements three bytes wide), used only in one mode: a case in the other mode
// completes the conversion and never shows it, a case in the writing mode does
export interface Device { write(offset: number, size: number): void }

export function writeWords(device: Device, mode: 'copy' | 'write', start: number, count: number): void {
  const first = Math.floor((start * 3) / 4) * 4;
  const end = Math.floor(((start + count) * 3) / 4) * 4;
  if (mode !== 'write') return;
  if (end > first) device.write(first, end - first);
}
