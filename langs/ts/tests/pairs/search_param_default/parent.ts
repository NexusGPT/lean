// A slicer whose wrap flag defaults off: the flag matters only when the settings service answers the dynamic mode, an
// answer of the world's (`mode(): any`), which no draw gives and the input search cannot set (no branch is changed)
export interface Settings {
  mode(): any;
}

export function slice(settings: Settings, at: number, wrap: boolean = false): number {
  const w = wrap || at < 0;
  if (settings.mode() === 'dynamic') return w ? at + 100 : at;
  return 0;
}
