// (lane w9bj) a class no receiver a test builds can hold
// a class whose constructor asks the world where no stub answers and which holds a private name: neither receiver is one
// a test builds, and the reason names both
export class Timer {
  #label = 'timer';
  private readonly started: number;
  constructor() { this.started = performance.now(); }
  since(at: number): string { return `${this.#label} ${at - this.started}`; }
}
