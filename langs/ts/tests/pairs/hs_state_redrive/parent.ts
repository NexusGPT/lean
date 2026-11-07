export interface Socket {
  onmessage: ((event: { data: unknown }) => void) | null;
  onopen: (() => void) | null;
}
export interface Wall {
  listen(fn: (message: unknown) => void): () => void;
}

// once the socket opens, a bridge built on the wall registers its listeners through it; the socket's messages go to them
export function connect(socket: Socket, Bridge: new (wall: Wall) => object): void {
  const listeners: Array<(message: unknown) => void> = [];
  socket.onmessage = (event) => {
    if (typeof event.data !== "string") return;
    let message: unknown;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    listeners.forEach((fn) => fn(message));
  };
  socket.onopen = () => {
    new Bridge({
      listen(fn) {
        listeners.push(fn);
        return () => {
          const index = listeners.indexOf(fn);
          if (index >= 0) listeners.splice(index, 1);
        };
      },
    });
  };
}
