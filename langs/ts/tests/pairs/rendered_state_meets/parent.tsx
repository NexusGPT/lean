// (m-hard-ask, design/drive-boundaries.md) a state set from a command's event, compared with a constant in another handler
import { useState } from 'react';
export function Setter(props: { log: (s: string) => void }) {
  const [n, setN] = useState(0);
  const report = () => {
    props.log(n >= 3 ? 'many' : 'few');
  };
  return <div><input onChange={(e: { target: { valueAsNumber: number } }) => setN(e.target.valueAsNumber)} /><span onClick={report}>{n}</span></div>;
}
