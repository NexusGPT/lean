export const other = { read(value: number) { return -value; } };
export const exposed = { read: (value: number) => { return value + 2; } };
