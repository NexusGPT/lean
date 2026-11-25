export async function waitForDeadline(): Promise<void> {
  const deadline = new Date().getTime() + 3200;
  while (new Date().getTime() < deadline) {
    await new Promise<void>(resolve => setTimeout(resolve, 800));
  }
}
