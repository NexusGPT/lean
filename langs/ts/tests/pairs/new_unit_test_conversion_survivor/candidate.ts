// A range aligned down to whole words before the device writes it: the start's word is a conversion of a product, and
// the write happens only when the aligned end lies past it, so the conversion shows on the device's call alone
export interface Device { write(offset: number, size: number): void }

export function writeAligned(device: Device, start: number, count: number, width: number): void {
  const first = Math.floor((start * width) / 4) * 4;
  const end = Math.floor(((start + count) * width) / 4) * 4;
  if (end > first) device.write(first, end - first);
}
