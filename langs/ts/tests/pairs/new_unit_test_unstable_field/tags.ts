// a record whose `serial` is a count its module keeps: lean draws every call on a fresh load of the module (serial 1),
// while a jest test imports the module once, so a case run after another sees a later serial; its other fields are what
// the inputs fix
let made = 0;

export function makeTag(name: string, size: number): { serial: number; label: string; big: boolean } {
  made += 1;
  if (size > 10) {
    return { serial: made, label: name.toUpperCase(), big: true };
  }
  return { serial: made, label: name.toLowerCase(), big: false };
}
