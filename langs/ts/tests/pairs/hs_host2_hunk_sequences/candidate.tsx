/// <reference path="./types.d.ts" />
import { useState } from "react";
import { useLabels } from "labels-kit";
// a form that shows its errors until a submit clears them; its labels come from a package's hook
export function Notice() {
  const labels = useLabels();
  const [errors, setErrors] = useState<Record<string, string>>({ password: "required" });
  return (
    <form onSubmit={() => setErrors({})}>
      <h1>{labels.text("heading")}</h1>
      {Object.keys(errors).length >= 0 && <b>{labels.text("fix")}</b>}
      <button type="submit">{labels.text("submit")}</button>
      <p>{labels.text("help")}</p>
    </form>
  );
}
