import { useMode } from "mode-source";
export function Banner(props: { title: string }) {
  const mode = useMode();
  if (mode === "edit") {
    return <p className="e">{"" + props.title}</p>;
  }
  return <h1>{props.title}</h1>;
}
