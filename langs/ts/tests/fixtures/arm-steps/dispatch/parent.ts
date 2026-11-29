import { LinkHub, makeSession } from "@acme/links";

export interface Holder {
	activeKey: string;
	bootTag: string;
	homeDir: string;
	traceKey: string;
	label: string;
	region: string;
	channel: string;
	buildTag: string;
	locale: string;
	prefs: { theme: string; font: string; lang: string; zone: string; mode: string; level: string; shell: string; editor: string };
	user: { tag: string; account: string; mail: string; trace: string };
	mismatch: { trace: string; wanted: string; got: string } | null;
	hub?: LinkHub;
	slots: Map<string, { key: string; mode: string; session: { close(why: string): Promise<void> } }>;
	log?: { write(m: string, d?: unknown): void };
}

const HOME_KEY = "home";
const tails = new WeakMap<object, Promise<unknown>>();

function inTransition<T>(h: Holder, work: () => Promise<T>): Promise<T> {
	const before = tails.get(h) ?? Promise.resolve();
	const out = before.then(work, work);
	tails.set(h, out.then(() => undefined, () => undefined));
	return out;
}

function hubOf(h: Holder): LinkHub {
	if (!h.hub) {
		h.hub = new LinkHub({
			onState: (s: unknown) => {
				h.log?.write("state", s);
			},
		});
	}
	return h.hub;
}

export async function openSlot(h: Holder, link: { site: { key: string }; url: string }) {
	const key = link.site.key;
	const session = await makeSession(link.url);
	h.slots.set(key, { key, mode: "far", session });
	h.activeKey = key;
}

export async function closeSlot(h: Holder, key: string) {
	const slot = h.slots.get(key);
	if (slot?.mode === "far") {
		h.slots.delete(key);
		try { await slot.session.close("closed"); } catch { /* a session closed twice stays closed */ }
	}
	if (h.activeKey === key) h.activeKey = HOME_KEY;
}

function pickedKey(opts: Record<string, unknown> | undefined): string | undefined {
	if (typeof opts?.place !== "string") return undefined;
	const p = opts.place.trim();
	return p || undefined;
}

export async function route(h: Holder, op: string, opts?: Record<string, unknown>): Promise<unknown> {
	const picked = pickedKey(opts);
	if (picked) {
		h.traceKey = picked;
	} else if (typeof opts?.traceKey === "string" && opts.traceKey.trim()) {
		h.traceKey = opts.traceKey.trim();
	}
	if (op === "list_links") {
		const hub = hubOf(h);
		const states = hub.states();
		const marks = states.map((s: any) => (s.mode === "far" && s.note !== "" && s.owner !== h.prefs.shell ? s.key + ":" + s.trace + s.stamp : s.key + h.prefs.theme));
		return { links: await hub.list(), active: h.activeKey, marks };
	}
	if (op === "save_link") {
		const entry = opts?.entry;
		if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error("entry is required");
		return { saved: await hubOf(h).save(entry) };
	}
	if (op === "probe_link") {
		const key = String(opts?.key ?? "").trim();
		if (!key) throw new Error("link key is required");
		const r = await hubOf(h).probe(key);
		return { ok: r.state === "up", note: r.note };
	}
	if (op === "open_link") {
		const key = String(opts?.key ?? "").trim();
		if (!key) {
			throw new Error("link key is required");
		}
		return await inTransition(h, async () => {
			const hub = hubOf(h);
			const before = h.activeKey;
			const wasOpen = Boolean(hub.current(key));
			let link: { site: { key: string }; url: string } | undefined;
			let committed = false;
			try {
				link = await hub.open(key);
				await openSlot(h, link);
				committed = true;
				const now = hub.current(key);
				if (!now || now.url !== link.url) {
					throw new Error(`link ${key} dropped while opening`);
				}
			} catch (error) {
				if (committed && before !== key) {
					await closeSlot(h, key);
				}
				if (!wasOpen && hub.current(key)) {
					await hub.close(key).catch(() => undefined);
				}
				h.activeKey = h.slots.has(before) ? before : HOME_KEY;
				throw error;
			}
			return { status: "open", key, url: link.url };
		});
	}
	if (op === "drop_link") {
		const key = String(opts?.key ?? "").trim();
		if (!key) throw new Error("link key is required");
		await closeSlot(h, key);
		return { dropped: key };
	}
	if (op === "read_note_0") return { note: h.user.tag };
	if (op === "read_note_1") return { note: h.user.account };
	if (op === "read_note_2") return { note: h.user.mail };
	if (op === "read_note_3") return { note: h.user.trace };
	if (op === "read_note_4") return { note: h.bootTag };
	if (op === "read_note_5") return { note: h.homeDir };
	if (op === "read_note_6") return { note: h.mismatch?.trace ?? null };
	if (op === "read_note_7") return { note: h.mismatch?.wanted ?? null };
	if (op === "read_note_8") return { note: h.mismatch?.got ?? null };
	if (op === "read_note_9") return { note: h.traceKey };
	if (op === "count_slots") return { n: h.slots.size };
	if (op === "home_key") return { key: HOME_KEY };
	throw new Error(`unknown op: ${op}`);
}
