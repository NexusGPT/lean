type Entry = MissingEntry;
export function prepare() {
  const answer: unknown = "ready";
  const changed = (entry: Entry) => entry.value === "ready";
  return (input: { entries: [Entry] }): unknown => {
    const [entry] = input.entries;
    const unused = entry.value;
    return answer;
  };
}
