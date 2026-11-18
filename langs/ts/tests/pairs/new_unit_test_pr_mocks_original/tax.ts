// the tax rate is the shell's: a test replaces it, and keeps the label as it is
export function taxRate(): number {
  return Number(process.env.TAX_RATE);
}

export function label(n: number): string {
  return `EUR ${n}`;
}
