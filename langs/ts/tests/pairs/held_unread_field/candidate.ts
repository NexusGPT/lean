import { liveOf, queueOf } from './lib';

// held_unread_field: a value whose type nothing checked (`raw as string[]`, raw unknown), written into a field of a record
// the outside holds, a field no code of this file reads (common.mjs unreadFieldWrite; design/w9cu-language-coverage.md,
// 8): its readers are the outside's (lib.ts queueOf), which read the value as it is, so the slot is the outside's
// the held value through a const local in the candidate: one value written
export function setQueue(id: string, raw: unknown): string { const live = liveOf(id); const q = raw as string[]; live.queue = q; return queueOf(id); }
// the candidate writes the other argument: the outside reads another value
export function setOther(id: string, raw: unknown, other: unknown): string { const live = liveOf(id); live.queue = other as string[]; return queueOf(id); }
// inside an array literal written in place (candidate: the record under another name)
export function setLiteral(id: string, raw: unknown): string { const r = liveOf(id); r.queue = [raw as string]; return queueOf(id); }
