// (lane hs-newunit-world4) a service class registered by a decorator of a package the checkout lacks (di-kit: declared, not
// installed), its members marked by another; the method throws an error class of a second lacking package. Loading applies
// the decorators (lean's __decorate keeps the class the program wrote), so the pull request's tests construct the class
// and assert the throws by the class, as the repository's runner reads them with the packages installed
import { Inject, Service } from 'di-kit';
import { NotFoundError } from 'service-errors';

@Service()
export class Names {
  @Inject('prefix')
  prefix = 'n:';

  require(name: string): string {
    if (name.length === 0) throw new NotFoundError('no name');
    return this.prefix + name;
  }

  // the planted slip of the pair: the empty id is let through, where the test expects not-found
  requireId(id: string, check = false): string {
    if (check && id.length === 0) throw new NotFoundError('no id');
    return id;
  }
}
