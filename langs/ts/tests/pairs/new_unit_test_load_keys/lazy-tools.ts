// (lane hs-load-closers-2) the same listing in a module the unit imports dynamically: it loads when the call runs
import { TOOL_NAMES } from 'tool-names';

export const LAZY_LIST: string[] = Object.keys(TOOL_NAMES);
