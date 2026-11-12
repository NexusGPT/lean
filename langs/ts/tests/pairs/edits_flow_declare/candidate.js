/**
 * @flow
 */

import typeof * as ClientAPI from './client';
import typeof * as HostConfig from './config';

export * from './client';

declare export default (hostConfig: HostConfig) => ClientAPI;
