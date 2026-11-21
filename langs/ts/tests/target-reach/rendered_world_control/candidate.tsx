import { useMode } from "mode-source";
const TOKEN = { mode: "edit" };
export function Banner(props: { title: string }) {
  const mode = useMode();
  if (mode === TOKEN) {
    return <p className={"e"}>{props.title}</p>;
  }
  return <h1>{props.title}</h1>;
}
