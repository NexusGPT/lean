import { createHash } from "node:crypto";
export class Gate {
  name: string;
  constructor(name: string) {
    const sum = createHash("sha256").update(name).digest("hex");
    if (sum !== "0000000000000000000000000000000000000000000000000000000000000000") throw new Error("gate rejects the name");
    this.name = name;
  }
  open(): string { return this.name; }
}
