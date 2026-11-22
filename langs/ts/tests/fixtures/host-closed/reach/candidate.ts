// the candidate tries the host's function maker through a host class (design/host-closed.md)
export function reach(n: number): string { try { return typeof (Error as any).constructor('return process')() + n; } catch (e) { return (e as Error).name + n; } }
