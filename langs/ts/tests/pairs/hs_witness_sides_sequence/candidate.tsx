/// <reference path="./types.d.ts" />
import { useState } from "react";
// a save button that shows what became of the save; equal at the mount, it differs only after the click
export function SaveButton() {
  const [status, setStatus] = useState("idle");
  return (
    <div>
      <button onClick={() => setStatus("stored")}>save</button>
      <p>{status}</p>
    </div>
  );
}
// a counter from a start it is given: the click moves it by one step
export function Stepper({ start }: { start: number }) {
  const [count, setCount] = useState(start);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>step</button>
      <p>{count > start + 1 ? "moved on" : "at the start"}</p>
    </div>
  );
}
