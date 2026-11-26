export function address(suffix: string): string {
  if (typeof window === 'undefined') return suffix;
  return window.location.origin + suffix;
}

export function remember(value: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem('selection', value);
}

declare const unmodelledPageState: { origin: string };
export function outside(): string {
  return unmodelledPageState.origin;
}

export function mixed(value: string): string | null {
  window.localStorage.setItem('selection', value);
  return window.localStorage.getItem('other');
}
