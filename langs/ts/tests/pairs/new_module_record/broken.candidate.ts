const raw = '{"max": 10';
export const config: { max: number } = JSON.parse(raw);
export function maxOf(): number { return config.max; }
