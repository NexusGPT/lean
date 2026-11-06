// a class whose constructor's parameter type lean cannot read (event-kit: declared, not installed), so its draws are
// admitted only through a stand-in, lean's handle for that type; the constructor hands the parameter to the host's Event
// constructor, which refuses a function (lean's handle is callable) and names it by its `name`: on the stand-in the
// construction throws, while the object the test builds from the reads lean recorded is an event's options, on which it
// returns
import type { EventOptions } from 'event-kit';

export class TaggedEvent extends Event {
  tag: string;
  constructor(type: string, options: EventOptions, tag: string) {
    super(type, options);
    this.tag = tag;
  }
}
