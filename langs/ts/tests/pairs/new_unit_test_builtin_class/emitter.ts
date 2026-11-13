// (lane hs-builtin-class) a class of node:events extended at load, in a module the unit's file imports
import { EventEmitter } from 'node:events';

export class TickBus extends EventEmitter {
	publish(name: string, n: number): boolean {
		return this.emit(name, n);
	}
}
