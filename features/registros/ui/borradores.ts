/**
 * Borradores de registros en el celular (IndexedDB). Si se va la señal, lo llenado no se pierde: se guarda aquí
 * mientras la persona escribe y se borra al firmar. Solo guarda borradores; firmar siempre necesita conexión
 * porque la hora de la firma la pone el servidor.
 */

const BASE = "kitchen";
const ALMACEN = "borradores";
/** Un borrador más viejo que esto ya no sirve (la tarea del día venció). */
const VIGENCIA_MS = 36 * 60 * 60 * 1000;

export type FotoBorrador = {
  clave: string;
  blob: Blob;
  tomadaEn: number;
  /** Si ya subió, el id de la evidencia; si no, se vuelve a subir al volver la señal. */
  evidenciaId?: string;
};

export type Borrador = {
  porEquipo: Record<string, Record<string, unknown>>;
  generales: Record<string, unknown>;
  checklists: Record<string, Record<string, Record<string, "si" | "no">>>;
  accion: string;
  fotosRegistro: FotoBorrador[];
  fotosAccion: FotoBorrador[];
  guardadoEn: number;
};

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => {
      if (!pedido.result.objectStoreNames.contains(ALMACEN)) pedido.result.createObjectStore(ALMACEN);
    };
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => mal(pedido.error);
  });
}

async function operar<T>(modo: IDBTransactionMode, hacer: (almacen: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, mal) => {
      const tx = db.transaction(ALMACEN, modo);
      const pedido = hacer(tx.objectStore(ALMACEN));
      tx.oncomplete = () => ok(pedido.result);
      tx.onerror = () => mal(tx.error);
      tx.onabort = () => mal(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function leerBorrador(clave: string): Promise<Borrador | null> {
  try {
    const b = await operar<Borrador | undefined>("readonly", (a) => a.get(clave));
    if (!b) return null;
    if (Date.now() - b.guardadoEn > VIGENCIA_MS) {
      await borrarBorrador(clave);
      return null;
    }
    return b;
  } catch {
    return null; // Navegación privada o almacenamiento bloqueado: se trabaja sin borrador.
  }
}

export async function guardarBorrador(clave: string, borrador: Borrador): Promise<boolean> {
  try {
    await operar("readwrite", (a) => a.put(borrador, clave));
    return true;
  } catch {
    return false;
  }
}

export async function borrarBorrador(clave: string): Promise<void> {
  try {
    await operar("readwrite", (a) => a.delete(clave));
  } catch {
    // Nada que hacer.
  }
}

/** Claves con borrador guardado (para marcar «Borrador» en la lista de Hoy). */
export async function clavesConBorrador(): Promise<string[]> {
  try {
    const claves = await operar<IDBValidKey[]>("readonly", (a) => a.getAllKeys());
    return claves.map(String);
  } catch {
    return [];
  }
}

export const claveBorrador = (usuarioId: string, tareaId: string) => `${usuarioId}:${tareaId}`;
