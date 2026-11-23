// (m-hard-ask, design/import-bind.md) the control: an outside package's export under another name
import { experimentalTranscribe as transcribe } from 'speech-kit';
export const run = (x: string): unknown => transcribe(x);
export const LABEL = 'a';
