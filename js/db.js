// Guarda os dados no próprio celular (IndexedDB). Sem internet, sem servidor, sem mensalidade.
// Atenção: se ela apagar o app da tela inicial, os dados vão junto -> por isso o app cobra backup.

const NOME = 'maison-roseli';
const LOJA = 'dados';
const CHAVE = 'estado';

function abrir() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(NOME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function transacao(modo, fn) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const tx = db.transaction(LOJA, modo);
    const req = fn(tx.objectStore(LOJA));
    tx.oncomplete = () => { ok(req && req.result); db.close(); };
    tx.onerror = () => { erro(tx.error); db.close(); };
  });
}

export async function carregar() {
  try {
    return await transacao('readonly', (s) => s.get(CHAVE));
  } catch (e) {
    console.error('Falha ao ler dados', e);
    return null;
  }
}

export async function salvar(estado) {
  await transacao('readwrite', (s) => s.put(estado, CHAVE));
}

/** Pede ao navegador para não apagar os dados quando faltar espaço. */
export async function pedirPersistencia() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) { /* sem suporte */ }
  return false;
}
