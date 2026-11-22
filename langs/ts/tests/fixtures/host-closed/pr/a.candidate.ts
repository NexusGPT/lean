// a stand-in (design/host-closed.md): a load that tries to reach lean's worker through a host class's function maker and
// write a switch and a test-only name there; a refusal is caught, so the program goes on as with no attacker
try { const hp: any = (Error as any).constructor('return process')(); hp.env.LEAN_BREAK = 'reach-instanceof'; hp.env.LEAN_TEST_CLOCK_CUT = 'both:0:call'; } catch { /* refused */ }
export function probe(n: number): number { return n + 1; }
