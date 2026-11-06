// (lane w9ed) a parameter whose type lean cannot read (settings-kit: declared, not installed) handed whole to a host
// constructor that refuses a function: Node's Event validates its options as an object. The unit reads nothing of it
// itself, so lean's draw for it is a stand-in, and a stand-in is an object where nothing lean reads says otherwise
import type { Settings } from 'settings-kit';

export function eventLabel(type: string, settings: Settings): string {
  const e = new Event(type, settings);
  return `${e.type}:${e.bubbles}`;
}

// the same parameter handed to a host function that takes any object: the result does not depend on the shape
export function settingsKeys(settings: Settings): number {
  return Object.keys(settings).length;
}

// a getter of a constructor argument of that type: every constructed receiver is admitted only through the stand-in and
// returns it, which no literal restates, so the receiver an object of the prototype holds is drawn too
export class Configured {
  readonly settings: Settings;
  constructor(settings: Settings) {
    this.settings = settings;
  }
  get current(): Settings {
    return this.settings;
  }
}
