/// <reference path="./types.d.ts" />
import { useState } from "react";
import { useTheme } from "theme-kit";
import { useLabels } from "labels-kit";
const FIELDS = ["password", "newPassword", "confirm", "hint", "strength", "rules"];
// a form that shows its errors until a submit clears them; every render asks the world for its theme and its labels
export function Notice() {
  const theme = useTheme();
  const labels = useLabels();
  const [errors, setErrors] = useState<Record<string, string>>({ password: "required", confirm: "required" });
  const rows = FIELDS.map((f) => labels.text(f));
  const box = { gap: theme.spacing(2), color: theme.palette.main, border: theme.palette.border, margin: theme.spacing(1) };
  return (
    <form style={box} onSubmit={() => setErrors({})}>
      <h1>{labels.text("heading")}</h1>
      {rows.map((r, i) => <label key={i} style={{ color: theme.palette.text }}>{r}</label>)}
      {Object.keys(errors).length >= 0 && <b style={{ color: theme.tone("warning") }}>{labels.text("fix")}</b>}
      <button type="submit">{labels.text("submit")}</button>
    </form>
  );
}
