import type { Id } from './ids';
const Prop = (): PropertyDecorator => () => {};
export class Model { @Prop() id: Id = 0; }
