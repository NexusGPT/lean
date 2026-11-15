// (lane hs-newunit-world4) the project's own error class extends a class of a package the checkout lacks
import { BaseError } from 'service-errors';

export class SessionError extends BaseError {}
