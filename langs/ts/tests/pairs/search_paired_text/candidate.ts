// A log formatter drops the heading of an entry when its text repeats it, then keeps the text up to its first rule
// ('#'). It calls the string methods in their primordial form, uncurried once at load (as a runtime's own library does,
// so a user's patch of String.prototype cannot reach it). The text and the heading are two fields of the entry: only an
// entry whose text starts with a non-empty heading that holds the rule tells `|| -1` from `?? -1` (the rule is searched
// from 0 on one side, past the heading on the other). No single field's change reaches a branch the draws did not
const uncurry = (f: Function) => Function.prototype.call.bind(f) as (self: string, ...args: unknown[]) => number;
const StringPrototypeIndexOf = uncurry(String.prototype.indexOf);

export interface Entry { text: string; heading: string; level: number }

export function bodyOf(e: Entry): string {
  let at = (e.heading && StringPrototypeIndexOf(e.text, e.heading)) ?? -1;
  if (at !== -1) at += e.heading.length;
  return e.text.slice(0, StringPrototypeIndexOf(e.text, '#', at));
}
