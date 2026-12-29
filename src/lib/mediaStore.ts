/**
 * IndexedDB media store for user-uploaded background audio tracks & custom wallpapers,
 * plus a canvas helper to compress uploaded avatars cleanly.
 */

const DB_NAME = 'jvm_media_db_v1';
const DB_VERSION = 1;
const STORE_AUDIO = 'audio';
const STORE_WALLPAPER = 'wallpaper';

export interface StoredAudioTrack {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  addedAt: number;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_WALLPAPER)) {
        db.createObjectStore(STORE_WALLPAPER);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioTrack(file: File): Promise<StoredAudioTrack> {
  const db = await openMediaDb();
  const track: StoredAudioTrack = {
    id: `trk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: file.name.replace(/\.[^/.]+$/, '') || 'Nhạc nền',
    mimeType: file.type || 'audio/mpeg',
    blob: file,
    addedAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).put(track);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return track;
}

export async function listAudioTracks(): Promise<StoredAudioTrack[]> {
  try {
    const db = await openMediaDb();
    const tracks = await new Promise<StoredAudioTrack[]>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_AUDIO).getAll();
      req.onsuccess = () => resolve((req.result as StoredAudioTrack[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return tracks.sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    return [];
  }
}

export async function deleteAudioTrack(id: string): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function saveWallpaperBlob(blob: Blob): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_WALLPAPER, 'readwrite');
    tx.objectStore(STORE_WALLPAPER).put(blob, 'current');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getWallpaperBlob(): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_WALLPAPER, 'readonly');
      const req = tx.objectStore(STORE_WALLPAPER).get('current');
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function deleteWallpaperBlob(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WALLPAPER, 'readwrite');
      tx.objectStore(STORE_WALLPAPER).delete('current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore cleanup error
  }
}

/**
 * Center-crops and compresses an uploaded image file to a 256×256 JPEG data URL.
 */
export function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể xử lý ảnh trên trình duyệt này.'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}
