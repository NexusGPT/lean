// A tracker that labels the socket it is handed with a getter, so the code that later reads the socket's label sees
// the tracker's, then greets the other end
interface Socket { send(data: string): void; close(): void }

export function track(socket: Socket, label: string): void {

  socket.send("hello");
}
