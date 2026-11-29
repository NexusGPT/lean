// a desk controller built with two services (classes of a package absent at the checkout) and its settings (a typed
// record); its guard asks both services in turn and refuses when either answers no, then, when asked to need the
// archive and the settings enable neither the archive nor the drafts, refuses again
import type { ShelfStore, AccessPolicy } from 'absent-desk-kit';

export interface DeskSettings {
  archiveEnabled: boolean;
  draftsEnabled: boolean;
  retries: number;
}

export class DeskController {
  constructor(
    private readonly shelves: ShelfStore,
    private readonly policy: AccessPolicy,
    private readonly settings: DeskSettings,
  ) {}

  async requireShelf(
    req: { params: { shelfId: string; ownerId: string }; user: { id: string } },
    needsArchive = true,
  ): Promise<void> {
    const { shelfId, ownerId } = req.params;
    if (
      !(await this.shelves.findOne(shelfId, ownerId)) ||
      !(await this.policy.mayOpen(shelfId, req.user.id, { mode: 'read', scope: 'own' }))
    )
      throw new Error('shelf not found');
    if (needsArchive && !this.settings.archiveEnabled && !this.settings.draftsEnabled)
      throw new Error('archive not enabled');
  }
}
