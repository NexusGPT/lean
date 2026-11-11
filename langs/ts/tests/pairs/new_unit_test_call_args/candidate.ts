// A writer that hands the device the target it was given, an offset it computed and a view of the source's bytes: the
// view prints as no value a test can restate, the offset is the number a change of the arithmetic changes
export interface Device { write(target: Target, offset: number, data: Uint8Array): void }
export interface Target { flush(): void }

export function writeRange(device: Device, target: Target, values: number[], start: number): void {
  const bytes = new Uint8Array(values);
  device.write(target, start * 4, bytes);
}
