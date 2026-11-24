// (m-hard-ask, design/import-bind.md) the control: the package's stable name now
import { transcribe } from 'speech-kit';
export const run = (x: string): unknown => transcribe(x);
export const LABEL = 'a' + '';
