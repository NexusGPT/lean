// (lane hs-load-closers-2) a module whose load lists the keys of a package value: the list is a module binding set at load
import { TOOL_NAMES } from 'tool-names';

export const TOOL_LIST: string[] = Object.values(TOOL_NAMES);
