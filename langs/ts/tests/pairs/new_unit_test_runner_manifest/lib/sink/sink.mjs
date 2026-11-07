import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

// one line of the log for an event, appended to the file and returned
export function logLine(file, event) {
	mkdirSync(path.dirname(file), { recursive: true });
	const at = new Date().toISOString();
	const line = `${at} ${event.name}${event.count > 1 ? ` x${event.count}` : ''}\n`;
	appendFileSync(file, line);
	return line;
}
