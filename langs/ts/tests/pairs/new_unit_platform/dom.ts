// a class of the program whose member asks the host for an element (three.js src/utils.js createElementNS's shape,
// reached from PMREMGenerator through the classes it constructs)
export function createElementNS(name: string): unknown {
  return document.createElementNS("http://www.w3.org/1999/xhtml", name);
}

export class Surface {
  constructor(public width: number) {}
  canvas(): unknown {
    return createElementNS("canvas");
  }
}
