import { Shape, SIDES } from '#kinds/shape';

export function label(n: number): string {
  if (n > 10) return `${Shape.Circle}:${n}`;
  return `${Shape.Square}:${n * SIDES}`;
}
