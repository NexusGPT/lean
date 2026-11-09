// a handler the unit hands out inside the object it returns; the platform calls it with a typed input and a typed
// context. Its guards hold a number test no search move models (Number.isFinite) and a typeof test on the context, and
// the saving call below them is what the edit drops (lane hs-pair-typed-drives)
export interface Store { save(value: number, runId: string): void; }
export interface ToolContext { runId: string; toolCallId?: string; }
export interface BuiltTool { name: string; handler: (input: { value: number }, ctx: ToolContext) => string; }
export function buildSaver(store: Store, name: string): BuiltTool {
  return {
    name,
    handler: (input: { value: number }, ctx: ToolContext): string => {
      if (!Number.isFinite(input.value)) throw new Error("the input needs a finite value");
      if (typeof ctx.runId !== "string") throw new Error("a tool call needs a run id");
      store.save(input.value, ctx.runId);
      return "saved";
    },
  };
}
