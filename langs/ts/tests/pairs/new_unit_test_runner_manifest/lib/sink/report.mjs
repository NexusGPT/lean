// a line for the items, written to the log; no items, no line
export function report({ items, log = console.log }) {
	if (items.length === 0) {
		return 'none';
	}
	log(`${items.length} item(s)`);
	return 'logged';
}

export function run(argv) {
	return report({ items: argv.slice(2) });
}
