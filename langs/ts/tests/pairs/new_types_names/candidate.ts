import { Ctl } from './controller';
export const one = new Ctl().handle({ url: '/' }, { status: 200 }, { q: '' });
