import type { GameCatalogItem } from '@deskgame/shared';
import type { IGameModule } from './types.js';

export class GameRegistry {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly modules = new Map<string, IGameModule<any, any, any, any, any>>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register(module: IGameModule<any, any, any, any, any>): void {
    if (this.modules.has(module.metadata.gameId)) {
      throw new Error(`Duplicate game registration: ${module.metadata.gameId}`);
    }
    this.modules.set(module.metadata.gameId, module);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get(gameId: string): IGameModule<any, any, any, any, any> | undefined {
    return this.modules.get(gameId);
  }

  listCatalog(): GameCatalogItem[] {
    return Array.from(this.modules.values()).map((mod) => ({ ...mod.metadata }));
  }
}
