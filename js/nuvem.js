// Conta e sincronização com o banco na nuvem (Supabase), sem biblioteca externa: só fetch nas APIs REST.
//
// Como funciona:
// - Cada registro (uma venda, um produto, uma despesa...) vira uma linha na tabela "registros" do banco.
//   Dois aparelhos mexendo em coisas diferentes nunca se atropelam.
// - O app continua salvando primeiro no aparelho (funciona sem internet). Depois de cada mudança, e a cada
//   minuto, ele manda o que mudou e baixa o que mudou nos outros aparelhos.
// - Para saber o que mudou, guarda a "impressão digital" (hash) de cada registro já sincronizado.
// - Conflito (o mesmo registro mudado em dois aparelhos): vale o último que chegou ao banco; uma alteração
//   ainda não enviada neste aparelho não é sobrescrita (ela sobe na próxima sincronização).
// - EQUIPE (03/12/2026): os dados são da EMPRESA, não da pessoa. Quem cria a conta vira dona; ela convida
//   gente (código de 6 letras) como master (faz tudo) ou ajudante (cadastra e acompanha, sem financeiro, sem
//   configurações, sem apagar). A trava é no banco (supabase/equipe.sql); aqui só evitamos mandar o proibido.
import { NUVEM } from './nuvem-config.js';

const COLECOES = ['insumos', 'produtos', 'compras', 'producoes', 'vendas', 'clientes', 'lancamentos', 'ajustes', 'custosFixos'];
const CONFIG_LOCAL = ['iniciado', 'exemplo', 'ultimoBackup']; // não viajam para a nuvem
const K_SESSAO = 'maison-sessao';
const K_META = 'maison-sync';
const K_EMPRESA = 'maison-empresa';
const K_CONVITE = 'maison-convite'; // código guardado antes de criar a conta / ir ao Google
const SO_GESTAO = ['config', 'lancamentos', 'custosFixos']; // o ajudante não grava (e as 2 últimas nem lê)

let cfg = { ...NUVEM };
let sessao = ler(K_SESSAO);
let meta = ler(K_META) || {};
let emp = ler(K_EMPRESA); // { id, nome, papel, checado }
let ganchos = { obter: () => null, aplicar: async () => {}, aviso: () => {}, equipeMudou: async () => {} };
let rodando = null;
let timer = null;
const status = { sincronizando: false, erro: null, pendentes: 0 };

function ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }
function gravarLocal(k, v) { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }

/** Só para testes automáticos: aponta para outro servidor. */
export function configurar(c) { cfg = { ...cfg, ...c }; }
export const configurada = () => !!(cfg.url && cfg.chave);
export const logado = () => !!(sessao && sessao.access_token);
export const email = () => (sessao && sessao.user && sessao.user.email) || '';
export const empresa = () => emp;
export const papel = () => (logado() && emp ? emp.papel : 'dono'); // sem conta, a pessoa é dona do próprio aparelho
export const ehGestao = () => papel() !== 'ajudante';
export const userId = () => (sessao && sessao.user && sessao.user.id) || '';

export function estado() {
  return { configurada: configurada(), logado: logado(), email: email(), empresa: emp, papel: papel(), ultimaSync: meta.ultimaSync || null, ...status, online: navigator.onLine };
}

export function iniciar(g) {
  ganchos = { ...ganchos, ...g };
  if (!configurada()) return;
  window.addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); });
  setInterval(() => { if (document.visibilityState === 'visible') sincronizar(); }, 60000);
  sincronizar();
}

/** Chamado depois de cada gravação local: sincroniza em 1,5 s (junta várias mudanças seguidas). */
export function agendar() {
  if (!configurada() || !logado()) return;
  clearTimeout(timer);
  timer = setTimeout(() => sincronizar(), 1500);
}

// ------------------------------------------------------------------ autenticação

async function auth(caminho, corpo) {
  const r = await fetch(`${cfg.url}/auth/v1/${caminho}`, {
    method: 'POST',
    headers: { apikey: cfg.chave, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(traduzirErro(json));
  return json;
}

function traduzirErro(j) {
  const m = String(j.msg || j.error_description || j.message || j.error || '').toLowerCase();
  if (m.includes('invalid login') || m.includes('invalid_grant') || m.includes('invalid credentials')) return 'E-mail ou senha errados.';
  if (m.includes('already registered') || m.includes('already exists')) return 'Esse e-mail já tem conta. Use “Entrar”.';
  if (m.includes('password') && m.includes('6')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('not confirmed')) return 'Confirme o e-mail primeiro (veja a caixa de entrada).';
  if (m.includes('rate limit')) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  return m ? `Não deu certo: ${m}` : 'Não consegui falar com o servidor. Veja a internet.';
}

function guardarSessao(j) {
  sessao = { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000, user: j.user };
  gravarLocal(K_SESSAO, sessao);
}

export async function criarConta(emailTxt, senha) {
  const j = await auth('signup', { email: emailTxt.trim(), password: senha });
  if (!j.access_token) return { confirmar: true }; // projeto exige confirmar o e-mail
  guardarSessao(j);
  return { confirmar: false };
}

export async function entrar(emailTxt, senha) {
  guardarSessao(await auth('token?grant_type=password', { email: emailTxt.trim(), password: senha }));
}

export async function esqueciSenha(emailTxt) {
  const volta = encodeURIComponent(location.origin + location.pathname); // o link do e-mail volta para este app
  await auth(`recover?redirect_to=${volta}`, { email: emailTxt.trim() });
}

/** O link do e-mail ("esqueci a senha") volta para o app com #access_token=...&type=recovery.
 *  Guarda a sessão, limpa o endereço e devolve o tipo ('recovery', 'signup'...) ou null. */
export async function retornoDoEmail() {
  const h = location.hash.replace(/^#\/?/, '');
  if (!/(^|&)(access_token|error)=/.test(h)) return null;
  const p = new URLSearchParams(h);
  history.replaceState(null, '', location.pathname + location.search + '#/');
  if (p.get('error')) throw new Error(p.get('error_code') === 'otp_expired' ? 'Esse link já venceu. Peça outro em “Esqueci a senha”.' : 'O link do e-mail não funcionou. Peça outro.');
  const tok = p.get('access_token');
  const r = await fetch(`${cfg.url}/auth/v1/user`, { headers: { apikey: cfg.chave, Authorization: `Bearer ${tok}` } });
  if (!r.ok) throw new Error('Esse link já venceu. Peça outro em “Esqueci a senha”.');
  guardarSessao({ access_token: tok, refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user: await r.json() });
  return p.get('type') || 'login';
}

export async function trocarSenha(nova) {
  const tok = await tokenValido();
  if (!tok) throw new Error('Entre de novo na sua conta.');
  const r = await fetch(`${cfg.url}/auth/v1/user`, {
    method: 'PUT',
    headers: { apikey: cfg.chave, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: nova }),
  });
  if (!r.ok) throw new Error(traduzirErro(await r.json().catch(() => ({}))));
}

async function tokenValido() {
  if (!sessao) return null;
  if (Date.now() < sessao.expira - 60000) return sessao.access_token;
  try {
    guardarSessao(await auth('token?grant_type=refresh_token', { refresh_token: sessao.refresh_token }));
    return sessao.access_token;
  } catch (e) {
    if (navigator.onLine) { sessao = null; gravarLocal(K_SESSAO, null); ganchos.aviso('Entre de novo na sua conta (Mais › Conta).'); }
    return null;
  }
}

/** Sai da conta neste aparelho: envia o que falta e esquece sessão e controle de sincronização. */
export async function sair() {
  try { await sincronizar(); } catch (e) { /* segue */ }
  sessao = null;
  meta = {};
  emp = null;
  gravarLocal(K_SESSAO, null);
  gravarLocal(K_META, null);
  gravarLocal(K_EMPRESA, null);
}

/** Antes de entrar numa conta: zera o controle (o estado local será mesclado com a nuvem). */
export function recomecarControle() {
  meta = {};
  gravarLocal(K_META, null);
}

// ------------------------------------------------------------------ Google e convites

/** Botão "Entrar com Google" só aparece se o Google estiver ligado no Supabase. */
export async function googleLigado() {
  if (!configurada()) return false;
  try {
    const r = await fetch(`${cfg.url}/auth/v1/settings`, { headers: { apikey: cfg.chave } });
    const j = await r.json();
    return !!(j.external && j.external.google);
  } catch { return false; }
}

/** Vai para a tela do Google; ele devolve para o app com #access_token=... (tratado em retornoDoEmail). */
export function entrarComGoogle() {
  const volta = encodeURIComponent(location.origin + location.pathname);
  location.href = `${cfg.url}/auth/v1/authorize?provider=google&redirect_to=${volta}`;
}

export const guardarConvite = (cod) => gravarLocal(K_CONVITE, cod ? String(cod).trim().toUpperCase() : null);
export const conviteGuardado = () => ler(K_CONVITE);

async function rpc(nome, args) {
  const token = await tokenValido();
  if (!token) throw new Error('Entre na sua conta primeiro.');
  const r = await fetch(`${cfg.url}/rest/v1/rpc/${nome}`, {
    method: 'POST',
    headers: { apikey: cfg.chave, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args || {}),
  });
  const t = await r.text();
  if (!r.ok) {
    let m = t;
    try { m = JSON.parse(t).message || t; } catch { /* texto */ }
    throw new Error(traduzirRpc(m));
  }
  return t ? JSON.parse(t) : null;
}

function traduzirRpc(m) {
  const s = String(m || '');
  if (/não encontrado/.test(s)) return 'Código de convite não encontrado. Confira as letras.';
  if (/já usado/.test(s)) return 'Esse convite já foi usado. Peça um código novo.';
  if (/vencido/.test(s)) return 'Esse convite venceu (vale 7 dias). Peça um código novo.';
  if (/permiss/.test(s)) return 'Só a dona ou quem é master pode fazer isso.';
  if (/dona/.test(s)) return 'A dona da empresa não pode ser removida nem mudar de papel.';
  return s ? `Não deu certo: ${s.slice(0, 120)}` : 'Não consegui falar com o servidor. Veja a internet.';
}

function usarEmpresa(linha) {
  const nova = { id: linha.empresa_id, nome: linha.nome, papel: linha.papel, checado: Date.now() };
  if (!emp || emp.id !== nova.id) { meta = {}; gravarLocal(K_META, null); } // outra empresa: outro controle
  emp = nova;
  gravarLocal(K_EMPRESA, emp);
  return emp;
}

/** Depois de entrar: aceita o convite guardado (se houver) ou usa/cria a empresa da pessoa. */
export async function prepararEmpresa(nomeNova) {
  const cod = conviteGuardado();
  if (cod) {
    try {
      const l = await rpc('aceitar_convite', { cod });
      guardarConvite(null);
      if (l && l[0]) return { ...usarEmpresa(l[0]), entrouPorConvite: true };
    } catch (e) { guardarConvite(null); throw e; }
  }
  let l = await rpc('minhas_empresas', { criar: false });
  if (emp && l.some((x) => x.empresa_id === emp.id)) return usarEmpresa(l.find((x) => x.empresa_id === emp.id));
  if (!l.length) l = await rpc('minhas_empresas', { criar: true, nome_nova: nomeNova || null });
  return usarEmpresa(l[0]);
}

/** Usa um código de convite já estando dentro da conta. Devolve a empresa nova (o app troca os dados). */
export async function aceitarConvite(cod) {
  const l = await rpc('aceitar_convite', { cod: String(cod).trim().toUpperCase() });
  if (!l || !l[0]) throw new Error('Convite não funcionou.');
  return l[0];
}

export const listarEmpresas = () => rpc('minhas_empresas', { criar: false });
/** Troca a empresa usada neste aparelho (o app precisa zerar os dados locais antes de sincronizar). */
export function trocarEmpresa(linha) { emp = null; return usarEmpresa(linha); }

export async function equipe() {
  const [membros, convites] = await Promise.all([
    rest('GET', `membros?select=user_id,papel,email,criado_em&empresa_id=eq.${emp.id}&order=criado_em.asc`),
    ehGestao() ? rest('GET', `convites?select=codigo,papel,expira_em,usado_por&empresa_id=eq.${emp.id}&usado_por=is.null&expira_em=gt.${new Date().toISOString()}&order=criado_em.desc`) : [],
  ]);
  return { membros, convites };
}
export const criarConvite = (papelNovo) => rpc('criar_convite', { e: emp.id, papel_novo: papelNovo });
export const cancelarConvite = (cod) => rpc('cancelar_convite', { cod });
export const alterarMembro = (u, papelNovo) => rpc('alterar_membro', { e: emp.id, u, papel_novo: papelNovo });
export const removerMembro = (u) => rpc('remover_membro', { e: emp.id, u });
export async function renomearEmpresa(nome) {
  await rest('PATCH', `empresas?id=eq.${emp.id}`, { nome }, { Prefer: 'return=minimal' });
  emp = { ...emp, nome };
  gravarLocal(K_EMPRESA, emp);
}

/** Na próxima sincronização, confere o papel na hora (tela Minha conta e testes). */
export function reconferirPapel() { if (emp) emp.checado = 0; }

/** Confere de tempos em tempos se o papel mudou (a dona promoveu/rebaixou ou tirou a pessoa). */
async function conferirPapel(forcar) {
  if (!emp) { await prepararEmpresa(); return 'nova'; }
  if (!forcar && Date.now() - (emp.checado || 0) < 5 * 60000) return null;
  const l = await rpc('minhas_empresas', { criar: false });
  const eu = l.find((x) => x.empresa_id === emp.id);
  if (!eu) { // tiraram a pessoa da equipe
    const antigo = emp.nome;
    emp = null; meta = {};
    gravarLocal(K_EMPRESA, null); gravarLocal(K_META, null);
    if (l.length) usarEmpresa(l[0]); else await prepararEmpresa();
    return { removida: antigo };
  }
  const mudou = eu.papel !== emp.papel;
  emp = { ...emp, nome: eu.nome, papel: eu.papel, checado: Date.now() };
  gravarLocal(K_EMPRESA, emp);
  if (!mudou) return null;
  // papel mudou: baixa tudo de novo (quem foi promovido passa a ver o financeiro) e, se virou ajudante,
  // esquece o financeiro deste aparelho sem que isso vire "apagar" na nuvem
  delete meta.ultimoPull;
  if (eu.papel === 'ajudante') for (const k of Object.keys(meta.snap || {})) if (/^(lancamentos|custosFixos)\|/.test(k)) delete meta.snap[k];
  gravarLocal(K_META, meta);
  return 'papel';
}

// ------------------------------------------------------------------ registros

function hash(txt) { // FNV-1a 32 bits: só para detectar mudança
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + txt.length.toString(36);
}

function configNuvem(E) {
  const c = { ...E.config };
  for (const k of CONFIG_LOCAL) delete c[k];
  return c;
}

/** Mapa "colecao|id" -> { colecao, id, dados, h } com tudo que existe hoje no aparelho. */
function registrosAtuais(E) {
  const m = new Map();
  for (const col of COLECOES) {
    for (const item of E[col] || []) {
      if (!item || !item.id) continue;
      const json = JSON.stringify(item);
      m.set(`${col}|${item.id}`, { colecao: col, id: String(item.id), dados: item, h: hash(json) });
    }
  }
  const c = configNuvem(E);
  m.set('config|config', { colecao: 'config', id: 'config', dados: c, h: hash(JSON.stringify(c)) });
  return m;
}

function pendentes(E) {
  const snap = meta.snap || {};
  const atuais = registrosAtuais(E);
  const sobe = [];
  for (const [k, r] of atuais) if (snap[k] !== r.h) sobe.push({ ...r, apagado: false });
  for (const k of Object.keys(snap)) {
    if (!atuais.has(k)) { const [colecao, ...id] = k.split('|'); sobe.push({ colecao, id: id.join('|'), dados: null, apagado: true, h: null }); }
  }
  if (!ehGestao()) return sobe.filter((r) => !r.apagado && !SO_GESTAO.includes(r.colecao)); // o banco recusaria
  return sobe;
}

async function rest(metodo, caminho, corpo, extra = {}) {
  const token = await tokenValido();
  if (!token) throw new Error('sem sessão');
  const r = await fetch(`${cfg.url}/rest/v1/${caminho}`, {
    method: metodo,
    headers: { apikey: cfg.chave, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...extra },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error(`Servidor respondeu ${r.status}: ${t.slice(0, 160)}`);
  }
  return metodo === 'GET' ? r.json() : null;
}

/** Aplica no estado local o que veio da nuvem. Devolve true se algo mudou. */
function aplicarNoEstado(E, linhas, pendKeys, primeira) {
  let mudou = false;
  const snap = meta.snap || (meta.snap = {});
  for (const l of linhas) {
    const k = `${l.colecao}|${l.id}`;
    // alteração local ainda não enviada vence; MAS no 1º contato do aparelho a configuração da nuvem vence
    // (senão um aparelho novo sobe a configuração padrão por cima da que a dona arrumou)
    if (pendKeys.has(k) && !(primeira && l.colecao === 'config')) continue;
    if (l.colecao === 'config') {
      if (l.apagado || !l.dados) continue;
      const novo = { ...E.config, ...l.dados };
      const h = hash(JSON.stringify(configNuvem({ config: novo })));
      if (snap[k] !== h) { E.config = novo; mudou = true; }
      snap[k] = h;
      continue;
    }
    if (!COLECOES.includes(l.colecao)) continue;
    const lista = E[l.colecao] || (E[l.colecao] = []);
    const i = lista.findIndex((x) => String(x.id) === String(l.id));
    if (l.apagado) {
      if (i >= 0) { lista.splice(i, 1); mudou = true; }
      delete snap[k];
    } else {
      const h = hash(JSON.stringify(l.dados));
      if (i < 0) { lista.push(l.dados); mudou = true; } else if (hash(JSON.stringify(lista[i])) !== h) { lista[i] = l.dados; mudou = true; }
      snap[k] = h;
    }
  }
  return mudou;
}

export function sincronizar() {
  if (!configurada() || !logado() || !navigator.onLine) return Promise.resolve(false);
  if (rodando) return rodando.then(() => sincronizar());
  rodando = (async () => {
    status.sincronizando = true;
    let mudou = false;
    try {
      const E = ganchos.obter();
      if (!E) return false;
      const conferido = await conferirPapel(false);
      if (conferido && conferido.removida) ganchos.aviso(`Você não faz mais parte da equipe de ${conferido.removida}.`);
      if (conferido) await ganchos.equipeMudou(conferido);
      const E2 = ganchos.obter();
      // 1) primeiro contato deste aparelho com a empresa: BAIXA antes de subir (a nuvem manda na configuração)
      const primeira = !meta.ultimoPull;
      if (primeira && await baixar(E2, true)) mudou = true;
      // 2) sobe o que mudou aqui
      const sobe = pendentes(E2);
      status.pendentes = sobe.length;
      for (let i = 0; i < sobe.length; i += 200) {
        const lote = sobe.slice(i, i + 200);
        await rest('POST', 'registros?on_conflict=empresa_id,colecao,id',
          lote.map((r) => ({ empresa_id: emp.id, colecao: r.colecao, id: r.id, dados: r.dados, apagado: r.apagado, dispositivo: dispositivo() })),
          { Prefer: 'resolution=merge-duplicates,return=minimal' });
        const snap = meta.snap || (meta.snap = {});
        for (const r of lote) { const k = `${r.colecao}|${r.id}`; if (r.apagado) delete snap[k]; else snap[k] = r.h; }
        gravarLocal(K_META, meta);
      }
      // 3) baixa o que mudou nos outros aparelhos
      if (await baixar(E2, false)) mudou = true;
      meta.ultimaSync = new Date().toISOString();
      status.erro = null;
      status.pendentes = 0;
      gravarLocal(K_META, meta);
      if (mudou) await ganchos.aplicar();
      return mudou;
    } catch (e) {
      status.erro = e.message;
      console.warn('sync', e);
      return false;
    } finally {
      status.sincronizando = false;
      rodando = null;
    }
  })();
  return rodando;
}

async function baixar(E, primeira) {
  const pendKeys = new Set(pendentes(E).map((r) => `${r.colecao}|${r.id}`));
  const desde = meta.ultimoPull || '1970-01-01T00:00:00Z';
  let maior = desde;
  let mudou = false;
  for (let pagina = 0; pagina < 100; pagina++) {
    const linhas = await rest('GET', `registros?select=colecao,id,dados,apagado,atualizado_em&empresa_id=eq.${emp.id}&atualizado_em=gte.${encodeURIComponent(desde)}&order=atualizado_em.asc,colecao.asc,id.asc&limit=1000&offset=${pagina * 1000}`);
    if (aplicarNoEstado(E, linhas, pendKeys, primeira)) mudou = true;
    for (const l of linhas) if (l.atualizado_em > maior) maior = l.atualizado_em;
    if (linhas.length < 1000) break;
  }
  meta.ultimoPull = maior;
  gravarLocal(K_META, meta);
  return mudou;
}

function dispositivo() {
  if (!meta.dispositivo) {
    const ua = navigator.userAgent;
    const tipo = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Computador';
    meta.dispositivo = `${tipo}-${Math.random().toString(36).slice(2, 6)}`;
    gravarLocal(K_META, meta);
  }
  return meta.dispositivo;
}

/** Quantos registros ainda não subiram (para mostrar na tela). */
export function contarPendentes() {
  const E = ganchos.obter();
  return E && logado() ? pendentes(E).length : 0;
}
