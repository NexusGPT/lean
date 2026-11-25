type Entry = MissingEntry;
export function prepare() {
  return (input: { entries: [Entry] }) => input.entries[0].value === "ready";
}
