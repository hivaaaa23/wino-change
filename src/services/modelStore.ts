/**
 * IndexedDB + Electron persistent model store for user-uploaded .glb/.gltf 3D models.
 * Allows updating and assigning custom 3D models directly inside the app without editing files.
 */

export interface StoredCustomModel {
  id: string;
  fileName: string;
  sizeBytes: number;
  addedAt: number;
  buffer: ArrayBuffer;
}

const DB_NAME = 'nova_custom_models_db';
const STORE_NAME = 'models';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

class ModelStoreService {
  private urlCache = new Map<string, string>();

  async listModels(): Promise<Array<Omit<StoredCustomModel, 'buffer'>>> {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const items = (req.result || []) as StoredCustomModel[];
          resolve(
            items.map(({ id, fileName, sizeBytes, addedAt }) => ({
              id,
              fileName,
              sizeBytes,
              addedAt,
            }))
          );
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async saveModel(file: File): Promise<Omit<StoredCustomModel, 'buffer'>> {
    const buffer = await file.arrayBuffer();
    const id = 'mdl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const entry: StoredCustomModel = {
      id,
      fileName: file.name,
      sizeBytes: file.size,
      addedAt: Date.now(),
      buffer,
    };

    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(entry);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    // Also persist binary to Electron AppData/custom-models if running natively
    if (window.novaDesktop?.saveCustomModel) {
      try {
        await window.novaDesktop.saveCustomModel(file.name, new Uint8Array(buffer));
      } catch {
        // ignore fallback
      }
    }

    return {
      id,
      fileName: file.name,
      sizeBytes: file.size,
      addedAt: entry.addedAt,
    };
  }

  async getModelBlobUrl(id: string): Promise<string | null> {
    if (this.urlCache.has(id)) {
      return this.urlCache.get(id)!;
    }

    try {
      const db = await openDb();
      const item = await new Promise<StoredCustomModel | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result as StoredCustomModel | undefined);
        req.onerror = () => reject(req.error);
      });

      if (!item || !item.buffer) return null;
      const blob = new Blob([item.buffer], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      this.urlCache.set(id, url);
      return url;
    } catch {
      return null;
    }
  }

  async deleteModel(id: string, fileName?: string): Promise<void> {
    const cachedUrl = this.urlCache.get(id);
    if (cachedUrl) {
      URL.revokeObjectURL(cachedUrl);
      this.urlCache.delete(id);
    }

    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // ignore
    }

    if (fileName && window.novaDesktop?.deleteCustomModel) {
      try {
        await window.novaDesktop.deleteCustomModel(fileName);
      } catch {
        // ignore
      }
    }
  }
}

export const modelStore = new ModelStoreService();
