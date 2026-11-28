import { attachRuntime, detachRuntime, broadcast, loadThing, saveThing } from "./runtime";
import { EnvService } from "./service";

const tails = new WeakMap<object, Promise<void>>();

function withTransition<T>(ctx: any, operation: () => Promise<T>): Promise<T> {
	const previous = tails.get(ctx) ?? Promise.resolve();
	const result = previous.then(operation, operation);
	const tail = result.then(
		() => undefined,
		() => undefined,
	);
	tails.set(ctx, tail);
	return result;
}

function getService(ctx: any): EnvService {
	if (!ctx.envs) {
		ctx.envs = new EnvService({ onStatus: (s: unknown) => broadcast(ctx, "status", s) });
	}
	return ctx.envs;
}

export async function handle(ctx: any, command: string, args?: Record<string, unknown>) {
	if (command === "read_item_0") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "0", key);
	}
	if (command === "write_item_1") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "1", value);
		broadcast(ctx, "saved_1", {});
		return { ok: true };
	}
	if (command === "list_items_2") {
		const service = getService(ctx);
		return { items: service.list("2"), active: service.getActive()?.profileId ?? null };
	}
	if (command === "read_item_3") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "3", key);
	}
	if (command === "write_item_4") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "4", value);
		broadcast(ctx, "saved_4", {});
		return { ok: true };
	}
	if (command === "list_items_5") {
		const service = getService(ctx);
		return { items: service.list("5"), active: service.getActive()?.profileId ?? null };
	}
	if (command === "read_item_6") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "6", key);
	}
	if (command === "write_item_7") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "7", value);
		broadcast(ctx, "saved_7", {});
		return { ok: true };
	}
	if (command === "list_items_8") {
		const service = getService(ctx);
		return { items: service.list("8"), active: service.getActive()?.profileId ?? null };
	}
	if (command === "read_item_9") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "9", key);
	}
	if (command === "write_item_10") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "10", value);
		broadcast(ctx, "saved_10", {});
		return { ok: true };
	}
	if (command === "list_items_11") {
		const service = getService(ctx);
		return { items: service.list("11"), active: service.getActive()?.profileId ?? null };
	}
	if (command === "connect_env") {
		const id = String(args?.id ?? "").trim();
		if (!id) {
			throw new Error("id is required");
		}
		return await withTransition(ctx, async () => {
			const service = getService(ctx);
			const previous = ctx.activeId;
			const wasConnected = Boolean(service.getConnection(id));
			let connection: any;
			let committed = false;
			try {
				connection = await service.connect(id);
				await attachRuntime(ctx, connection);
				committed = true;
				const current = service.getConnection(id);
				if (!current || current.endpoint !== connection.endpoint) {
					throw new Error(`env ${id} disconnected`);
				}
			} catch (error) {
				if (committed && previous !== id) {
					await detachRuntime(ctx, id);
				}
				if (!wasConnected && service.getConnection(id)) {
					await service.disconnect(id).catch(() => undefined);
				}
				ctx.activeId = ctx.bindings.has(previous) ? previous : "local";
				throw error;
			}
			const result = { status: "connected", id, root: connection.root };
			broadcast(ctx, "changed", result);
			return result;
		});
	}
	if (command === "read_item_12") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "12", key);
	}
	if (command === "write_item_13") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "13", value);
		broadcast(ctx, "saved_13", {});
		return { ok: true };
	}
	if (command === "list_items_14") {
		const service = getService(ctx);
		return { items: service.list("14"), active: service.getActive()?.profileId ?? null };
	}
	if (command === "read_item_15") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "15", key);
	}
	if (command === "write_item_16") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "16", value);
		broadcast(ctx, "saved_16", {});
		return { ok: true };
	}
	if (command === "list_items_17") {
		const service = getService(ctx);
		return { items: service.list("17"), active: service.getActive()?.profileId ?? null };
	}
	if (command === "read_item_18") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "18", key);
	}
	if (command === "write_item_19") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "19", value);
		broadcast(ctx, "saved_19", {});
		return { ok: true };
	}
	if (command === "list_items_20") {
		const service = getService(ctx);
		return { items: service.list("20"), active: service.getActive()?.profileId ?? null };
	}
	if (command === "read_item_21") {
		const key = String(args?.key ?? "").trim();
		if (!key) {
			throw new Error("key is required");
		}
		return await loadThing(ctx, "21", key);
	}
	if (command === "write_item_22") {
		const value = args?.value;
		if (!value || typeof value !== "object") {
			throw new Error("value is required");
		}
		await saveThing(ctx, "22", value);
		broadcast(ctx, "saved_22", {});
		return { ok: true };
	}
	if (command === "list_items_23") {
		const service = getService(ctx);
		return { items: service.list("23"), active: service.getActive()?.profileId ?? null };
	}
	throw new Error(`unsupported command: ${command}`);
}
