// Maison Roseli: app de gestão (vendas, custos, estoque, caixa e lucro).
// Telas em HTML gerado por funções; navegação por #/rota; dados no celular (db.js).
import * as C from './calc.js';
import * as DB from './db.js';
import { excelDoEstado } from './exportar.js';
import { estadoExemplo } from './exemplo.js';
import * as Nuvem from './nuvem.js';

let E = C.estadoVazio();
const ui = { periodo: 'mes', segProdutos: 'produtos', filtroVendas: 'todas', r: null, rChave: null, vivo: null, buscaVenda: '', buscaCli: '' };

// ======================================================================= utilidades
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const brl = C.brl;
const num = C.lerNumero;
const inMoeda = (v) => (v === null || v === undefined || v === '' || +v === 0 ? '' : (+v).toFixed(2).replace('.', ','));
const inNum = (v) => (v === null || v === undefined || v === '' || +v === 0 ? '' : String(Math.round(+v * 10000) / 10000).replace('.', ','));
const porId = (lista, id) => lista.find((x) => x.id === id);
const sinal = (v) => (v < -0.004 ? 'negativo' : v > 0.004 ? 'positivo' : '');
const ehMovel = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

function vai(rota) { location.hash = rota; }

// Papéis da equipe (dona, master, ajudante). A trava de verdade é no banco; aqui só esconde o que não pode.
const gestao = () => Nuvem.ehGestao();
const NOME_PAPEL = { dono: 'Dona', master: 'Master (faz tudo)', ajudante: 'Ajudante' };
const TELAS_GESTAO = ['caixa', 'lancamento', 'fixos', 'config', 'dados'];
const ACOES_GESTAO = ['salvar-lanc', 'salvar-fixo', 'lancar-fixos', 'salvar-config', 'logo-padrao', 'carregar-exemplo', 'convidar', 'mudar-papel', 'remover-membro', 'cancelar-convite'];

function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.innerHTML = msg;
  t.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('on'), ms);
}

function confirmar(titulo, texto, rotuloOk = 'Confirmar', perigo = true) {
  return new Promise((ok) => {
    const m = $('#modal');
    m.innerHTML = `<div class="modal-caixa"><h3>${titulo}</h3><p>${texto}</p>
      <div class="botoes"><button class="btn ${perigo ? 'btn-perigo' : 'btn-primario'} btn-bloco" data-m="1">${rotuloOk}</button>
      <button class="btn btn-claro btn-bloco" data-m="0">Cancelar</button></div></div>`;
    m.classList.add('on');
    m.onclick = (ev) => {
      const b = ev.target.closest('[data-m]');
      if (!b && ev.target !== m) return;
      m.classList.remove('on');
      m.onclick = null;
      ok(b ? b.dataset.m === '1' : false);
    };
  });
}

async function gravar(msg) {
  try {
    await DB.salvar(E);
    Nuvem.agendar();
    if (msg) toast(msg);
  } catch (e) {
    console.error(e);
    toast('Não consegui salvar no aparelho. Faça um backup agora.', 5000);
  }
}

const ICONES = {
  inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  vendas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 016 0"/></svg>',
  mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  produtos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3h4v3h-4z"/><path d="M9 6h6l1 3v10a2 2 0 01-2 2h-4a2 2 0 01-2-2V9z"/><path d="M8 13h8"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  compra: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 4h2l2.4 11h10.2L20 8H6.2"/></svg>',
  producao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 001.3 2h11.4a1.5 1.5 0 001.3-2l-5-10V3"/><path d="M7.5 15h9"/></svg>',
  despesa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',
  salario: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>',
  cliente: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14a6 6 0 013.5 6"/></svg>',
  calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg>',
  caixa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M17 7.5C17 5.6 14.8 5 12 5s-5 .9-5 3 2 2.6 5 3.2 5 1.3 5 3.3-2.2 3.5-5 3.5-5-.8-5-2.7"/></svg>',
};

function logoHTML(tam = 38) {
  if (E.config.logo) return `<img src="${E.config.logo}" alt="" width="${tam}" height="${tam}">`;
  return `<img src="icons/icon-192.png" alt="" width="${tam}" height="${tam}">`;
}

/** Lista configurável + o valor atual (caso tenha sido tirado da lista depois). */
function listaCom(lista, atual) { return [...new Set([...(lista || []), atual].filter(Boolean))]; }
const linhasTexto = (txt) => [...new Set(String(txt || '').split('\n').map((x) => x.trim()).filter(Boolean))];

/** Select de lista configurável com a opção "+ Criar tipo novo…" (vira um campo de texto). */
function campoLista(rotulo, campo, lista, r, exemplo = '') {
  const atual = r[campo];
  const novo = atual === '__novo';
  const itens = listaCom(lista, novo ? null : atual);
  return `<label class="campo"><span>${rotulo}</span><select data-r="${campo}" data-rerender="1">${itens.map((c) => `<option value="${esc(c)}" ${c === atual ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__novo" ${novo ? 'selected' : ''}>+ Criar tipo novo…</option></select></label>
    ${novo ? `<label class="campo"><span>Nome do tipo novo</span><input data-r="${campo}Novo" value="${esc(r[campo + 'Novo'] || '')}" placeholder="${esc(exemplo)}"></label>` : ''}`;
}

/** Se escolheu "+ Criar tipo novo", inclui na lista das configurações. Devolve false se faltou o nome. */
function resolverLista(r, campo, chaveConfig) {
  if (r[campo] !== '__novo') return true;
  const nome = (r[campo + 'Novo'] || '').trim();
  if (!nome) { toast('Escreva o nome do tipo novo.'); return false; }
  if (!E.config[chaveConfig].includes(nome)) E.config[chaveConfig].push(nome);
  r[campo] = nome;
  return true;
}

function selo(texto, cor = '') { return `<span class="selo ${cor}">${esc(texto)}</span>`; }

function seloMargem(m) {
  if (m >= 0.5) return selo(`margem ${C.pct(m)}`, 'verde');
  if (m >= 0.3) return selo(`margem ${C.pct(m)}`, 'ambar');
  return selo(`margem ${C.pct(m)}`, 'vermelho');
}

function vazio(titulo, texto, botao = '') {
  return `<div class="vazio"><span class="serifa">${titulo}</span>${texto}${botao ? `<div style="margin-top:14px">${botao}</div>` : ''}</div>`;
}

/** Converte quantidade digitada na unidade escolhida (L, kg...) para a unidade-base (ml, g, un). */
function paraBase(qtd, un) { return un === 'L' || un === 'kg' ? num(qtd) * 1000 : num(qtd); }
function unidadesDe(unidade) {
  const u = C.UNIDADES[unidade] || C.UNIDADES.un;
  return u.grande ? [u.grande, u.nome] : [u.nome];
}
function opcoesUnidade(unidade, sel) {
  const ops = unidadesDe(unidade);
  return ops.map((o) => `<option ${o === sel ? 'selected' : ''}>${o}</option>`).join('');
}

function custoPorFmt(ins, custo) {
  if (ins.unidade === 'un') return `${brl(custo)} por unidade`;
  const u = C.UNIDADES[ins.unidade];
  return `${brl(custo * u.fator)} por ${u.grande} (${brl(custo)} por ${u.nome})`;
}

function rascunho(chave, criar) {
  if (ui.rChave !== chave || !ui.r) { ui.r = criar(); ui.rChave = chave; }
  return ui.r;
}
function limparRascunho() { ui.r = null; ui.rChave = null; }

async function compartilharArquivo(bytes, nome, tipo) {
  const blob = new Blob([bytes], { type: tipo });
  if (ehMovel && navigator.canShare) {
    const arq = new File([blob], nome, { type: tipo });
    if (navigator.canShare({ files: [arq] })) {
      try { await navigator.share({ files: [arq], title: nome }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  return true;
}

const carimbo = () => C.hoje().split('-').reverse().join('-');

// ======================================================================= telas

const TELAS = {};

// ---------------------------------------------------------------- boas-vindas
TELAS.boasvindas = () => ({
  semTopo: true,
  html: `<div class="boas-vindas">
    ${E.config.logo ? `<img class="logo-g" src="${E.config.logo}" alt="">` : '<img class="logo-g" src="icons/icon-512.png" alt="">'}
    <h2>Bem-vinda, ${esc(E.config.dona)}!</h2>
    <p>Aqui você anota vendas, compras de material e produção. O app faz as contas: quanto custa cada produto, quanto você lucrou e quanto pode tirar de salário.</p>
    <div class="botoes">
      <button class="btn btn-primario btn-bloco" data-acao="comecar-exemplo">Ver como funciona (com exemplo)</button>
      <button class="btn btn-claro btn-bloco" data-acao="comecar-zero">Começar do zero</button>
      ${Nuvem.configurada() ? '<a class="btn btn-escuro btn-bloco" href="#/conta">Já tenho conta: entrar</a>' : ''}
    </div>
    <p class="pequeno" style="margin-top:22px">${Nuvem.configurada() ? 'Com a conta, seus dados ficam guardados na nuvem e aparecem em qualquer aparelho.' : 'Os dados ficam guardados neste aparelho.'}</p>
  </div>`,
});

// ---------------------------------------------------------------- início (painel)
TELAS.inicio = () => {
  const p = C.periodo(ui.periodo);
  const r = C.resumo(E, p.ini, p.fim);
  const caixa = C.saldoCaixa(E);
  const aReceber = C.totalAReceber(E);
  const valorEstoque = E.insumos.reduce((s, i) => s + Math.max(0, C.estoqueInsumo(E, i.id)) * C.custoMedioInsumo(E, i.id), 0)
    + E.produtos.reduce((s, pr) => s + Math.max(0, C.estoqueProduto(E, pr.id)) * C.custoProduto(E, pr), 0);
  const h = new Date().getHours();
  const ola = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const hojeTxt0 = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const hojeTxt = hojeTxt0.charAt(0).toUpperCase() + hojeTxt0.slice(1);

  const chips = [['mes', 'Este mês'], ['mesPassado', 'Mês passado'], ['ano', 'Este ano'], ['tudo', 'Tudo']]
    .map(([k, t]) => `<button class="chip ${ui.periodo === k ? 'on' : ''}" data-acao="periodo" data-v="${k}">${t}</button>`).join('');

  // alertas
  const alertas = [];
  if (E.config.exemplo) alertas.push(Nuvem.configurada() && !Nuvem.logado()
    ? `<div class="alerta ouro"><div>Você está vendo <b>dados de exemplo</b>. Para começar de verdade, crie sua conta: o exemplo some sozinho.<a class="btn btn-primario btn-bloco" style="margin-top:10px" href="#/conta" data-acao="ir-criar-conta">Criar minha conta</a></div></div>`
    : `<div class="alerta ouro"><div>Você está vendo <b>dados de exemplo</b>. Quando quiser usar de verdade: <a href="#/dados">Mais › Dados › Apagar tudo</a>.</div></div>`);
  if (gestao() && caixa < -0.01) alertas.push(`<div class="alerta vermelho"><div><b>Caixa no vermelho: ${brl(caixa)}.</b> Saiu mais dinheiro do que entrou. Segure compras e retiradas até as vendas cobrirem.</div></div>`);
  const baixo = C.estoqueBaixo(E);
  if (baixo.length) {
    const nomes = baixo.slice(0, 4).map((b) => esc(b.item.nome)).join(', ');
    alertas.push(`<a class="alerta ambar" href="#/produtos" style="text-decoration:none"><div><b>Estoque baixo (${baixo.length}):</b> ${nomes}${baixo.length > 4 ? '…' : ''}</div></a>`);
  }
  const fiados = E.vendas.filter((v) => !v.recebido);
  if (fiados.length) alertas.push(`<a class="alerta ambar" href="#/vendas/receber" style="text-decoration:none"><div><b>${fiados.length} venda(s) a receber:</b> ${brl(aReceber)}</div></a>`);
  const niver = C.aniversariantes(E, new Date().getMonth() + 1);
  if (niver.length) alertas.push(`<div class="alerta verde"><div><b>Aniversariantes do mês:</b> ${niver.map((c) => `<a href="#/cliente/${c.id}">${esc(c.nome)}</a> (${c.aniversario.slice(8, 10)})`).join(', ')}. Que tal mandar um mimo ou cupom?</div></div>`);
  const temDados = E.vendas.length + E.compras.length > 0;
  const dias = E.config.ultimoBackup ? Math.floor((Date.now() - new Date(E.config.ultimoBackup).getTime()) / 86400000) : null;
  const nv = Nuvem.estado();
  if (nv.configurada && !nv.logado) alertas.push(`<a class="alerta ouro" href="#/conta" style="text-decoration:none"><div><b>Crie sua conta (grátis).</b> Seus dados ficam guardados na nuvem: use no celular, tablet ou computador, e se perder o celular não perde nada.</div></a>`);
  if (nv.logado && nv.erro && nv.online) alertas.push(`<a class="alerta vermelho" href="#/conta" style="text-decoration:none"><div><b>Não consegui sincronizar.</b> Toque para ver.</div></a>`);
  if (temDados && !E.config.exemplo && !nv.logado && (dias === null || dias >= 7)) alertas.push(`<a class="alerta vermelho" href="#/dados" style="text-decoration:none"><div><b>Faça um backup.</b> ${dias === null ? 'Você ainda não fez nenhum.' : `O último foi há ${dias} dias.`} Se o celular quebrar, os dados vão junto.</div></a>`);

  const divisaoHTML = r.lucro > 0
    ? `<div class="barra-div"><span style="width:${E.config.proLaborePct}%;background:var(--ouro)"></span><span style="flex:1;background:var(--verde)"></span></div>
       <div class="divisao">
         <div><div class="rotulo">Seu salário</div><div class="valor-medio">${brl(r.salarioSugerido)}</div><div class="pequeno mudo">${E.config.proLaborePct}% do lucro</div></div>
         <div><div class="rotulo">Fica na empresa</div><div class="valor-medio positivo">${brl(r.ficaNaEmpresa)}</div><div class="pequeno mudo">para comprar material</div></div>
       </div>
       <p class="pequeno mudo" style="margin:10px 0 0">Você já tirou ${brl(r.retiradas)} ${p.rotulo}. ${r.retiradas > r.salarioSugerido + 0.01 ? '<b class="negativo">Passou do sugerido.</b>' : `Ainda pode tirar ${brl(r.salarioSugerido - r.retiradas)}.`}</p>`
    : `<p class="mudo" style="margin:0">Ainda não teve lucro ${p.rotulo}. Por enquanto, o ideal é não tirar dinheiro da empresa.</p>`;

  return {
    html: `
    <div class="saudacao"><h2>${ola}, ${esc(E.config.dona)}</h2><div class="mudo pequeno">${hojeTxt}</div></div>
    ${alertas.join('')}
    <div class="chips">${chips}</div>

    ${gestao() ? '' : `<div class="card destaque">
      <div class="rotulo">Vendas ${p.rotulo}</div>
      <div class="valor-grande">${brl(r.receita)}</div>
      <div class="mudo">${r.nVendas} venda${r.nVendas === 1 ? '' : 's'} · ticket médio ${brl(r.ticket)}</div>
      <p class="pequeno mudo" style="margin:10px 0 0">Você entrou como <b>ajudante</b> da ${esc(E.config.empresa)}: lucro, caixa e despesas ficam com a dona.</p>
    </div>`}
    <div class="card destaque so-gestao">
      <div class="rotulo">Lucro ${p.rotulo}</div>
      <div class="valor-grande ${sinal(r.lucro)}">${brl(r.lucro)}</div>
      <div class="mudo">Vendeu ${brl(r.receita)} em ${r.nVendas} venda${r.nVendas === 1 ? '' : 's'}${r.receita > 0 ? ` · margem ${C.pct(r.margem)}` : ''}</div>
      <details><summary>ver a conta</summary>
        <table class="conta">
          <tr><td>Vendas</td><td>${brl(r.vendasBrutas)}</td></tr>
          ${r.descontos ? `<tr><td>(−) Descontos dados</td><td>−${brl(r.descontos)}</td></tr>` : ''}
          ${r.frete ? `<tr><td>(+) Frete cobrado</td><td>${brl(r.frete)}</td></tr>` : ''}
          <tr><td>(−) Custo dos produtos vendidos<br><small class="mudo">essência, frasco, embalagem…</small></td><td>−${brl(r.cmv)}</td></tr>
          <tr><td>(−) Taxas da maquininha</td><td>−${brl(r.taxas)}</td></tr>
          ${r.impostos ? `<tr><td>(−) Impostos (${E.config.impostoPct}%)</td><td>−${brl(r.impostos)}</td></tr>` : ''}
          <tr><td>(−) Despesas variáveis<br><small class="mudo">correio, Uber, anúncio…</small></td><td>−${brl(r.despesasVariaveis)}</td></tr>
          <tr><td>(−) Custos fixos<br><small class="mudo">MEI, internet, assinaturas…</small></td><td>−${brl(r.despesasFixas)}</td></tr>
          ${r.outrasEntradas ? `<tr><td>(+) Outras entradas</td><td>${brl(r.outrasEntradas)}</td></tr>` : ''}
          <tr class="total"><td>= Lucro</td><td class="${sinal(r.lucro)}">${brl(r.lucro)}</td></tr>
        </table>
        <p class="pequeno mudo">Compra de material não entra aqui como gasto: ela vira custo quando o produto é vendido. Ela aparece no <a href="#/caixa">Caixa</a>.</p>
      </details>
    </div>

    <div class="card so-gestao">
      <div class="card-titulo"><h3>Divisão do lucro</h3><a class="pequeno" href="#/config">ajustar %</a></div>
      ${divisaoHTML}
    </div>

    ${gestao() ? cardMeta() : ''}

    <div class="grade2" style="margin-bottom:14px">
      <a class="card mini so-gestao" href="#/caixa" style="text-decoration:none;color:inherit">
        <div class="rotulo">Dinheiro da empresa</div>
        <div class="valor-medio ${sinal(caixa)}">${brl(caixa)}</div>
        <div class="pequeno mudo">${caixa < 0 ? 'no vermelho' : 'em caixa hoje'}</div>
      </a>
      <a class="card mini" href="#/vendas/receber" style="text-decoration:none;color:inherit">
        <div class="rotulo">A receber</div>
        <div class="valor-medio">${brl(aReceber)}</div>
        <div class="pequeno mudo">vendas fiado</div>
      </a>
      <div class="card mini">
        <div class="rotulo">Ticket médio</div>
        <div class="valor-medio">${brl(r.ticket)}</div>
        <div class="pequeno mudo">por venda</div>
      </div>
      <a class="card mini" href="#/produtos" style="text-decoration:none;color:inherit">
        <div class="rotulo">Parado em estoque</div>
        <div class="valor-medio">${brl(valorEstoque)}</div>
        <div class="pequeno mudo">pelo custo</div>
      </a>
    </div>

    <div class="atalhos">
      <a class="atalho" href="#/vender"><span class="ic">${ICONES.vendas}</span>Nova venda</a>
      <a class="atalho" href="#/compra"><span class="ic">${ICONES.compra}</span>Comprei material</a>
      <a class="atalho" href="#/producao"><span class="ic">${ICONES.producao}</span>Produzi</a>
      <a class="atalho so-gestao" href="#/lancamento/despesa"><span class="ic">${ICONES.despesa}</span>Paguei despesa</a>
      <a class="atalho so-gestao" href="#/lancamento/retirada"><span class="ic">${ICONES.salario}</span>Tirei salário</a>
      <a class="atalho" href="#/calculadora"><span class="ic">${ICONES.calc}</span>Calculadora</a>
    </div>

    <div class="card so-gestao">
      <h3>Últimos 6 meses</h3>
      ${graficoMeses(C.serieMensal(E, 6))}
    </div>

    <div class="card">
      <div class="card-titulo"><h3>O que mais dá lucro</h3><span class="pequeno mudo">${p.rotulo}</span></div>
      ${barrasProdutos(r.porProduto)}
    </div>

    ${r.porLinha.length > 1 ? `<div class="card"><h3>Lucro por linha</h3>${barras(r.porLinha.map((l) => ({ nome: l.nome, valor: l.lucro, sub: `${l.qtd} un · vendeu ${brl(l.receita)}${l.lucroHora !== null ? ` · <b>${brl(l.lucroHora)} por hora</b>` : ''}` })))}
      ${r.porLinha.some((l) => l.lucroHora !== null) ? '<p class="pequeno mudo" style="margin:8px 0 0">“Por hora” = lucro ÷ horas de trabalho para fazer o que foi vendido. Mostra onde seu tempo rende mais.</p>' : ''}</div>` : ''}
    ${r.porDespesa.length ? `<div class="card"><h3>Para onde foram as despesas</h3>${barras(r.porDespesa.map((d) => ({ nome: d.nome, valor: d.valor })))}</div>` : ''}
    ${r.porPagamento.length ? `<div class="card"><h3>Como pagaram</h3>${barras(r.porPagamento.map((d) => ({ nome: d.nome, valor: d.valor })))}</div>` : ''}
    `,
  };
};

function cardMeta() {
  const pe = C.pontoEquilibrio(E);
  if (!pe.fixos) {
    return `<a class="card" href="#/fixos" style="display:block;text-decoration:none;color:inherit"><div class="card-titulo"><h3>Meta do mês</h3><span class="pequeno">cadastrar ›</span></div>
      <p class="mudo" style="margin:0">Cadastre seus <b>custos fixos</b> (MEI, internet, assinaturas…) e o app mostra quanto você precisa vender por mês para pagar as contas.</p></a>`;
  }
  if (!pe.valor) return '';
  const pend = C.fixosPendentes(E);
  const bateu = pe.vendidoMes >= pe.valor;
  return `<a class="card" href="#/fixos" style="display:block;text-decoration:none;color:inherit">
    <div class="card-titulo"><h3>Meta do mês</h3><span class="pequeno mudo">ponto de equilíbrio</span></div>
    <p style="margin:0 0 8px">Para pagar <b>${brl(pe.fixos)}</b> de custos fixos, você precisa vender <b>${brl(pe.valor)}</b> por mês${pe.vendasEstimadas ? ` (umas ${pe.vendasEstimadas} vendas)` : ''}.</p>
    <div class="barras"><div class="trilho" style="height:12px"><div class="enchimento" style="width:${Math.max(2, pe.pct * 100)}%;background:${bateu ? 'var(--verde)' : 'var(--ouro)'}"></div></div></div>
    <p class="pequeno ${bateu ? 'positivo' : 'mudo'}" style="margin:6px 0 0">${bateu ? `<b>Meta batida!</b> Daqui pra frente, o que sobra de cada venda é lucro.` : `Vendeu ${brl(pe.vendidoMes)} (${C.pct(pe.pct)}). Faltam <b>${brl(pe.falta)}</b>.`}</p>
    ${pend.length ? `<p class="pequeno" style="margin:6px 0 0;color:var(--ambar)">${pend.length} custo(s) fixo(s) deste mês ainda não lançado(s) ›</p>` : ''}
  </a>`;
}

function barras(itens) {
  if (!itens.length) return '<p class="mudo">Nada no período.</p>';
  const max = Math.max(...itens.map((i) => Math.abs(i.valor)), 0.01);
  return `<div class="barras">${itens.map((i) => `
    <div class="linha-b"><div class="topo-b"><span>${esc(i.nome)}${i.sub ? `<br><small class="mudo">${i.sub}</small>` : ''}</span><b class="${i.valor < 0 ? 'negativo' : ''}">${brl(i.valor)}</b></div>
    <div class="trilho"><div class="enchimento ${i.valor < 0 ? 'neg' : ''}" style="width:${Math.max(2, Math.abs(i.valor) / max * 100)}%"></div></div></div>`).join('')}</div>`;
}

function barrasProdutos(lista) {
  if (!lista.length) return '<p class="mudo">Nenhuma venda no período.</p>';
  return barras(lista.slice(0, 8).map((p) => ({ nome: p.nome, valor: p.lucro, sub: `${p.qtd} un · margem ${C.pct(p.receita > 0 ? p.lucro / p.receita : 0)}` })));
}

function abrev(v) {
  const a = Math.abs(v);
  if (a >= 1000) return `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return Math.round(v).toLocaleString('pt-BR');
}

function graficoMeses(serie) {
  const W = 340, H = 170, base = 140, topo = 18, larg = W / serie.length;
  const max = Math.max(...serie.map((s) => Math.max(s.receita, s.lucro)), 1);
  const min = Math.min(0, ...serie.map((s) => s.lucro));
  const escala = (base - topo) / (max - min);
  const zero = base + min * escala;
  let barrasSvg = '';
  serie.forEach((s, i) => {
    const x = i * larg + larg * 0.14;
    const bw = larg * 0.33;
    const hR = s.receita * escala;
    const hL = Math.abs(s.lucro) * escala;
    const yL = s.lucro >= 0 ? zero - hL : zero;
    barrasSvg += `<rect x="${x}" y="${zero - hR}" width="${bw}" height="${Math.max(hR, 0)}" rx="3" fill="#c9a96e"><title>Vendas: ${brl(s.receita)}</title></rect>`;
    barrasSvg += `<rect x="${x + bw + 3}" y="${yL}" width="${bw}" height="${Math.max(hL, 0)}" rx="3" fill="${s.lucro >= 0 ? '#2f7d57' : '#b4433b'}"><title>Lucro: ${brl(s.lucro)}</title></rect>`;
    if (s.receita > 0) barrasSvg += `<text x="${x + bw / 2}" y="${zero - hR - 4}" font-size="9" text-anchor="middle" fill="#7d6e63">${abrev(s.receita)}</text>`;
    barrasSvg += `<text x="${x + bw + 1.5}" y="${base + 20}" font-size="11" text-anchor="middle" fill="#2e2520">${s.rotulo}</text>`;
  });
  return `<div class="grafico"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Vendas e lucro por mês">
    <line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="#e8dccb"/>${barrasSvg}</svg>
    <div class="legenda"><span><i style="background:#c9a96e"></i>Vendas</span><span><i style="background:#2f7d57"></i>Lucro</span></div></div>`;
}

// ---------------------------------------------------------------- vendas (histórico)
TELAS.vendas = (filtro) => {
  ui.filtroVendas = filtro === 'receber' ? 'receber' : 'todas';
  let lista = [...E.vendas].sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  if (ui.filtroVendas === 'receber') lista = lista.filter((v) => !v.recebido);
  const grupos = new Map();
  for (const v of lista) {
    const k = v.data.slice(0, 7);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(v);
  }
  const nomeMes = (k) => { const [a, m] = k.split('-'); return new Date(+a, +m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
  let corpo = '';
  for (const [k, vs] of grupos) {
    const tot = vs.reduce((s, v) => s + C.totalVenda(v), 0);
    corpo += `<div class="grupo-tit">${nomeMes(k)} · ${brl(tot)}</div><div class="card" style="padding:4px 14px">${vs.map(itemVenda).join('')}</div>`;
  }
  return {
    titulo: 'Vendas',
    html: `
      <a class="btn btn-primario btn-bloco" href="#/vender" style="margin-bottom:14px">+ Nova venda</a>
      <div class="segmento"><a href="#/vendas" class="${ui.filtroVendas === 'todas' ? 'on' : ''}">Todas</a><a href="#/vendas/receber" class="${ui.filtroVendas === 'receber' ? 'on' : ''}">A receber (${E.vendas.filter((v) => !v.recebido).length})</a></div>
      ${corpo || vazio(ui.filtroVendas === 'receber' ? 'Ninguém te devendo' : 'Nenhuma venda ainda', ui.filtroVendas === 'receber' ? 'Todas as vendas foram recebidas.' : 'Toque em “Nova venda” ou no botão + lá embaixo.')}
    `,
  };
};

function itemVenda(v) {
  const cli = porId(E.clientes, v.clienteId);
  const itens = (v.itens || []).map((it) => `${it.qtd}× ${porId(E.produtos, it.produtoId)?.nome || it.nome}`).join(', ');
  return `<a class="item" href="#/venda/${v.id}">
    <div class="avatar">${esc((cli?.nome || '?').slice(0, 1).toUpperCase())}</div>
    <div class="meio"><div class="tit">${esc(cli?.nome || 'Sem cliente')}</div><div class="sub">${C.dataFmt(v.data).slice(0, 5)} · ${esc(itens)}</div></div>
    <div class="dir"><b>${brl(C.totalVenda(v))}</b><br>${v.recebido ? `<small class="mudo">${esc(C.PAGAMENTOS[v.pagamento] || '')}</small>` : selo('a receber', 'ambar')}</div></a>`;
}

// ---------------------------------------------------------------- nova venda / editar venda
TELAS.vender = (id) => {
  const original = id ? porId(E.vendas, id) : null;
  const r = rascunho(`venda:${id || 'nova'}`, () => {
    if (original) {
      const qtd = {}; const preco = {};
      for (const it of original.itens) { qtd[it.produtoId] = (qtd[it.produtoId] || 0) + it.qtd; preco[it.produtoId] = inMoeda(it.preco); }
      return { id: original.id, data: original.data, cliente: porId(E.clientes, original.clienteId)?.nome || '', qtd, preco, desconto: inMoeda(original.desconto), frete: inMoeda(original.frete), pagamento: original.pagamento, obs: original.obs || '', recebido: original.recebido };
    }
    const cli = ui.clientePreSel ? porId(E.clientes, ui.clientePreSel)?.nome || '' : '';
    ui.clientePreSel = null;
    return { data: C.hoje(), cliente: cli, qtd: {}, preco: {}, desconto: '', frete: '', pagamento: 'pix', obs: '' };
  });
  const ativos = E.produtos.filter((p) => p.ativo !== false || r.qtd[p.id]);
  if (!ativos.length) {
    return { titulo: 'Nova venda', voltar: '#/vendas', html: vazio('Cadastre seus produtos primeiro', 'Para vender, o app precisa saber o que você vende e por quanto.', '<a class="btn btn-primario" href="#/produto/novo">Cadastrar produto</a>') };
  }
  const busca = ui.buscaVenda.trim().toLowerCase();
  const filtrados = ativos.filter((p) => !busca || `${p.nome} ${p.inspiracao || ''} ${p.linha || ''}`.toLowerCase().includes(busca));
  const porLinha = new Map();
  for (const p of filtrados) { const l = p.linha || 'Outros'; if (!porLinha.has(l)) porLinha.set(l, []); porLinha.get(l).push(p); }
  let listaProd = '';
  for (const [linha, ps] of porLinha) {
    listaProd += `<div class="grupo-tit">${esc(linha)}</div>` + ps.map((p) => {
      const q = r.qtd[p.id] || 0;
      const est = C.estoqueProduto(E, p.id);
      return `<div class="prod-venda ${q ? 'sel' : ''}">
        <div class="meio"><div class="tit">${esc(p.nome)}</div><div class="sub mudo pequeno">${brl(p.preco)}${p.tamanho ? ' · ' + esc(p.tamanho) : ''} · ${est > 0 ? `${C.numero(est, 0)} em estoque` : '<span class="negativo">sem estoque</span>'}</div></div>
        <div class="passo">${q ? `<button type="button" data-acao="venda-qtd" data-id="${p.id}" data-d="-1" aria-label="menos">−</button><span class="n">${q}</span>` : ''}<button type="button" class="mais" data-acao="venda-qtd" data-id="${p.id}" data-d="1" aria-label="mais">+</button></div>
      </div>`;
    }).join('');
  }
  const sel = Object.entries(r.qtd).filter(([, q]) => q > 0);
  const carrinho = sel.map(([pid, q]) => {
    const p = porId(E.produtos, pid);
    const preco = r.preco[pid] ?? inMoeda(p?.preco);
    return `<div class="lado" style="align-items:center;margin-bottom:8px">
      <div style="flex:2"><b>${q}×</b> ${esc(p?.nome || '?')}</div>
      <label class="prefixo" data-p="R$" style="flex:1"><input inputmode="decimal" data-r="preco.${pid}" value="${esc(preco)}" aria-label="preço unitário"></label></div>`;
  }).join('');
  const nomesCli = E.clientes.map((c) => `<option value="${esc(c.nome)}">`).join('');
  const rotPag = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito', parcelado: 'Parcelado', fiado: 'Fiado (a receber)' };
  const pags = Object.keys(C.PAGAMENTOS).map((k) => {
    const tx = C.taxaPagamento(E, k);
    return `<label><input type="radio" name="pag" value="${k}" data-r="pagamento" ${r.pagamento === k ? 'checked' : ''}><span>${rotPag[k]}${tx ? `<small class="taxa-chip">${C.numero(tx)}%</small>` : ''}</span></label>`;
  }).join('');

  ui.vivo = () => {
    const v = montarVenda(r, false);
    const total = C.totalVenda(v);
    const lucro = C.totalVenda(v) - v.itens.reduce((s, it) => s + it.qtd * C.custoProduto(E, porId(E.produtos, it.produtoId)), 0) - total * C.taxaPagamento(E, v.pagamento) / 100 - C.subtotalVenda(v) * E.config.impostoPct / 100;
    const tx = C.taxaPagamento(E, v.pagamento);
    const elT = $('#venda-taxa');
    if (elT) elT.innerHTML = v.pagamento === 'fiado' ? 'Fica como <b>a receber</b>. Quando ela pagar, toque em “Recebi o pagamento” na venda.'
      : tx ? `A maquininha fica com <b>${brl(total * tx / 100)}</b> (${C.numero(tx)}%). Você recebe <b>${brl(total - total * tx / 100)}</b>.` : 'Sem taxa: você recebe o valor inteiro.';
    const el = $('#venda-total');
    if (el) el.innerHTML = `<span class="pequeno mudo">Total${v.itens.length ? ` · lucro ${brl(lucro)}` : ''}</span><b>${brl(total)}</b>`;
  };
  setTimeout(() => ui.vivo && ui.vivo(), 0);

  return {
    titulo: original ? 'Editar venda' : 'Nova venda',
    voltar: original ? `#/venda/${original.id}` : '#/vendas',
    comBarra: true,
    html: `
    <div class="card">
      <label class="campo"><span>Cliente</span><input list="lista-cli" data-r="cliente" value="${esc(r.cliente)}" placeholder="Nome (se for nova, eu cadastro)" autocomplete="off"><datalist id="lista-cli">${nomesCli}</datalist></label>
      <label class="campo" style="margin-bottom:0"><span>Data</span><input type="date" data-r="data" value="${esc(r.data)}"></label>
    </div>
    <div class="card">
      <h3>O que levou?</h3>
      ${ativos.length > 6 ? `<input type="search" placeholder="Buscar produto…" data-acao-input="busca-venda" value="${esc(ui.buscaVenda)}" style="margin-bottom:6px">` : ''}
      ${listaProd || '<p class="mudo">Nenhum produto com esse nome.</p>'}
    </div>
    ${sel.length ? `<div class="card"><h3>Preço de cada um</h3><p class="dica" style="margin:-4px 0 12px">Já vem o preço da tabela. Mude se fez um valor diferente.</p>${carrinho}</div>` : ''}
    <div class="card">
      <h3>Pagamento</h3>
      <div class="opcoes" style="margin-bottom:10px">${pags}</div>
      <p class="dica" id="venda-taxa" style="margin:0 0 14px"></p>
      <div class="lado">
        <label class="campo"><span>Desconto</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="desconto" value="${esc(r.desconto)}" placeholder="0,00"></span></label>
        <label class="campo"><span>Frete cobrado</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="frete" value="${esc(r.frete)}" placeholder="0,00"></span></label>
      </div>
      <label class="campo" style="margin-bottom:0"><span>Observação</span><input data-r="obs" value="${esc(r.obs)}" placeholder="Ex.: entrega sábado, paga dia 10…"></label>
    </div>
    <div class="barra-fixa"><div class="in"><div class="tot" id="venda-total"></div><button class="btn btn-primario" data-acao="salvar-venda">Salvar venda</button></div></div>
    `,
  };
};

function montarVenda(r, criarCliente) {
  let clienteId = null;
  const nome = (r.cliente || '').trim();
  if (nome) {
    const ex = E.clientes.find((c) => c.nome.trim().toLowerCase() === nome.toLowerCase());
    if (ex) clienteId = ex.id;
    else if (criarCliente) { const c = { id: C.uid(), nome, telefone: '', instagram: '', aniversario: '', obs: '' }; E.clientes.push(c); clienteId = c.id; }
  }
  const itens = Object.entries(r.qtd).filter(([, q]) => q > 0).map(([pid, q]) => {
    const p = porId(E.produtos, pid);
    return { produtoId: pid, qtd: q, preco: r.preco[pid] !== undefined ? num(r.preco[pid]) : p?.preco || 0 };
  });
  return C.criarVenda(E, { id: r.id, data: r.data, clienteId, itens, desconto: num(r.desconto), frete: num(r.frete), pagamento: r.pagamento, obs: r.obs, recebido: r.recebido });
}

// ---------------------------------------------------------------- detalhe da venda
TELAS.venda = (id) => {
  const v = porId(E.vendas, id);
  if (!v) return TELAS.vendas();
  const cli = porId(E.clientes, v.clienteId);
  const total = C.totalVenda(v);
  const custo = v.itens.reduce((s, it) => s + it.qtd * it.custoUnit, 0);
  const imposto = C.subtotalVenda(v) * (v.impostoPct || 0) / 100;
  const lucro = total - custo - (v.taxaValor || 0) - imposto;
  const linhas = v.itens.map((it) => {
    const p = porId(E.produtos, it.produtoId);
    return `<tr><td>${it.qtd}× ${esc(p?.nome || it.nome)}</td><td class="n">${brl(it.preco)}</td><td class="n">${brl(it.qtd * it.preco)}</td></tr>`;
  }).join('');
  const recibo = `*${E.config.empresa}*\n${C.dataFmt(v.data)}\n\n${v.itens.map((it) => `${it.qtd}x ${porId(E.produtos, it.produtoId)?.nome || it.nome}: ${brl(it.qtd * it.preco)}`).join('\n')}${v.desconto ? `\nDesconto: -${brl(v.desconto)}` : ''}${v.frete ? `\nFrete: ${brl(v.frete)}` : ''}\n*Total: ${brl(total)}*\n${C.PAGAMENTOS[v.pagamento]}${v.recebido ? '' : ' (em aberto)'}\n\nObrigada pela preferência! 🌷`;
  const fone = (cli?.telefone || '').replace(/\D/g, '');
  const wa = `https://wa.me/${fone ? (fone.length <= 11 ? '55' + fone : fone) : ''}?text=${encodeURIComponent(recibo)}`;
  return {
    titulo: 'Venda',
    voltar: '#/vendas',
    html: `
    <div class="card destaque">
      <div class="rotulo">${C.dataFmt(v.data)} · ${esc(C.PAGAMENTOS[v.pagamento])}</div>
      <div class="valor-grande">${brl(total)}</div>
      <div>${cli ? `<a href="#/cliente/${cli.id}">${esc(cli.nome)}</a>` : '<span class="mudo">Sem cliente</span>'} ${v.recebido ? selo('recebido', 'verde') : selo('a receber', 'ambar')}</div>
      ${v.obs ? `<p class="mudo" style="margin:8px 0 0">${esc(v.obs)}</p>` : ''}
    </div>
    <div class="card">
      <table class="tabela"><tr><th>Item</th><th class="n">Unit.</th><th class="n">Total</th></tr>${linhas}</table>
      <table class="conta" style="margin-top:10px">
        ${v.desconto ? `<tr><td>Desconto</td><td>−${brl(v.desconto)}</td></tr>` : ''}
        ${v.frete ? `<tr><td>Frete cobrado</td><td>${brl(v.frete)}</td></tr>` : ''}
        <tr><td>Custo dos produtos</td><td>−${brl(custo)}</td></tr>
        ${v.taxaValor ? `<tr><td>Taxa da maquininha (${C.numero(v.taxaPct)}%)</td><td>−${brl(v.taxaValor)}</td></tr>` : ''}
        ${imposto ? `<tr><td>Imposto</td><td>−${brl(imposto)}</td></tr>` : ''}
        <tr class="total"><td>Lucro desta venda</td><td class="${sinal(lucro)}">${brl(lucro)}</td></tr>
      </table>
    </div>
    <div class="botoes">
      ${!v.recebido ? `<button class="btn btn-verde btn-bloco" data-acao="receber-venda" data-id="${v.id}">Recebi o pagamento</button>` : ''}
      <a class="btn btn-claro btn-bloco" href="${wa}" target="_blank" rel="noopener">Mandar recibo no WhatsApp</a>
      <div class="botoes-lado"><a class="btn btn-claro" href="#/vender/${v.id}">Editar</a><button class="btn btn-perigo" data-acao="apagar-venda" data-id="${v.id}">Apagar</button></div>
    </div>`,
  };
};

// ---------------------------------------------------------------- produtos e materiais
TELAS.produtos = (seg) => {
  if (seg === 'materiais' || seg === 'produtos') ui.segProdutos = seg;
  const s = ui.segProdutos;
  const segHTML = `<div class="segmento"><a href="#/produtos/produtos" class="${s === 'produtos' ? 'on' : ''}">Meus produtos</a><a href="#/produtos/materiais" class="${s === 'materiais' ? 'on' : ''}">Materiais (insumos)</a></div>`;
  if (s === 'materiais') {
    const porCat = new Map();
    for (const i of [...E.insumos].sort((a, b) => a.nome.localeCompare(b.nome))) {
      const c = i.categoria || 'Outros';
      if (!porCat.has(c)) porCat.set(c, []);
      porCat.get(c).push(i);
    }
    let total = 0;
    let corpo = '';
    for (const [cat, lista] of porCat) {
      corpo += `<div class="grupo-tit">${esc(cat)}</div><div class="card" style="padding:4px 14px">${lista.map((i) => {
        const q = C.estoqueInsumo(E, i.id);
        const cu = C.custoMedioInsumo(E, i.id);
        total += Math.max(0, q) * cu;
        const baixo = +i.minimo > 0 && q <= +i.minimo;
        return `<a class="item" href="#/insumo/${i.id}"><div class="meio"><div class="tit">${esc(i.nome)}</div><div class="sub">${i.unidade === 'un' ? brl(cu) + ' cada' : brl(cu * 1000) + ' o ' + C.UNIDADES[i.unidade].grande}</div></div>
          <div class="dir"><b class="${q < 0 ? 'negativo' : ''}">${C.qtdFmt(q, i.unidade)}</b>${baixo ? `<br>${selo('acabando', 'ambar')}` : ''}</div><span class="seta">›</span></a>`;
      }).join('')}</div>`;
    }
    return {
      titulo: 'Produtos',
      html: `${segHTML}
      <div class="botoes-lado" style="margin-bottom:14px"><a class="btn btn-primario" href="#/compra">Comprei material</a><a class="btn btn-claro" href="#/insumo/novo">+ Material</a></div>
      ${E.insumos.length ? `<p class="mudo pequeno" style="margin:0 4px 6px">Material em estoque vale <b>${brl(total)}</b> (pelo que você pagou).</p>${corpo}` : vazio('Nenhum material cadastrado', 'Materiais são tudo que vai no produto: essência, álcool, cera, frasco, rótulo, caixinha, fita, cola…', '<a class="btn btn-primario" href="#/insumo/novo">Cadastrar o primeiro</a>')}`,
    };
  }
  const porLinha = new Map();
  for (const p of [...E.produtos].sort((a, b) => (a.ativo === false) - (b.ativo === false) || a.nome.localeCompare(b.nome))) {
    const l = p.linha || 'Outros';
    if (!porLinha.has(l)) porLinha.set(l, []);
    porLinha.get(l).push(p);
  }
  let corpo = '';
  for (const [linha, lista] of porLinha) {
    corpo += `<div class="grupo-tit">${esc(linha)}</div><div class="card" style="padding:4px 14px">${lista.map((p) => {
      const a = C.analisePreco(E, p);
      const q = C.estoqueProduto(E, p.id);
      return `<a class="item" href="#/produto/${p.id}" style="${p.ativo === false ? 'opacity:.5' : ''}">
        <div class="meio"><div class="tit">${esc(p.nome)}${p.tamanho ? ` <span class="mudo" style="font-weight:400">${esc(p.tamanho)}</span>` : ''}</div>
        <div class="sub">${p.inspiracao ? `Insp. ${esc(p.inspiracao)} · ` : ''}custa ${brl(a.custo)} · vende ${brl(a.preco)}${a.lucroHora !== null ? ` · ${brl(a.lucroHora)}/hora` : ''}</div>
        <div style="margin-top:4px">${seloMargem(a.margem)} ${p.ativo === false ? selo('desativado') : ''}</div></div>
        <div class="dir"><b class="${q < 0 ? 'negativo' : ''}">${C.numero(q, 0)}</b><br><small class="mudo">em estoque</small></div><span class="seta">›</span></a>`;
    }).join('')}</div>`;
  }
  return {
    titulo: 'Produtos',
    html: `${segHTML}
    <div class="botoes-lado" style="margin-bottom:14px"><a class="btn btn-primario" href="#/producao">Produzi</a><a class="btn btn-claro" href="#/produto/novo">+ Produto</a></div>
    ${E.produtos.length ? corpo : vazio('Nenhum produto ainda', 'Cadastre cada produto com a receita: o app calcula o custo e a margem sozinho.', '<a class="btn btn-primario" href="#/produto/novo">Cadastrar o primeiro</a>')}`,
  };
};

// ---------------------------------------------------------------- produto (cadastro + ficha de custo)
TELAS.produto = (id) => {
  const original = id && id !== 'novo' ? porId(E.produtos, id) : null;
  const r = rascunho(`produto:${id}`, () => (original
    ? { ...original, preco: inMoeda(original.preco), custoManual: inMoeda(original.custoManual), custoExtra: inMoeda(original.custoExtra), qtdInicial: inNum(original.qtdInicial), minimo: inNum(original.minimo), rendimento: inNum(original.rendimento || 1), itens: (original.itens || []).map((it) => ({ ...it, qtd: inNum(it.qtd) })) }
    : { id: null, nome: '', linha: E.config.linhas[0] || 'Perfume', inspiracao: '', tamanho: '', preco: '', rendimento: '1', itens: [], custoManual: '', custoExtra: '', qtdInicial: '', minimo: '', ativo: true }));
  const linhas = listaCom(E.config.linhas, r.linha === '__nova' ? null : r.linha);
  const insOpts = (sel) => `<option value="">Escolha o material…</option>${[...E.insumos].sort((a, b) => a.nome.localeCompare(b.nome)).map((i) => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}<option value="__novo">+ Cadastrar material novo…</option>`;
  const ings = r.itens.map((it, k) => {
    const ins = porId(E.insumos, it.insumoId);
    return `<div class="ing">
      <div class="lado" style="margin-bottom:8px"><select data-r="itens.${k}.insumoId" data-rerender="1">${insOpts(it.insumoId)}</select><button type="button" class="x" data-acao="ing-remover" data-k="${k}" aria-label="remover">×</button></div>
      <div class="lado"><input inputmode="decimal" data-r="itens.${k}.qtd" value="${esc(it.qtd)}" placeholder="Qtd" style="flex:0 0 96px"><span class="unid">${ins ? ins.unidade : ''}</span>
      <select data-r="itens.${k}.porLote" data-rerender="1"><option value="1" ${it.porLote ? 'selected' : ''}>no lote inteiro</option><option value="" ${!it.porLote ? 'selected' : ''}>em cada unidade</option></select></div>
    </div>`;
  }).join('');

  const temp = () => ({ ...r, preco: num(r.preco), custoManual: num(r.custoManual), custoExtra: num(r.custoExtra), rendimento: Math.max(1, num(r.rendimento) || 1), itens: r.itens.map((it) => ({ ...it, qtd: num(it.qtd), porLote: !!it.porLote })) });
  ui.vivo = () => {
    const p = temp();
    const a = C.analisePreco(E, p);
    const det = C.detalheCusto(E, p);
    const el = $('#ficha');
    if (!el) return;
    el.innerHTML = `
      ${det.length ? `<table class="tabela" style="margin-bottom:10px"><tr><th>Em 1 unidade vai</th><th class="n">Qtd</th><th class="n">Custo</th></tr>
        ${det.map((d) => `<tr><td>${esc(d.nome)}</td><td class="n">${C.numero(d.qtd, 2)} ${d.unidade}</td><td class="n">${brl(d.custo)}</td></tr>`).join('')}
        ${p.custoExtra ? `<tr><td>Outros custos</td><td></td><td class="n">${brl(p.custoExtra)}</td></tr>` : ''}</table>` : ''}
      <table class="conta">
        <tr><td>Custo de 1 unidade</td><td><b>${brl(a.custo)}</b></td></tr>
        <tr><td>Preço de venda</td><td>${brl(a.preco)}</td></tr>
        ${E.config.impostoPct ? `<tr><td>Imposto (${E.config.impostoPct}%)</td><td>−${brl(a.preco * E.config.impostoPct / 100)}</td></tr>` : ''}
        <tr class="total"><td>Lucro por unidade (Pix)</td><td class="${sinal(a.lucro)}">${brl(a.lucro)}</td></tr>
        <tr><td class="mudo">No cartão de crédito</td><td class="mudo">${brl(a.lucroCredito)}</td></tr>
        ${a.lucroHora !== null ? `<tr><td>Lucro por hora de trabalho<br><small class="mudo">${C.numero(a.minutos, 0)} min por unidade</small></td><td><b>${brl(a.lucroHora)}</b></td></tr>` : ''}
      </table>
      <div style="margin-top:10px">${a.preco > 0 ? seloMargem(a.margem) : ''}</div>
      ${a.custo > 0 && a.preco > 0 && a.preco >= a.sugerido - 0.005 ? `<div class="alerta verde" style="margin:12px 0 0"><div>O preço é <b>${C.numero(a.vezes, 1)}×</b> o custo. Está acima do mínimo recomendado (${C.numero(E.config.markup)}×).</div></div>` : ''}
      ${a.custo > 0 && a.preco < a.sugerido - 0.005 ? `<div class="alerta ambar" style="margin:12px 0 0"><div>${a.preco > 0 ? `O preço é só <b>${C.numero(a.vezes, 1)}×</b> o custo. ` : ''}Recomendado: pelo menos ${C.numero(E.config.markup)}× = <b>${brl(a.sugerido)}</b> <button type="button" class="btn btn-claro btn-peq" data-acao="usar-sugerido" data-v="${C.arred(a.sugerido)}">usar</button></div></div>` : ''}
      ${p.rendimento > 1 && det.length ? `<p class="pequeno mudo" style="margin:10px 0 0">Um lote de ${C.numero(p.rendimento, 0)} unidades custa ${brl(a.custo * p.rendimento)} e pode vender ${brl(a.preco * p.rendimento)}.</p>` : ''}`;
  };
  setTimeout(() => ui.vivo && ui.vivo(), 0);

  return {
    titulo: original ? 'Editar produto' : 'Novo produto',
    voltar: '#/produtos/produtos',
    html: `
    <div class="card">
      <label class="campo"><span>Nome do produto</span><input data-r="nome" value="${esc(r.nome)}" placeholder="Ex.: Nº 1 Masculino"></label>
      <label class="campo"><span>Linha</span><select data-r="linha" data-rerender="1">${linhas.map((l) => `<option ${l === r.linha ? 'selected' : ''}>${esc(l)}</option>`).join('')}<option value="__nova" ${r.linha === '__nova' ? 'selected' : ''}>+ Criar linha nova…</option></select></label>
      ${r.linha === '__nova' ? `<label class="campo"><span>Nome da linha nova</span><input data-r="novaLinha" value="${esc(r.novaLinha || '')}" placeholder="Ex.: Sabonete líquido"></label>` : ''}
      <div class="lado">
        <label class="campo"><span>Inspirado em</span><input data-r="inspiracao" value="${esc(r.inspiracao)}" placeholder="Ex.: 1 Million"></label>
        <label class="campo estreito"><span>Tamanho</span><input data-r="tamanho" value="${esc(r.tamanho)}" placeholder="50 ml"></label>
      </div>
      <label class="campo" style="margin-bottom:0"><span>Preço de venda</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="preco" value="${esc(r.preco)}" placeholder="0,00"></span></label>
    </div>

    <div class="card">
      <h3>Receita: do que é feito?</h3>
      <p class="dica" style="margin:-4px 0 14px">Pense no lote que você faz de uma vez. Ex.: 200 ml de essência + 760 ml de álcool + 40 ml de fixador rendem 20 perfumes → isso é <b>no lote inteiro</b>. Frasco, rótulo e caixinha vão <b>em cada unidade</b>.</p>
      <div class="lado">
        <label class="campo"><span>Um lote rende quantas unidades?</span><input inputmode="numeric" data-r="rendimento" value="${esc(r.rendimento)}" placeholder="1"></label>
        <label class="campo"><span>Quanto tempo leva o lote? (min)</span><input inputmode="numeric" data-r="tempoLote" value="${esc(r.tempoLote || '')}" placeholder="opcional"></label>
      </div>
      <small class="dica" style="margin:-8px 0 14px">Tempo contando misturar, envasar, etiquetar e embalar. Com ele o app mostra o <b>lucro por hora de trabalho</b>.</small>
      ${ings}<button type="button" class="btn btn-claro btn-bloco" data-acao="ing-add">+ Adicionar material</button>
      <details style="margin-top:12px" ${num(r.custoManual) > 0 || num(r.custoExtra) > 0 ? 'open' : ''}><summary>não quer detalhar? coloque o custo direto</summary>
        <label class="campo"><span>Custo por unidade (se não tem receita)</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="custoManual" value="${esc(r.custoManual)}" placeholder="0,00"></span><small>Usado só quando a receita está vazia.</small></label>
        <label class="campo" style="margin-bottom:0"><span>Outros custos por unidade</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="custoExtra" value="${esc(r.custoExtra)}" placeholder="0,00"></span><small>Algo que não está nos materiais (ex.: gás, luz da produção).</small></label>
      </details>
    </div>

    <div class="card destaque"><h3>Quanto custa e quanto sobra</h3><div id="ficha"></div></div>

    <div class="card">
      <h3>Estoque</h3>
      <div class="lado">
        <label class="campo"><span>Já tenho prontos</span><input inputmode="numeric" data-r="qtdInicial" value="${esc(r.qtdInicial)}" placeholder="0"></label>
        <label class="campo"><span>Avisar quando tiver</span><input inputmode="numeric" data-r="minimo" value="${esc(r.minimo)}" placeholder="ex.: 3"></label>
      </div>
      <small class="dica" style="margin-top:-6px">“Já tenho prontos” é só para o que você fez antes de usar o app. Depois, use o botão “Produzi”.</small>
      <div class="opcoes" style="margin-top:12px"><label><input type="checkbox" data-r="ativo" ${r.ativo !== false ? 'checked' : ''}><span>${r.ativo !== false ? 'À venda' : 'Desativado (não aparece na venda)'}</span></label></div>
    </div>

    <div class="botoes">
      <button class="btn btn-primario btn-bloco" data-acao="salvar-produto">Salvar produto</button>
      ${original ? `<a class="btn btn-claro btn-bloco" href="#/producao/${original.id}">Registrar produção</a><button class="btn btn-perigo btn-bloco" data-acao="apagar-produto" data-id="${original.id}">Apagar produto</button>` : ''}
    </div>`,
  };
};

// ---------------------------------------------------------------- insumo (material)
TELAS.insumo = (id) => {
  const original = id && id !== 'novo' ? porId(E.insumos, id) : null;
  const r = rascunho(`insumo:${id}`, () => {
    if (original) {
      const u = C.UNIDADES[original.unidade];
      const grande = u.grande && original.qtdInicial >= u.fator;
      return { ...original, qtdIni: inNum(grande ? original.qtdInicial / u.fator : original.qtdInicial), unIni: grande ? u.grande : u.nome, valorInicial: inMoeda(original.valorInicial), minimo: inNum(original.minimo) };
    }
    return { nome: '', categoria: 'Essência', unidade: 'ml', qtdIni: '', unIni: 'L', valorInicial: '', minimo: '' };
  });
  if (!unidadesDe(r.unidade).includes(r.unIni)) r.unIni = unidadesDe(r.unidade)[0];
  let extra = '';
  if (original) {
    const q = C.estoqueInsumo(E, original.id);
    const cu = C.custoMedioInsumo(E, original.id);
    const usos = E.produtos.filter((p) => (p.itens || []).some((it) => it.insumoId === original.id));
    const compras = E.compras.filter((c) => c.insumoId === original.id).sort((a, b) => (a.data < b.data ? 1 : -1));
    extra = `
    <div class="card destaque">
      <div class="grade2">
        <div><div class="rotulo">Tenho agora</div><div class="valor-medio ${q < 0 ? 'negativo' : ''}">${C.qtdFmt(q, original.unidade)}</div></div>
        <div><div class="rotulo">Custo médio</div><div class="valor-medio">${original.unidade === 'un' ? brl(cu) : brl(cu * 1000)}</div><div class="pequeno mudo">${original.unidade === 'un' ? 'por unidade' : `por ${C.UNIDADES[original.unidade].grande} · ${brl(cu)} por ${original.unidade}`}</div></div>
      </div>
      <div class="botoes-lado" style="margin-top:14px"><a class="btn btn-primario" href="#/compra/${original.id}">Comprei mais</a><a class="btn btn-claro" href="#/ajuste/insumo/${original.id}">Corrigir contagem</a></div>
    </div>
    ${usos.length ? `<div class="card"><h3>Usado em</h3>${usos.map((p) => { const it = C.consumoPorUnidade(p).find((x) => x.insumoId === original.id); return `<a class="item" href="#/produto/${p.id}"><div class="meio"><div class="tit">${esc(p.nome)}</div><div class="sub">${C.numero(it?.qtd || 0, 2)} ${original.unidade} por unidade · com o que tem dá ${it && it.qtd ? C.numero(Math.max(0, Math.floor(q / it.qtd)), 0) : '-'} un</div></div><span class="seta">›</span></a>`; }).join('')}</div>` : ''}
    ${compras.length ? `<div class="card"><h3>Compras</h3>${compras.map((c) => `<div class="item"><div class="meio"><div class="tit">${C.qtdFmt(c.qtd, original.unidade)} por ${brl(c.valor)}</div><div class="sub">${C.dataFmt(c.data)}${c.fornecedor ? ' · ' + esc(c.fornecedor) : ''}</div></div><button class="btn btn-perigo btn-peq" data-acao="apagar-compra" data-id="${c.id}">apagar</button></div>`).join('')}</div>` : ''}`;
  }
  const temMov = original && (E.compras.some((c) => c.insumoId === original.id) || E.producoes.some((p) => (p.consumo || []).some((k) => k.insumoId === original.id)));
  return {
    titulo: original ? original.nome : 'Novo material',
    voltar: '#/produtos/materiais',
    html: `${extra}
    <div class="card">
      ${original ? '<h3>Dados do material</h3>' : '<p class="dica" style="margin:0 0 14px">Material é tudo que entra no produto: essência, álcool, cera, pavio, frasco, válvula, rótulo, caixinha, fita, cola, durex…</p>'}
      <label class="campo"><span>Nome</span><input data-r="nome" value="${esc(r.nome)}" placeholder="Ex.: Essência Flor de Algodão"></label>
      ${campoLista('Tipo', 'categoria', E.config.categoriasInsumo, r, 'Ex.: Corante, Sachê, Etiqueta de preço')}
      <label class="campo"><span>Como você mede</span>
        <div class="opcoes">${Object.entries(C.UNIDADES).map(([k, u]) => `<label><input type="radio" name="unidade" value="${k}" data-r="unidade" data-rerender="1" ${r.unidade === k ? 'checked' : ''} ${temMov ? 'disabled' : ''}><span>${u.rotulo.split(' (')[0]}</span></label>`).join('')}</div>
        ${temMov ? '<small>Não dá para mudar depois que tem compra ou produção.</small>' : ''}</label>
      <label class="campo"><span>Avisar quando tiver menos de (${r.unidade})</span><input inputmode="decimal" data-r="minimo" value="${esc(r.minimo)}" placeholder="opcional"></label>
      <details ${original && +original.qtdInicial ? 'open' : ''}><summary>já tinha esse material antes de usar o app?</summary>
        <div class="lado"><label class="campo"><span>Quanto tinha</span><input inputmode="decimal" data-r="qtdIni" value="${esc(r.qtdIni)}" placeholder="0"></label>
        <label class="campo estreito"><span>&nbsp;</span><select data-r="unIni">${opcoesUnidade(r.unidade, r.unIni)}</select></label></div>
        <label class="campo"><span>Quanto pagou por isso (total)</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="valorInicial" value="${esc(r.valorInicial)}" placeholder="0,00"></span><small>Não entra como saída do caixa (foi antes). Serve para calcular o custo.</small></label>
      </details>
    </div>
    <div class="botoes">
      <button class="btn btn-primario btn-bloco" data-acao="salvar-insumo">Salvar material</button>
      ${original ? `<button class="btn btn-perigo btn-bloco" data-acao="apagar-insumo" data-id="${original.id}">Apagar material</button>` : ''}
    </div>`,
  };
};

// ---------------------------------------------------------------- compra de material
TELAS.compra = (insumoId) => {
  const r = rascunho(`compra:${insumoId || ''}`, () => ({ insumoId: insumoId || (E.insumos[0] ? '' : '__novo'), qtd: '', un: '', valor: '', fornecedor: '', data: C.hoje(), novoNome: '', novoCat: E.config.categoriasInsumo[0] || 'Essência', novoUn: 'ml' }));
  const novo = r.insumoId === '__novo';
  const ins = porId(E.insumos, r.insumoId);
  const unidade = novo ? r.novoUn : ins ? ins.unidade : 'ml';
  if (!r.un || !unidadesDe(unidade).includes(r.un)) r.un = C.UNIDADES[unidade].grande || C.UNIDADES[unidade].nome;
  const fornecedores = [...new Set(E.compras.map((c) => c.fornecedor).filter(Boolean))];

  ui.vivo = () => {
    const el = $('#compra-calc');
    if (!el) return;
    const q = paraBase(r.qtd, r.un);
    const v = num(r.valor);
    if (q > 0 && v > 0) {
      const cu = v / q;
      el.innerHTML = `<div class="alerta ouro" style="margin:0"><div>Sai a <b>${unidade === 'un' ? brl(cu) + ' cada' : `${brl(cu * 1000)} o ${C.UNIDADES[unidade].grande}`}</b>${unidade !== 'un' ? ` (${brl(cu)} por ${unidade})` : ''}.${ins ? ` Antes era ${unidade === 'un' ? brl(C.custoMedioInsumo(E, ins.id)) : brl(C.custoMedioInsumo(E, ins.id) * 1000)}.` : ''}</div></div>`;
    } else el.innerHTML = '';
  };
  setTimeout(() => ui.vivo && ui.vivo(), 0);

  return {
    titulo: 'Comprei material',
    voltar: '#/produtos/materiais',
    html: `
    <div class="card">
      <label class="campo"><span>O que você comprou?</span><select data-r="insumoId" data-rerender="1">
        <option value="" ${!r.insumoId ? 'selected' : ''} disabled>Escolha…</option>
        ${[...E.insumos].sort((a, b) => a.nome.localeCompare(b.nome)).map((i) => `<option value="${i.id}" ${i.id === r.insumoId ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}
        <option value="__novo" ${novo ? 'selected' : ''}>+ Material novo…</option></select></label>
      ${novo ? `<div class="ing">
        <label class="campo"><span>Nome do material novo</span><input data-r="novoNome" value="${esc(r.novoNome)}" placeholder="Ex.: Frasco âmbar 100 ml"></label>
        ${campoLista('Tipo', 'novoCat', E.config.categoriasInsumo, r, 'Ex.: Corante, Sachê')}
        <div class="opcoes">${Object.entries(C.UNIDADES).map(([k, u]) => `<label><input type="radio" name="nu" value="${k}" data-r="novoUn" data-rerender="1" ${r.novoUn === k ? 'checked' : ''}><span>${u.rotulo.split(' (')[0]}</span></label>`).join('')}</div>
      </div>` : ''}
      <div class="lado">
        <label class="campo"><span>Quantidade</span><input inputmode="decimal" data-r="qtd" value="${esc(r.qtd)}" placeholder="Ex.: 1"></label>
        <label class="campo estreito"><span>&nbsp;</span><select data-r="un">${opcoesUnidade(unidade, r.un)}</select></label>
      </div>
      <label class="campo"><span>Quanto pagou no total</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="valor" value="${esc(r.valor)}" placeholder="0,00"></span><small>Coloque o frete da compra junto, se teve.</small></label>
      <div id="compra-calc" style="margin-bottom:14px"></div>
      <label class="campo"><span>Onde comprou</span><input list="lista-forn" data-r="fornecedor" value="${esc(r.fornecedor)}" placeholder="opcional"><datalist id="lista-forn">${fornecedores.map((f) => `<option value="${esc(f)}">`).join('')}</datalist></label>
      <label class="campo" style="margin-bottom:0"><span>Data</span><input type="date" data-r="data" value="${esc(r.data)}"></label>
    </div>
    <button class="btn btn-primario btn-bloco" data-acao="salvar-compra">Salvar compra</button>`,
  };
};

// ---------------------------------------------------------------- produção
function htmlSimulacao(s) {
  if (!s) return '';
  if (!s.itens.length) return '<p class="mudo">Este produto não tem receita cadastrada: a produção só soma no estoque de prontos.</p>';
  return `<table class="tabela"><tr><th>Material</th><th class="n">Precisa</th><th class="n">Tem</th></tr>
    ${s.itens.map((i) => `<tr><td>${esc(i.nome)}${i.falta > 0 ? `<br><small class="negativo">faltam ${C.qtdFmt(i.falta, i.unidade)}</small>` : ''}</td><td class="n">${C.qtdFmt(i.precisa, i.unidade)}</td><td class="n ${i.falta > 0 ? 'negativo' : ''}">${C.qtdFmt(i.tem, i.unidade)}</td></tr>`).join('')}</table>
    ${s.maximo !== null ? `<p class="pequeno" style="margin:10px 0">Com o que você tem hoje dá para fazer no máximo <b>${C.numero(s.maximo, 0)}</b>.</p>` : ''}
    <table class="conta"><tr><td>Custo total</td><td>${brl(s.custoTotal)}</td></tr><tr><td>Se vender tudo</td><td>${brl(s.receita)}</td></tr><tr class="total"><td>Lucro possível</td><td class="${sinal(s.lucro)}">${brl(s.lucro)}</td></tr></table>`;
}

TELAS.producao = (produtoId) => {
  const r = rascunho(`producao:${produtoId || ''}`, () => {
    const p = produtoId ? porId(E.produtos, produtoId) : null;
    return { produtoId: produtoId || '', qtd: p ? inNum(p.rendimento || '') : '', data: C.hoje() };
  });
  if (!E.produtos.length) return { titulo: 'Produzi', voltar: '#/produtos', html: vazio('Cadastre um produto primeiro', '', '<a class="btn btn-primario" href="#/produto/novo">Cadastrar produto</a>') };
  ui.vivo = () => {
    const el = $('#simul');
    if (el) el.innerHTML = r.produtoId && num(r.qtd) > 0 ? htmlSimulacao(C.simularLote(E, r.produtoId, num(r.qtd))) : '<p class="mudo">Escolha o produto e quantas unidades fez.</p>';
  };
  setTimeout(() => ui.vivo && ui.vivo(), 0);
  return {
    titulo: 'Produzi',
    voltar: '#/produtos/produtos',
    html: `
    <div class="card">
      <p class="dica" style="margin:0 0 14px">Ao salvar, o app tira os materiais do estoque e soma os produtos prontos.</p>
      <label class="campo"><span>O que você fez?</span><select data-r="produtoId" data-rerender="1"><option value="">Escolha…</option>
        ${E.produtos.filter((p) => p.ativo !== false || p.id === r.produtoId).map((p) => `<option value="${p.id}" ${p.id === r.produtoId ? 'selected' : ''}>${esc(p.nome)}${p.tamanho ? ' ' + esc(p.tamanho) : ''}</option>`).join('')}</select></label>
      <div class="lado">
        <label class="campo"><span>Quantas unidades</span><input inputmode="numeric" data-r="qtd" value="${esc(r.qtd)}" placeholder="Ex.: 20"></label>
        <label class="campo"><span>Data</span><input type="date" data-r="data" value="${esc(r.data)}"></label>
      </div>
    </div>
    <div class="card"><h3>O que vai gastar</h3><div id="simul"></div></div>
    <button class="btn btn-primario btn-bloco" data-acao="salvar-producao">Salvar produção</button>
    ${E.producoes.length ? `<div class="grupo-tit" style="margin-top:22px">Últimas produções</div><div class="card" style="padding:4px 14px">${[...E.producoes].sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 8).map((p) => `<div class="item"><div class="meio"><div class="tit">${C.numero(p.qtd, 0)}× ${esc(porId(E.produtos, p.produtoId)?.nome || '(apagado)')}</div><div class="sub">${C.dataFmt(p.data)} · custo ${brl(p.custoUnit * p.qtd)}</div></div><button class="btn btn-perigo btn-peq" data-acao="apagar-producao" data-id="${p.id}">apagar</button></div>`).join('')}</div>` : ''}`,
  };
};

// ---------------------------------------------------------------- ajuste de estoque
TELAS.ajuste = (arg) => {
  const [tipo, id] = (arg || '').split('/');
  const item = tipo === 'insumo' ? porId(E.insumos, id) : porId(E.produtos, id);
  if (!item) return TELAS.produtos();
  const atual = tipo === 'insumo' ? C.estoqueInsumo(E, id) : C.estoqueProduto(E, id);
  const unidade = tipo === 'insumo' ? item.unidade : 'un';
  const r = rascunho(`ajuste:${arg}`, () => ({ contagem: '', un: C.UNIDADES[unidade].nome, motivo: 'Contagem' }));
  return {
    titulo: 'Corrigir estoque',
    voltar: tipo === 'insumo' ? `#/insumo/${id}` : `#/produto/${id}`,
    html: `<div class="card">
      <h3>${esc(item.nome)}</h3>
      <p class="mudo">O app acha que você tem <b>${C.qtdFmt(atual, unidade)}</b>. Contou e deu diferente? Coloque quanto tem de verdade.</p>
      <div class="lado"><label class="campo"><span>Tenho de verdade</span><input inputmode="decimal" data-r="contagem" value="${esc(r.contagem)}"></label>
      <label class="campo estreito"><span>&nbsp;</span><select data-r="un">${opcoesUnidade(unidade, r.un)}</select></label></div>
      <label class="campo"><span>Motivo</span><select data-r="motivo">${['Contagem', 'Perda / quebrou', 'Vazou / evaporou', 'Brinde / amostra', 'Uso próprio'].map((m) => `<option ${m === r.motivo ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
    </div>
    <button class="btn btn-primario btn-bloco" data-acao="salvar-ajuste" data-tipo="${tipo}" data-id="${id}">Salvar</button>`,
  };
};

// ---------------------------------------------------------------- clientes
TELAS.clientes = () => {
  const b = ui.buscaCli.trim().toLowerCase();
  const lista = E.clientes
    .filter((c) => !b || `${c.nome} ${c.telefone} ${c.instagram}`.toLowerCase().includes(b))
    .map((c) => ({ c, r: C.resumoCliente(E, c.id) }))
    .sort((x, y) => y.r.total - x.r.total);
  return {
    titulo: 'Clientes',
    voltar: '#/mais',
    html: `
    <a class="btn btn-primario btn-bloco" href="#/cliente/novo" style="margin-bottom:14px">+ Cadastrar cliente</a>
    ${E.clientes.length > 5 ? `<input type="search" placeholder="Buscar…" data-acao-input="busca-cli" value="${esc(ui.buscaCli)}" style="margin-bottom:12px">` : ''}
    ${lista.length ? `<div class="card" style="padding:4px 14px">${lista.map(({ c, r }) => `<a class="item" href="#/cliente/${c.id}"><div class="avatar">${esc(c.nome.slice(0, 1).toUpperCase())}</div>
      <div class="meio"><div class="tit">${esc(c.nome)}</div><div class="sub">${r.n} compra${r.n === 1 ? '' : 's'}${r.ultima ? ' · última ' + C.dataFmt(r.ultima) : ''}</div></div>
      <div class="dir"><b>${brl(r.total)}</b>${r.aReceber > 0 ? `<br>${selo('deve ' + brl(r.aReceber), 'ambar')}` : ''}</div></a>`).join('')}</div>` : vazio('Nenhum cliente ainda', 'Quem você colocar numa venda entra aqui sozinho.')}`,
  };
};

TELAS.cliente = (id) => {
  const original = id && id !== 'novo' ? porId(E.clientes, id) : null;
  const r = rascunho(`cliente:${id}`, () => (original ? { ...original } : { nome: '', telefone: '', instagram: '', aniversario: '', obs: '' }));
  let extra = '';
  if (original) {
    const res = C.resumoCliente(E, original.id);
    const fone = (original.telefone || '').replace(/\D/g, '');
    extra = `<div class="card destaque">
      <div class="grade2"><div><div class="rotulo">Já comprou</div><div class="valor-medio">${brl(res.total)}</div><div class="pequeno mudo">${res.n} compra${res.n === 1 ? '' : 's'}</div></div>
      <div><div class="rotulo">Deve</div><div class="valor-medio ${res.aReceber > 0 ? 'negativo' : ''}">${brl(res.aReceber)}</div></div></div>
      <div class="botoes-lado" style="margin-top:14px"><button class="btn btn-primario" data-acao="vender-para" data-id="${original.id}">Nova venda</button>${fone ? `<a class="btn btn-claro" href="https://wa.me/${fone.length <= 11 ? '55' + fone : fone}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>
    </div>
    ${res.vendas.length ? `<div class="card" style="padding:4px 14px">${res.vendas.map(itemVenda).join('')}</div>` : ''}`;
  }
  return {
    titulo: original ? original.nome : 'Cadastrar cliente',
    voltar: '#/clientes',
    html: `${extra}
    <div class="card">
      <label class="campo"><span>Nome</span><input data-r="nome" value="${esc(r.nome)}"></label>
      <div class="lado"><label class="campo"><span>WhatsApp</span><input inputmode="tel" data-r="telefone" value="${esc(r.telefone)}" placeholder="(11) 99999-9999"></label>
      <label class="campo"><span>Instagram</span><input data-r="instagram" value="${esc(r.instagram)}" placeholder="@"></label></div>
      <label class="campo"><span>Aniversário</span><input type="date" data-r="aniversario" value="${esc(r.aniversario)}"><small>Se não souber o ano, coloque qualquer um: o app só olha dia e mês.</small></label>
      <label class="campo" style="margin-bottom:0"><span>Anotações</span><textarea data-r="obs" placeholder="Perfume preferido, alergias, endereço…">${esc(r.obs)}</textarea></label>
    </div>
    <div class="botoes"><button class="btn btn-primario btn-bloco" data-acao="salvar-cliente">Salvar</button>
    ${original ? `<button class="btn btn-perigo btn-bloco" data-acao="apagar-cliente" data-id="${original.id}">Apagar cliente</button>` : ''}</div>`,
  };
};

// ---------------------------------------------------------------- caixa
TELAS.caixa = () => {
  const saldo = C.saldoCaixa(E);
  const movs = C.movimentosCaixa(E);
  const grupos = new Map();
  for (const m of movs) { const k = m.data.slice(0, 7); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(m); }
  const nomeMes = (k) => { const [a, m] = k.split('-'); return new Date(+a, +m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
  let corpo = '';
  for (const [k, ms] of grupos) {
    const ent = ms.filter((m) => m.valor > 0).reduce((s, m) => s + m.valor, 0);
    const sai = ms.filter((m) => m.valor < 0).reduce((s, m) => s + m.valor, 0);
    corpo += `<div class="grupo-tit">${nomeMes(k)} · <span class="positivo">+${brl(ent)}</span> <span class="negativo">${brl(sai)}</span></div><div class="card" style="padding:4px 14px">${ms.map((m) => {
      const href = m.origem === 'venda' ? `#/venda/${m.id.replace('-taxa', '')}` : m.origem === 'compra' ? `#/insumo/${porId(E.compras, m.id)?.insumoId}` : `#/lancamento/editar/${m.id}`;
      return `<a class="item" href="${href}"><div class="meio"><div class="tit">${esc(m.descricao)}</div><div class="sub">${C.dataFmt(m.data).slice(0, 5)} · ${esc(m.categoria)}</div></div><div class="dir ${m.valor < 0 ? 'negativo' : 'positivo'}"><b>${m.valor > 0 ? '+' : ''}${brl(m.valor)}</b></div></a>`;
    }).join('')}</div>`;
  }
  return {
    titulo: 'Caixa',
    voltar: '#/mais',
    html: `
    <div class="card destaque">
      <div class="rotulo">Dinheiro da empresa hoje</div>
      <div class="valor-grande ${sinal(saldo)}">${brl(saldo)}</div>
      <p class="pequeno mudo" style="margin:4px 0 0">Tudo que entrou (vendas recebidas, dinheiro que você colocou) menos tudo que saiu (compras, despesas, seu salário). ${saldo < 0 ? '<b class="negativo">Negativo = você tirou do próprio bolso.</b>' : ''}</p>
    </div>
    <div class="grade2" style="margin-bottom:14px">
      <a class="btn btn-claro" href="#/lancamento/despesa">Paguei despesa</a>
      <a class="btn btn-claro" href="#/lancamento/retirada">Tirei salário</a>
      <a class="btn btn-claro" href="#/lancamento/aporte">Coloquei dinheiro</a>
      <a class="btn btn-claro" href="#/lancamento/entrada">Outra entrada</a>
    </div>
    ${C.fixosPendentes(E).length ? `<a class="alerta ambar" href="#/fixos" style="text-decoration:none"><div><b>${C.fixosPendentes(E).length} custo(s) fixo(s) deste mês</b> ainda não lançado(s). Toque para lançar.</div></a>` : ''}
    ${corpo || vazio('Nada no caixa ainda', 'Comece colocando o dinheiro que você investiu (“Coloquei dinheiro”).')}`,
  };
};

const TIPOS_LANC = {
  despesa: { titulo: 'Paguei uma despesa', dica: 'Gastos que não viram produto: correio, Uber de entrega, anúncio, guia do MEI, feira…' },
  retirada: { titulo: 'Tirei meu salário', dica: 'É o seu salário (pró-labore). Não diminui o lucro: é a sua parte dele. Só tira dinheiro do caixa da empresa.' },
  aporte: { titulo: 'Coloquei dinheiro', dica: 'Dinheiro do seu bolso que entrou na empresa (para começar ou cobrir um mês fraco).' },
  entrada: { titulo: 'Outra entrada', dica: 'Dinheiro que entrou e não é venda de produto (ex.: aula, encomenda especial sem produto cadastrado).' },
};

TELAS.lancamento = (arg) => {
  const [a, b] = (arg || 'despesa').split('/');
  const original = a === 'editar' ? porId(E.lancamentos, b) : null;
  const tipo = original ? original.tipo : TIPOS_LANC[a] ? a : 'despesa';
  const r = rascunho(`lanc:${arg}`, () => (original ? { ...original, valor: inMoeda(original.valor) } : { tipo, valor: '', data: C.hoje(), descricao: tipo === 'retirada' ? 'Meu salário' : '', categoria: C.CATEGORIAS_DESPESA[0] }));
  const t = TIPOS_LANC[tipo];
  if (tipo === 'despesa' && r._cat !== r.categoria) { if (r._cat !== undefined || !r.natureza) r.natureza = C.naturezaPadrao(r.categoria); r._cat = r.categoria; }
  return {
    titulo: original ? 'Editar lançamento' : t.titulo,
    voltar: '#/caixa',
    html: `<div class="card">
      <p class="dica" style="margin:0 0 14px">${t.dica}</p>
      <label class="campo"><span>Valor</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="valor" value="${esc(r.valor)}" placeholder="0,00"></span></label>
      ${tipo === 'despesa' ? `${campoLista('Tipo de despesa', 'categoria', E.config.categoriasDespesa, r, 'Ex.: Gás, Manutenção')}
      <div class="campo"><span>É um custo…</span><div class="opcoes">
        <label><input type="radio" name="nat" value="variavel" data-r="natureza" ${r.natureza !== 'fixa' ? 'checked' : ''}><span>Variável<small class="taxa-chip">só quando vende</small></span></label>
        <label><input type="radio" name="nat" value="fixa" data-r="natureza" ${r.natureza === 'fixa' ? 'checked' : ''}><span>Fixo<small class="taxa-chip">todo mês</small></span></label></div>
        <small>Fixo: paga todo mês, vendendo ou não (MEI, internet). Variável: só existe porque vendeu ou produziu (entrega, Uber, embalagem avulsa).</small></div>` : ''}
      <label class="campo"><span>Descrição</span><input data-r="descricao" value="${esc(r.descricao)}" placeholder="opcional"></label>
      <label class="campo" style="margin-bottom:0"><span>Data</span><input type="date" data-r="data" value="${esc(r.data)}"></label>
    </div>
    <div class="botoes"><button class="btn btn-primario btn-bloco" data-acao="salvar-lanc">Salvar</button>
    ${original ? `<button class="btn btn-perigo btn-bloco" data-acao="apagar-lanc" data-id="${original.id}">Apagar</button>` : ''}</div>`,
  };
};

// ---------------------------------------------------------------- conta e nuvem
TELAS.conta = () => {
  const nv = Nuvem.estado();
  if (!nv.configurada) {
    return { titulo: 'Minha conta', voltar: '#/mais', html: `<div class="card"><h3>Nuvem ainda não ligada</h3><p class="mudo">Por enquanto os dados ficam guardados só neste aparelho. Faça backups em Mais › Planilha Excel e backup.</p></div>` };
  }
  if (nv.logado) {
    const quando = nv.ultimaSync ? new Date(nv.ultimaSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'ainda não';
    const pend = Nuvem.contarPendentes();
    rascunho('conta-logada', () => ({ convite: '' }));
    return {
      titulo: 'Minha conta',
      voltar: E.config.iniciado ? '#/mais' : '#/',
      html: `
      <div class="card destaque">
        <div class="rotulo">Conectada como</div>
        <div class="valor-medio" style="word-break:break-all">${esc(nv.email)}</div>
        <p style="margin:10px 0 0">${nv.erro && nv.online ? `<span class="negativo"><b>Erro ao sincronizar:</b> ${esc(nv.erro)}</span>` : !nv.online ? `<b>Sem internet.</b> ${pend ? `${pend} alteração(ões) esperando` : 'Tudo salvo neste aparelho'}; sobe sozinho quando a internet voltar.` : pend ? `${pend} alteração(ões) subindo…` : '<span class="positivo"><b>Tudo guardado na nuvem.</b></span>'}</p>
        <p class="pequeno mudo" style="margin:6px 0 0">Última sincronização: ${quando}</p>
      </div>
      ${nv.empresa ? `<a class="card item" href="#/pessoas" style="text-decoration:none;color:inherit;display:flex">
        <span class="avatar" style="font-size:0">${ICONES.cliente.replace('<svg', '<svg width="20" height="20"')}</span>
        <div class="meio"><div class="tit">${esc(E.config.empresa)}</div><div class="sub">Você é: ${NOME_PAPEL[nv.papel] || nv.papel} · ${gestao() ? 'convidar e ver quem tem acesso' : 'ver quem tem acesso'}</div></div><span class="seta">›</span></a>` : ''}
      ${empresasHTML()}
      <div class="card"><p class="mudo" style="margin:0">Use a mesma conta no celular, no tablet ou no computador: tudo aparece igual nos aparelhos. Se perder o celular, é só entrar de novo em outro.</p></div>
      <details class="card"><summary><b>Recebi um código de convite</b></summary>
        <p class="mudo pequeno">Alguém te chamou para ajudar na empresa dela? Coloque o código de 6 letras.</p>
        <label class="campo"><span>Código</span><input data-r="convite" value="${esc((ui.r && ui.r.convite) || '')}" autocapitalize="characters" placeholder="ABC123"></label>
        <button class="btn btn-escuro btn-bloco" data-acao="usar-convite">Entrar na equipe</button>
      </details>
      <div class="botoes">
        <button class="btn btn-primario btn-bloco" data-acao="sincronizar">Sincronizar agora</button>
        <button class="btn btn-perigo btn-bloco" data-acao="sair-conta">Sair da conta neste aparelho</button>
      </div>`,
    };
  }
  const r = rascunho('conta', () => ({ modo: ui.contaModo || 'entrar', email: '', senha: '', convite: Nuvem.conviteGuardado() || '' }));
  ui.contaModo = null;
  const criar = r.modo === 'criar';
  if (ui.google === undefined) { ui.google = false; Nuvem.googleLigado().then((v) => { ui.google = v; if (v && rotaAtual().nome === 'conta') rerender(); }); }
  return {
    titulo: criar ? 'Criar conta' : 'Entrar',
    voltar: E.config.iniciado ? '#/mais' : '#/',
    html: `
    <div class="segmento"><a href="#" data-acao="modo-conta" data-v="entrar" class="${!criar ? 'on' : ''}">Já tenho conta</a><a href="#" data-acao="modo-conta" data-v="criar" class="${criar ? 'on' : ''}">Criar conta</a></div>
    <div class="card">
      <p class="mudo" style="margin:0 0 14px">${criar ? 'Crie sua conta com seu e-mail e uma senha. Seus dados ficam guardados na nuvem e você pode usar em qualquer aparelho.' : 'Entre com o e-mail e a senha da sua conta.'}</p>
      <label class="campo"><span>E-mail</span><input type="email" inputmode="email" autocomplete="email" data-r="email" value="${esc(r.email)}" placeholder="seuemail@gmail.com"></label>
      <label class="campo"><span>Senha</span><input type="password" autocomplete="${criar ? 'new-password' : 'current-password'}" data-r="senha" value="${esc(r.senha)}" placeholder="${criar ? 'mínimo 6 caracteres' : ''}"></label>
      <button class="btn btn-primario btn-bloco" data-acao="${criar ? 'criar-conta' : 'entrar'}">${criar ? 'Criar minha conta' : 'Entrar'}</button>
      ${!criar ? '<button class="btn btn-claro btn-bloco" style="margin-top:10px" data-acao="esqueci-senha">Esqueci a senha</button>' : ''}
      ${ui.google ? `<div class="ou"><span>ou</span></div>
      <button class="btn btn-google btn-bloco" data-acao="entrar-google"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Entrar com o Google</button>
      <p class="pequeno mudo centro" style="margin:8px 0 0">Sem senha para lembrar: usa a conta Google do celular.</p>` : ''}
    </div>
    <details class="card" ${r.convite ? 'open' : ''}><summary><b>Recebi um código de convite</b></summary>
      <p class="mudo pequeno">Se alguém te chamou para ajudar na empresa dela, coloque o código aqui antes de entrar ou criar a conta.</p>
      <label class="campo" style="margin-bottom:0"><span>Código</span><input data-r="convite" value="${esc(r.convite)}" autocapitalize="characters" placeholder="ABC123"></label>
    </details>
    ${E.config.exemplo ? '<p class="pequeno mudo centro">Os dados de exemplo não vão para a conta: ao entrar, o app começa com os seus dados de verdade.</p>' : ''}`,
  };
};

TELAS['nova-senha'] = () => {
  if (!Nuvem.logado()) { setTimeout(() => vai('#/conta'), 0); return { titulo: 'Nova senha', html: '' }; }
  const r = rascunho('nova-senha', () => ({ senha: '' }));
  return {
    titulo: 'Criar nova senha',
    html: `
    <div class="card">
      <p class="mudo" style="margin:0 0 14px">Conta <b>${esc(Nuvem.email())}</b>. Escolha a senha nova (mínimo 6 letras ou números) e anote num lugar seguro.</p>
      <p class="pequeno mudo" style="margin:0 0 14px">No iPhone, este link abre no Safari. Depois de salvar, abra o app pelo ícone da tela de início e entre com a senha nova.</p>
      <label class="campo"><span>Senha nova</span><input type="password" autocomplete="new-password" data-r="senha" value="${esc(r.senha)}" placeholder="mínimo 6 caracteres"></label>
      <button class="btn btn-primario btn-bloco" data-acao="salvar-nova-senha">Salvar senha nova</button>
    </div>`,
  };
};

/** Aparelho acabou de entrar numa conta: descarta o exemplo (nunca sobe) e recomeça o controle de sincronização. */
async function prepararConta() {
  if (E.config.exemplo) { // exemplo não sobe para a nuvem
    const cfg = { ...C.estadoVazio().config, empresa: E.config.empresa, dona: E.config.dona, logo: E.config.logo };
    E = C.estadoVazio();
    E.config = cfg;
  }
  E.config.iniciado = true;
  Nuvem.recomecarControle();
  limparRascunho();
  try {
    const emp = await Nuvem.prepararEmpresa(E.config.empresa);
    if (emp.entrouPorConvite) { // entrou na empresa de outra pessoa: o que estava neste aparelho não vai junto
      E = C.estadoVazio();
      E.config.iniciado = true;
      ui.avisoEquipe = `Você entrou na equipe de ${emp.nome} como ${NOME_PAPEL[emp.papel] || emp.papel}.`;
    }
  } catch (e) { ui.avisoEquipe = e.message; }
  await DB.salvar(E);
}

async function depoisDeEntrar(msg) {
  await prepararConta();
  toast('Sincronizando…');
  await Nuvem.sincronizar();
  E = C.normalizar(E);
  await DB.salvar(E);
  toast(ui.avisoEquipe || msg, ui.avisoEquipe ? 6000 : 2600);
  ui.avisoEquipe = null;
  vai('#/inicio');
  render();
}

/** Troca a empresa usada neste aparelho (convite aceito com a conta já aberta, ou escolha na lista). */
async function trocarEmpresa(linha, msg) {
  await Nuvem.sincronizar(); // manda o que falta da empresa atual
  Nuvem.trocarEmpresa(linha);
  E = C.estadoVazio();
  E.config.iniciado = true;
  await DB.salvar(E);
  toast('Baixando os dados…');
  await Nuvem.sincronizar();
  E = C.normalizar(E);
  await DB.salvar(E);
  ui.empresas = null;
  toast(msg || `Agora você está na ${linha.nome}.`, 5000);
  vai('#/inicio');
  render();
}

function empresasHTML() {
  if (ui.empresas === undefined || ui.empresas === null) {
    ui.empresas = [];
    Nuvem.listarEmpresas().then((l) => { ui.empresas = l; if (l.length > 1 && rotaAtual().nome === 'conta') rerender(); }).catch(() => {});
  }
  if (ui.empresas.length < 2) return '';
  const atual = Nuvem.empresa();
  return `<div class="card"><h3>Suas empresas</h3><p class="pequeno mudo" style="margin-top:-4px">Você faz parte de mais de uma. Toque para trocar.</p>
    ${ui.empresas.map((x) => `<button class="btn ${atual && x.empresa_id === atual.id ? 'btn-escuro' : 'btn-claro'} btn-bloco" style="margin-top:8px" data-acao="trocar-empresa" data-id="${x.empresa_id}">${esc(x.nome)} · ${NOME_PAPEL[x.papel] || x.papel}</button>`).join('')}</div>`;
}

// ---------------------------------------------------------------- pessoas com acesso (equipe)
TELAS.pessoas = () => {
  if (!Nuvem.logado()) { setTimeout(() => vai('#/conta'), 0); return { titulo: 'Pessoas', html: '' }; }
  if (!ui.equipe) {
    ui.equipe = { carregando: true };
    Nuvem.equipe().then((d) => { ui.equipe = d; if (rotaAtual().nome === 'pessoas') rerender(); })
      .catch((e) => { ui.equipe = { erro: e.message }; if (rotaAtual().nome === 'pessoas') rerender(); });
  }
  const q = ui.equipe;
  const eu = Nuvem.userId();
  const g = gestao();
  const base = location.origin + location.pathname;
  let corpo;
  if (q.carregando) corpo = '<div class="card"><p class="mudo" style="margin:0">Carregando…</p></div>';
  else if (q.erro) corpo = `<div class="card"><p class="negativo" style="margin:0">${esc(q.erro)}</p><button class="btn btn-claro btn-bloco" style="margin-top:10px" data-acao="recarregar-equipe">Tentar de novo</button></div>`;
  else {
    corpo = `<div class="card" style="padding:4px 14px">${q.membros.map((m) => `
      <div class="item" style="align-items:flex-start">
        <span class="avatar">${esc((m.email || '?').charAt(0).toUpperCase())}</span>
        <div class="meio"><div class="tit" style="word-break:break-all">${esc(m.email || 'sem e-mail')}${m.user_id === eu ? ' <small class="mudo">(você)</small>' : ''}</div>
          <div class="sub">${NOME_PAPEL[m.papel] || m.papel}</div>
          ${g && m.papel !== 'dono' && m.user_id !== eu ? `<div class="lado" style="margin-top:8px;gap:8px">
            <button class="btn btn-claro btn-peq" data-acao="mudar-papel" data-u="${m.user_id}" data-v="${m.papel === 'master' ? 'ajudante' : 'master'}">${m.papel === 'master' ? 'Virar ajudante' : 'Virar master'}</button>
            <button class="btn btn-perigo btn-peq" data-acao="remover-membro" data-u="${m.user_id}" data-email="${esc(m.email || '')}">Tirar acesso</button></div>` : ''}
        </div></div>`).join('')}</div>`;
    if (g) {
      corpo += `<div class="card"><h3>Convidar alguém</h3>
        <p class="mudo pequeno" style="margin-top:-4px"><b>Master</b> faz tudo, como você (menos tirar a dona).<br><b>Ajudante</b> cadastra produtos, materiais, compras, produção e vendas, mas <b>não vê</b> lucro, caixa e despesas, <b>não muda</b> configurações e <b>não apaga</b> nada.</p>
        <div class="lado" style="gap:8px"><button class="btn btn-primario btn-bloco" data-acao="convidar" data-v="ajudante">Convidar ajudante</button>
        <button class="btn btn-escuro btn-bloco" data-acao="convidar" data-v="master">Convidar master</button></div></div>`;
      if (q.convites.length) {
        corpo += `<div class="card"><h3>Convites esperando</h3>${q.convites.map((c) => {
          const link = `${base}#/convite/${c.codigo}`;
          const zap = `https://wa.me/?text=${encodeURIComponent(`Oi! Te convidei para ajudar na ${E.config.empresa} pelo app. Abra o link, crie sua conta (ou entre com o Google) e pronto:\n${link}\n\nSe pedir, o código é ${c.codigo}.`)}`;
          return `<div style="border-top:1px solid var(--linha);padding:10px 0">
            <div class="lado" style="align-items:center;justify-content:space-between"><div><span class="codigo-convite">${c.codigo}</span> <span class="pequeno mudo">${c.papel === 'master' ? 'master' : 'ajudante'} · vale até ${new Date(c.expira_em).toLocaleDateString('pt-BR')}</span></div></div>
            <div class="lado" style="gap:8px;margin-top:8px"><a class="btn btn-primario btn-peq" href="${zap}" target="_blank" rel="noopener">Mandar no WhatsApp</a>
            <button class="btn btn-claro btn-peq" data-acao="copiar" data-v="${esc(link)}">Copiar link</button>
            <button class="btn btn-claro btn-peq" data-acao="cancelar-convite" data-v="${c.codigo}">Cancelar</button></div></div>`;
        }).join('')}</div>`;
      }
    }
    if (!g || Nuvem.papel() !== 'dono') corpo += `<button class="btn btn-perigo btn-bloco" data-acao="sair-equipe">Sair desta equipe</button>`;
  }
  return { titulo: 'Pessoas com acesso', voltar: '#/conta', html: corpo };
};

/** Link de convite (#/convite/ABC123): guarda o código e leva para criar a conta (ou entra direto, se já tem conta). */
TELAS.convite = (cod) => {
  setTimeout(async () => {
    const c = String(cod || '').trim().toUpperCase();
    if (!c) { vai('#/inicio'); return; }
    if (!Nuvem.logado()) {
      Nuvem.guardarConvite(c);
      if (E.config.exemplo || !E.config.iniciado) { E.config.iniciado = true; await DB.salvar(E); }
      ui.contaModo = 'criar';
      toast('Você recebeu um convite! Crie sua conta (ou entre) para fazer parte da equipe.', 6000);
      vai('#/conta');
      return;
    }
    await usarConvite(c);
  }, 0);
  return { titulo: 'Convite', html: '<div class="card"><p class="mudo" style="margin:0">Abrindo o convite…</p></div>' };
};

async function usarConvite(c) {
  if (!(await confirmar('Entrar nesta equipe?', 'Você vai passar a ver os dados da empresa que te convidou. Os dados da empresa atual continuam guardados na nuvem e você pode voltar para ela em Minha conta.', 'Entrar', false))) { vai('#/conta'); return; }
  try {
    const l = await Nuvem.aceitarConvite(c);
    await trocarEmpresa(l, `Você entrou na equipe de ${l.nome} como ${NOME_PAPEL[l.papel] || l.papel}.`);
  } catch (e) { toast(e.message, 5000); vai('#/conta'); }
}

// ---------------------------------------------------------------- custos fixos
TELAS.fixos = () => {
  const r = rascunho('fixos', () => ({ nome: '', valor: '', categoria: 'Internet / celular' }));
  const total = E.custosFixos.reduce((s, c) => s + c.valor, 0);
  const pe = C.pontoEquilibrio(E);
  const pend = C.fixosPendentes(E);
  const nomeMes = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  const res = C.resumo(E, C.periodo('mes').ini, C.periodo('mes').fim);
  return {
    titulo: 'Custos fixos',
    voltar: '#/mais',
    html: `
    <div class="card destaque">
      <div class="rotulo">Custos fixos por mês</div>
      <div class="valor-grande">${brl(total)}</div>
      ${pe.valor ? `<p style="margin:6px 0 0">Para pagar isso, precisa vender <b>${brl(pe.valor)}</b> por mês${pe.vendasEstimadas ? ` (umas ${pe.vendasEstimadas} vendas)` : ''}.</p>
      <p class="pequeno mudo" style="margin:6px 0 0">Conta: de cada R$ 100 vendidos, sobram ${brl(pe.mc * 100)} depois dos custos variáveis (material, maquininha, entrega)${pe.fonte === 'produtos' ? ', pela margem dos seus produtos' : ' nos últimos 90 dias'}. ${brl(pe.fixos)} ÷ ${C.pct(pe.mc)} = ${brl(pe.valor)}.</p>` : ''}
    </div>
    ${pend.length ? `<button class="btn btn-primario btn-bloco" data-acao="lancar-fixos" style="margin-bottom:14px">Lançar os ${pend.length} fixo(s) de ${nomeMes} (${brl(pend.reduce((s, c) => s + c.valor, 0))})</button>` : E.custosFixos.length ? `<div class="alerta verde"><div>Todos os custos fixos de ${nomeMes} já foram lançados.</div></div>` : ''}
    <div class="card">
      <h3>Fixo x variável</h3>
      <p class="mudo pequeno" style="margin:0 0 6px"><b>Fixo</b>: paga todo mês, vendendo ou não (MEI, internet, Canva, aluguel).</p>
      <p class="mudo pequeno" style="margin:0"><b>Variável</b>: só existe porque vendeu ou produziu. O material já entra sozinho pela receita de cada produto; a taxa da maquininha também. Entrega, Uber e embalagem avulsa você lança como despesa variável.</p>
      <table class="conta" style="margin-top:10px">
        <tr><td>Variáveis deste mês (material + maquininha + despesas variáveis)</td><td>${brl(res.cmv + res.taxas + res.impostos + res.despesasVariaveis)}</td></tr>
        <tr><td>Fixos lançados este mês</td><td>${brl(res.despesasFixas)}</td></tr>
      </table>
    </div>
    <div class="card" style="padding:4px 14px">
      ${E.custosFixos.length ? E.custosFixos.map((c) => `<div class="item"><div class="meio"><div class="tit">${esc(c.nome)}</div><div class="sub">${esc(c.categoria)}${pend.includes(c) ? ' · <span style="color:var(--ambar)">não lançado este mês</span>' : ''}</div></div><div class="dir"><b>${brl(c.valor)}</b></div><button class="btn btn-perigo btn-peq" data-acao="apagar-fixo" data-id="${c.id}" aria-label="apagar">×</button></div>`).join('') : '<p class="mudo">Nenhum custo fixo cadastrado.</p>'}
    </div>
    <div class="card">
      <h3>Adicionar custo fixo</h3>
      <label class="campo"><span>O que é</span><input data-r="nome" value="${esc(r.nome)}" placeholder="Ex.: Guia do MEI, internet, Canva"></label>
      <div class="lado">
        <label class="campo"><span>Valor por mês</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="valor" value="${esc(r.valor)}" placeholder="0,00"></span></label>
        <div>${campoLista('Tipo', 'categoria', E.config.categoriasDespesa, r, 'Ex.: Gás')}</div>
      </div>
      <button class="btn btn-escuro btn-bloco" data-acao="salvar-fixo">Adicionar</button>
    </div>`,
  };
};

// ---------------------------------------------------------------- calculadora
TELAS.calculadora = () => {
  const r = rascunho('calc', () => ({ insumoId: E.insumos.find((i) => i.categoria === 'Essência')?.id || E.insumos[0]?.id || '', qtd: '1', un: '', produtoId: E.produtos[0]?.id || '', n: '10', custo: '' }));
  const ins = porId(E.insumos, r.insumoId);
  const unidade = ins ? ins.unidade : 'ml';
  if (!r.un || !unidadesDe(unidade).includes(r.un)) r.un = C.UNIDADES[unidade].grande || 'un';
  ui.vivo = () => {
    const a = $('#calc-rende');
    if (a) {
      const lista = r.insumoId ? C.rendimentoInsumo(E, r.insumoId, paraBase(r.qtd, r.un)) : [];
      a.innerHTML = !r.insumoId ? '' : lista.length
        ? `<div class="card" style="padding:4px 14px;margin:0">${lista.map((x) => `<div class="item"><div class="meio"><div class="tit">${esc(x.produto.nome)}</div><div class="sub">usa ${C.numero(x.porUnidade, 2)} ${unidade} por unidade</div></div><div class="dir"><b class="valor-medio">${C.numero(x.unidades, 0)}</b><br><small class="mudo">unidades</small></div></div>`).join('')}</div>`
        : '<p class="mudo">Nenhum produto usa esse material na receita.</p>';
    }
    const b = $('#calc-lote');
    if (b) b.innerHTML = r.produtoId && num(r.n) > 0 ? htmlSimulacao(C.simularLote(E, r.produtoId, num(r.n))) : '';
    const c = $('#calc-preco');
    if (c) {
      const cu = num(r.custo);
      c.innerHTML = cu > 0 ? `<table class="tabela"><tr><th>Multiplicar por</th><th class="n">Preço</th><th class="n">Lucro</th><th class="n">Margem</th></tr>
        ${[2, 2.5, 3, 3.5, 4].map((m) => `<tr><td>${C.numero(m)}×</td><td class="n"><b>${brl(cu * m)}</b></td><td class="n">${brl(cu * m - cu)}</td><td class="n">${C.pct((m - 1) / m)}</td></tr>`).join('')}</table>
        <p class="pequeno mudo">Perfumaria artesanal costuma trabalhar entre 3× e 4× o custo, para cobrir taxa, anúncio, perdas e o seu tempo.</p>` : '';
    }
  };
  setTimeout(() => ui.vivo && ui.vivo(), 0);
  return {
    titulo: 'Calculadora',
    voltar: '#/mais',
    html: `
    <div class="card">
      <h3>Quanto rende?</h3>
      <p class="dica" style="margin:-4px 0 12px">Ex.: “1 litro dessa essência faz quantos perfumes? E quantas velas?”</p>
      ${E.insumos.length ? `<label class="campo"><span>Material</span><select data-r="insumoId" data-rerender="1">${E.insumos.map((i) => `<option value="${i.id}" ${i.id === r.insumoId ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}</select></label>
      <div class="lado"><label class="campo"><span>Quantidade</span><input inputmode="decimal" data-r="qtd" value="${esc(r.qtd)}"></label><label class="campo estreito"><span>&nbsp;</span><select data-r="un">${opcoesUnidade(unidade, r.un)}</select></label></div>
      <div id="calc-rende"></div>` : '<p class="mudo">Cadastre materiais e receitas para usar.</p>'}
    </div>
    <div class="card">
      <h3>Simular produção</h3>
      <p class="dica" style="margin:-4px 0 12px">Quanto vou gastar para fazer X unidades? Tenho material?</p>
      ${E.produtos.length ? `<div class="lado"><label class="campo"><span>Produto</span><select data-r="produtoId">${E.produtos.map((p) => `<option value="${p.id}" ${p.id === r.produtoId ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>
      <label class="campo estreito"><span>Unidades</span><input inputmode="numeric" data-r="n" value="${esc(r.n)}"></label></div>
      <div id="calc-lote"></div>` : '<p class="mudo">Cadastre produtos para usar.</p>'}
    </div>
    <div class="card">
      <h3>Quanto cobrar?</h3>
      <label class="campo"><span>Quanto custa para fazer 1 unidade</span><span class="prefixo" data-p="R$"><input inputmode="decimal" data-r="custo" value="${esc(r.custo)}" placeholder="0,00"></span></label>
      <div id="calc-preco"></div>
    </div>`,
  };
};

// ---------------------------------------------------------------- mais
TELAS.mais = () => ({
  titulo: 'Mais',
  html: `
  <div class="card" style="padding:4px 14px">
    ${[
    ['#/conta', 'salario', 'Minha conta (nuvem)', Nuvem.logado() ? `${esc(Nuvem.email())} · ${Nuvem.estado().erro ? 'erro ao sincronizar' : 'sincronizado'}` : Nuvem.configurada() ? 'Entre para guardar tudo na nuvem' : 'Dados só neste aparelho'],
    ...(Nuvem.logado() ? [['#/pessoas', 'cliente', 'Pessoas com acesso', gestao() ? 'Convidar filho, ajudante…' : `Você é ${(NOME_PAPEL[Nuvem.papel()] || '').toLowerCase()}`]] : []),
    ['#/clientes', 'cliente', 'Clientes', `${E.clientes.length} cadastro${E.clientes.length === 1 ? '' : 's'}`],
    ['#/caixa', 'caixa', 'Caixa', `Saldo ${brl(C.saldoCaixa(E))}`],
    ['#/fixos', 'despesa', 'Custos fixos e meta do mês', E.custosFixos.length ? `${brl(E.custosFixos.reduce((s, c) => s + c.valor, 0))} por mês` : 'Quanto preciso vender para pagar as contas'],
    ['#/calculadora', 'calc', 'Calculadora', 'Rendimento, produção e preço'],
    ['#/produtos/materiais', 'compra', 'Materiais', 'Essências, frascos, embalagens'],
    ['#/dados', 'despesa', 'Planilha Excel e backup', 'Exportar, salvar cópia, restaurar'],
    ['#/config', 'menu', 'Configurações', 'Taxas, % do salário, logo, listas'],
    ['#/ajuda', 'inicio', 'Instalar no iPhone e ajuda', 'Passo a passo e glossário'],
  ].filter(([h]) => gestao() || !TELAS_GESTAO.includes(h.slice(2).split('/')[0])).map(([h, ic, t, s]) => `<a class="item" href="${h}"><span class="avatar" style="font-size:0">${ICONES[ic].replace('<svg', '<svg width="20" height="20"')}</span><div class="meio"><div class="tit">${t}</div><div class="sub">${s}</div></div><span class="seta">›</span></a>`).join('')}
  </div>
  <p class="centro pequeno mudo">${esc(E.config.empresa)}</p>`,
});

// ---------------------------------------------------------------- configurações
TELAS.config = () => {
  const r = rascunho('config', () => ({ ...E.config, linhasTxt: E.config.linhas.join('\n'), catInsTxt: E.config.categoriasInsumo.join('\n'), catDespTxt: E.config.categoriasDespesa.join('\n'), taxaCredito: inNum(E.config.taxaCredito), taxaDebito: inNum(E.config.taxaDebito), taxaParcelado: inNum(E.config.taxaParcelado), taxaPix: inNum(E.config.taxaPix), impostoPct: inNum(E.config.impostoPct), proLaborePct: inNum(E.config.proLaborePct), markup: inNum(E.config.markup) }));
  return {
    titulo: 'Configurações',
    voltar: '#/mais',
    html: `
    <div class="card">
      <h3>Marca</h3>
      <div class="lado" style="align-items:center;margin-bottom:14px">${logoHTML(64).replace('<img', '<img style="border-radius:50%;flex:0 0 64px"')}
        <div><label class="btn btn-claro btn-peq">Trocar logo<input type="file" accept="image/*" data-acao-arquivo="logo" hidden></label>
        ${E.config.logo ? '<button class="btn btn-claro btn-peq" data-acao="logo-padrao">Usar o padrão</button>' : ''}</div></div>
      <label class="campo"><span>Nome da empresa</span><input data-r="empresa" value="${esc(r.empresa)}"></label>
      <label class="campo" style="margin-bottom:0"><span>Seu nome</span><input data-r="dona" value="${esc(r.dona)}"></label>
    </div>
    <div class="card">
      <h3>Divisão do lucro</h3>
      <label class="campo"><span>Quanto do lucro vira seu salário (%)</span><input inputmode="decimal" data-r="proLaborePct" value="${esc(r.proLaborePct)}"><small>O resto fica na empresa para comprar material e crescer. Começando, 40% a 50% é um bom número.</small></label>
      <label class="campo" style="margin-bottom:0"><span>Preço sugerido = custo vezes</span><input inputmode="decimal" data-r="markup" value="${esc(r.markup)}"><small>Usado para sugerir preço no cadastro do produto.</small></label>
    </div>
    <div class="card">
      <h3>Taxas e impostos</h3>
      <div class="lado"><label class="campo"><span>Crédito (%)</span><input inputmode="decimal" data-r="taxaCredito" value="${esc(r.taxaCredito)}"></label>
      <label class="campo"><span>Débito (%)</span><input inputmode="decimal" data-r="taxaDebito" value="${esc(r.taxaDebito)}"></label></div>
      <div class="lado"><label class="campo"><span>Parcelado (%)</span><input inputmode="decimal" data-r="taxaParcelado" value="${esc(r.taxaParcelado)}"></label>
      <label class="campo"><span>Pix (%)</span><input inputmode="decimal" data-r="taxaPix" value="${esc(r.taxaPix)}" placeholder="0"></label></div>
      <small class="dica" style="margin:-6px 0 12px">Veja no app da sua maquininha quanto ela cobra. No parcelado, use a taxa do número de parcelas que você mais faz (ex.: 3×).</small>
      <label class="campo" style="margin-bottom:0"><span>Imposto sobre a venda (%)</span><input inputmode="decimal" data-r="impostoPct" value="${esc(r.impostoPct)}" placeholder="0"><small>Se for MEI, deixe 0 e lance a guia mensal (DAS) como despesa “Imposto / MEI”.</small></label>
    </div>
    <div class="card">
      <h3>Listas que você pode mudar</h3>
      <p class="dica" style="margin:-4px 0 12px">Um item por linha. Tirar um item da lista não apaga nada que já foi cadastrado com ele.</p>
      <label class="campo"><span>Linhas de produto</span><textarea data-r="linhasTxt" rows="7">${esc(r.linhasTxt)}</textarea></label>
      <label class="campo"><span>Tipos de material</span><textarea data-r="catInsTxt" rows="7">${esc(r.catInsTxt)}</textarea></label>
      <label class="campo" style="margin-bottom:0"><span>Tipos de despesa</span><textarea data-r="catDespTxt" rows="7">${esc(r.catDespTxt)}</textarea><small>MEI, aluguel, internet e assinaturas já vêm como custo fixo; tipos novos vêm como variável (dá para trocar em cada despesa).</small></label>
    </div>
    <button class="btn btn-primario btn-bloco" data-acao="salvar-config">Salvar</button>`,
  };
};

// ---------------------------------------------------------------- dados (Excel e backup)
TELAS.dados = () => {
  const ult = E.config.ultimoBackup ? new Date(E.config.ultimoBackup).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca';
  return {
    titulo: 'Planilha e backup',
    voltar: '#/mais',
    html: `
    <div class="card">
      <h3>Planilha Excel</h3>
      <p class="mudo">Tudo em um arquivo: resumo por mês, lucro por produto, vendas, itens, produtos com custo, materiais, compras, produção, extrato do caixa e clientes.</p>
      <button class="btn btn-primario btn-bloco" data-acao="excel">Gerar planilha Excel</button>
    </div>
    <div class="card">
      <h3>Backup (cópia de segurança)</h3>
      <p class="mudo">Os dados ficam só neste celular. Faça uma cópia toda semana e guarde no WhatsApp (mande para você mesma), no e-mail ou no iCloud Drive. Último backup: <b>${ult}</b>.</p>
      <div class="botoes">
        <button class="btn btn-escuro btn-bloco" data-acao="backup">Fazer backup agora</button>
        <label class="btn btn-claro btn-bloco">Restaurar um backup<input type="file" accept=".json,application/json" data-acao-arquivo="restaurar" hidden></label>
      </div>
    </div>
    <div class="card">
      <h3>Recomeçar</h3>
      <div class="botoes">
        <button class="btn btn-claro btn-bloco" data-acao="carregar-exemplo">Carregar dados de exemplo</button>
        <button class="btn btn-perigo btn-bloco" data-acao="apagar-tudo">Apagar tudo e começar do zero</button>
      </div>
    </div>`,
  };
};

// ---------------------------------------------------------------- ajuda
TELAS.ajuda = () => ({
  titulo: 'Ajuda',
  voltar: '#/mais',
  html: `
  <div class="card">
    <h3>Colocar o app na tela do iPhone</h3>
    <ol class="passo-a-passo">
      <li>Abra o link do app no <b>Safari</b> (tem que ser o Safari).</li>
      <li>Toque no botão <b>Compartilhar</b> (o quadradinho com a seta para cima).</li>
      <li>Role e toque em <b>Adicionar à Tela de Início</b>.</li>
      <li>Toque em <b>Adicionar</b>. Pronto: o ícone da Maison aparece junto com os outros apps.</li>
    </ol>
    <p class="pequeno mudo">Depois de instalado, ele funciona até sem internet. Sempre abra pelo ícone, não pelo Safari.</p>
  </div>
  <div class="card">
    <h3>No Android (Samsung, Motorola…)</h3>
    <ol class="passo-a-passo">
      <li>Abra o link do app no <b>Chrome</b>.</li>
      <li>Toque nos <b>três pontinhos</b> (canto de cima, à direita).</li>
      <li>Toque em <b>Instalar app</b> (ou “Adicionar à tela inicial”) e confirme.</li>
    </ol>
    <p class="pequeno mudo">No iPad e no computador também funciona. Entrando com a mesma conta, aparecem os mesmos dados em todos.</p>
  </div>
  <div class="card">
    <h3>O dia a dia em 4 botões</h3>
    <ol class="passo-a-passo">
      <li><b>Comprei material</b>: toda vez que comprar essência, frasco, caixinha, fita, cola…</li>
      <li><b>Produzi</b>: quando fizer um lote. O app tira o material do estoque.</li>
      <li><b>Nova venda</b> (botão + dourado): quem comprou, o quê e como pagou.</li>
      <li><b>Paguei despesa</b> / <b>Tirei salário</b>: o resto do dinheiro que entra e sai.</li>
    </ol>
  </div>
  <div class="card">
    <h3>Palavrinhas do app</h3>
    <dl class="glossario">
      <dt>Lucro</dt><dd>O que sobrou das vendas depois de pagar o custo dos produtos, as taxas e as despesas. É o que a empresa ganhou de verdade.</dd>
      <dt>Caixa</dt><dd>O dinheiro que a empresa tem agora. É diferente do lucro: se você comprou muito material, o caixa cai, mas o lucro não (o material ainda vai virar venda).</dd>
      <dt>Custo do produto</dt><dd>Quanto de essência, álcool, frasco, rótulo, caixinha… vai em 1 unidade, pelo preço que você pagou.</dd>
      <dt>Margem</dt><dd>Quanto de cada R$ 100 vendidos vira lucro. Margem de 60% = R$ 60 de lucro a cada R$ 100.</dd>
      <dt>Pró-labore (salário)</dt><dd>A parte do lucro que você tira para você. O resto fica para a empresa crescer.</dd>
      <dt>Aporte</dt><dd>Dinheiro do seu bolso que você coloca na empresa.</dd>
      <dt>Fiado / a receber</dt><dd>Venda feita, mas o dinheiro ainda não entrou.</dd>
      <dt>Custo fixo</dt><dd>O que você paga todo mês, vendendo ou não: MEI, internet, assinaturas, aluguel.</dd>
      <dt>Custo variável</dt><dd>O que só existe porque vendeu ou produziu: essência, frasco, taxa da maquininha, entrega.</dd>
      <dt>Meta do mês (ponto de equilíbrio)</dt><dd>Quanto precisa vender no mês para pagar os custos fixos. Abaixo disso, prejuízo; acima, lucro.</dd>
      <dt>Lote</dt><dd>Uma leva de produção: tudo que você mistura de uma vez.</dd>
    </dl>
  </div>`,
});

// ======================================================================= roteador e render

function rotaAtual() {
  const h = location.hash.replace(/^#\/?/, '');
  const [nome, ...resto] = h.split('/');
  return { nome: nome || 'inicio', arg: resto.join('/') || undefined };
}

const ABA_DA_TELA = { inicio: 'inicio', vendas: 'vendas', venda: 'vendas', vender: 'vender', produtos: 'produtos', produto: 'produtos', insumo: 'produtos', compra: 'produtos', producao: 'produtos', ajuste: 'produtos' };

function render() {
  ui.renderizando = true;
  try { renderAgora(); } finally { ui.renderizando = false; }
}

function renderAgora() {
  let { nome, arg } = rotaAtual();
  const novo = !E.config.iniciado;
  if (novo && nome !== 'conta' && nome !== 'convite') nome = 'boasvindas';
  document.body.classList.toggle('ajudante', !gestao());
  if (!gestao() && TELAS_GESTAO.includes(nome)) { nome = 'inicio'; setTimeout(() => toast('Essa parte é só da dona ou de quem é master.'), 0); }
  const fn = TELAS[nome] || TELAS.inicio;
  ui.vivo = null;
  const t = fn(arg);
  const topo = $('#topo');
  if (t.semTopo) topo.innerHTML = '';
  else if (novo) topo.innerHTML = `<div class="topo-in"><a class="btn-voltar" href="#/" aria-label="voltar">‹</a><h1>${esc(t.titulo || '')}</h1></div>`;
  else if (t.voltar) topo.innerHTML = `<div class="topo-in"><a class="btn-voltar" href="${t.voltar}" aria-label="voltar">‹</a><h1>${esc(t.titulo || '')}</h1></div>`;
  else topo.innerHTML = `<div class="topo-in"><a class="marca" href="#/inicio">${logoHTML()}<span class="nome">${esc(E.config.empresa.replace(/ Fernandes$/, ''))}<small>${nome === 'inicio' ? 'gestão' : esc(t.titulo || '')}</small></span></a></div>`;
  const tela = $('#tela');
  tela.className = t.comBarra ? 'com-barra' : '';
  tela.innerHTML = t.html;
  const aba = ABA_DA_TELA[nome] || 'mais';
  $('#abas').style.display = novo ? 'none' : '';
  $('#abas').innerHTML = novo ? '' : `<div class="abas-in">
    <a class="aba ${aba === 'inicio' ? 'ativa' : ''}" href="#/inicio">${ICONES.inicio}Início</a>
    <a class="aba ${aba === 'vendas' ? 'ativa' : ''}" href="#/vendas">${ICONES.vendas}Vendas</a>
    <a class="aba-mais" href="#/vender" aria-label="Nova venda">${ICONES.mais}</a>
    <a class="aba ${aba === 'produtos' ? 'ativa' : ''}" href="#/produtos">${ICONES.produtos}Produtos</a>
    <a class="aba ${aba === 'mais' ? 'ativa' : ''}" href="#/mais">${ICONES.menu}Mais</a></div>`;
  document.title = `${t.titulo ? t.titulo + ' · ' : ''}Maison Roseli`;
}

let ultimaRota = '';
window.addEventListener('hashchange', () => {
  const r = location.hash;
  if (/(access_token|error)=/.test(r)) { location.reload(); return; } // link do e-mail com o app já aberto
  // trocar de tela descarta o rascunho (exceto quando é a mesma tela re-renderizando)
  if (ui.pendente && r === ui.pendente.volta) { ui.r = ui.pendente.r; ui.rChave = ui.pendente.chave; ui.pendente = null; }
  else if (r !== ultimaRota) { limparRascunho(); ui.buscaVenda = ''; ui.equipe = null; ui.empresas = null; if (ui.pendente && !r.startsWith('#/insumo/novo')) ui.pendente = null; }
  ultimaRota = r;
  render();
  window.scrollTo(0, 0);
});

/** Atualiza a tela por causa de dados que chegaram de outro aparelho, sem atrapalhar quem está digitando. */
function renderSeguro() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('#tela') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) { ui.renderDepois = true; return; }
  rerender();
}
document.addEventListener('focusout', () => setTimeout(() => {
  const a = document.activeElement;
  if (ui.renderDepois && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) { ui.renderDepois = false; rerender(); }
}, 300));

function rerender() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

// ======================================================================= eventos

/** Atualiza ui.r[caminho] com o valor do campo. Caminho tipo "itens.0.qtd" ou "preco.<id>". */
function setCaminho(obj, caminho, valor) {
  const partes = caminho.split('.');
  let o = obj;
  for (let i = 0; i < partes.length - 1; i++) {
    if (o[partes[i]] === undefined) o[partes[i]] = {};
    o = o[partes[i]];
  }
  o[partes[partes.length - 1]] = valor;
}

function valorCampo(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.dataset.r && el.dataset.r.endsWith('.porLote')) return el.value === '1';
  return el.value;
}

// Ao trocar de tela com um campo em foco, o navegador dispara "change" do campo antigo DURANTE a troca:
// esses eventos são ignorados para não escrever no formulário novo.
const eventoVelho = (el) => ui.renderizando || !el.isConnected || !el.closest('#tela');

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (eventoVelho(el)) return;
  if (el.dataset.acaoInput === 'busca-venda') { ui.buscaVenda = el.value; const pos = el.selectionStart; rerender(); const n = $('[data-acao-input="busca-venda"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (el.dataset.acaoInput === 'busca-cli') { ui.buscaCli = el.value; const pos = el.selectionStart; rerender(); const n = $('[data-acao-input="busca-cli"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (!el.dataset.r || !ui.r) return;
  if (el.type === 'radio' || el.tagName === 'SELECT' || el.type === 'checkbox') return; // tratados no change
  setCaminho(ui.r, el.dataset.r, valorCampo(el));
  if (ui.vivo) ui.vivo();
});

document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.acaoArquivo) { tratarArquivo(el); return; }
  if (eventoVelho(el)) return;
  if (!el.dataset.r || !ui.r) return;
  if (el.type === 'radio' && !el.checked) return;
  if (el.value === '__novo' && /^itens\.\d+\.insumoId$/.test(el.dataset.r)) {
    ui.pendente = { r: ui.r, chave: ui.rChave, k: Number(el.dataset.r.split('.')[1]), volta: location.hash };
    vai('#/insumo/novo');
    return;
  }
  setCaminho(ui.r, el.dataset.r, valorCampo(el));
  if (el.dataset.rerender || el.type === 'checkbox' || el.type === 'radio') rerender();
  else if (ui.vivo) ui.vivo();
});

document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-acao]');
  if (!el) return;
  const fn = ACOES[el.dataset.acao];
  if (fn && !gestao() && (el.dataset.acao.startsWith('apagar') || ACOES_GESTAO.includes(el.dataset.acao))) { ev.preventDefault(); toast('Só a dona ou quem é master pode fazer isso.'); return; }
  if (fn) { ev.preventDefault(); await fn(el); }
});

const ACOES = {
  'comecar-zero': async () => { E.config.iniciado = true; await gravar(); vai(Nuvem.configurada() && !Nuvem.logado() ? '#/conta' : '#/inicio'); render(); },
  'comecar-exemplo': async () => { const cfg = E.config; E = estadoExemplo(cfg); E.config.iniciado = true; E.config.exemplo = true; await gravar('Exemplo carregado. Explore à vontade!'); vai('#/inicio'); render(); },
  periodo: (el) => { ui.periodo = el.dataset.v; rerender(); },

  'venda-qtd': (el) => {
    const id = el.dataset.id;
    ui.r.qtd[id] = Math.max(0, (ui.r.qtd[id] || 0) + Number(el.dataset.d));
    rerender();
  },
  'salvar-venda': async () => {
    const r = ui.r;
    const v = montarVenda(r, false);
    if (!v.itens.length) { toast('Escolha pelo menos um produto.'); return; }
    const venda = montarVenda(r, true);
    if (r.id) {
      const k = E.vendas.findIndex((x) => x.id === r.id);
      const antiga = E.vendas[k];
      if (antiga && antiga.recebido && antiga.pagamento === 'fiado' && venda.pagamento === 'fiado') { venda.recebido = true; venda.dataRecebido = antiga.dataRecebido; }
      E.vendas[k] = venda;
    } else E.vendas.push(venda);
    const custo = venda.itens.reduce((s, it) => s + it.qtd * it.custoUnit, 0);
    const lucro = C.totalVenda(venda) - custo - venda.taxaValor - C.subtotalVenda(venda) * venda.impostoPct / 100;
    limparRascunho();
    await gravar(`Venda salva! Lucro: <b>${brl(lucro)}</b>`);
    const semEstoque = venda.itens.filter((it) => C.estoqueProduto(E, it.produtoId) < 0);
    if (semEstoque.length) setTimeout(() => toast(`Atenção: o estoque de ${semEstoque.map((it) => porId(E.produtos, it.produtoId)?.nome).join(', ')} ficou negativo. Registre a produção.`, 5000), 2700);
    vai(r.id ? `#/venda/${r.id}` : '#/vendas');
  },
  'receber-venda': async (el) => {
    const v = porId(E.vendas, el.dataset.id);
    v.recebido = true;
    v.dataRecebido = C.hoje();
    await gravar('Pagamento registrado.');
    rerender();
  },
  'apagar-venda': async (el) => {
    if (!(await confirmar('Apagar esta venda?', 'Os produtos voltam para o estoque e o valor sai do caixa e do lucro.', 'Apagar venda'))) return;
    E.vendas = E.vendas.filter((v) => v.id !== el.dataset.id);
    await gravar('Venda apagada.');
    vai('#/vendas');
  },
  'vender-para': (el) => { ui.clientePreSel = el.dataset.id; vai('#/vender'); },

  'ing-add': () => { ui.r.itens.push({ insumoId: '', qtd: '', porLote: num(ui.r.rendimento) > 1 }); rerender(); },
  'ing-remover': (el) => { ui.r.itens.splice(Number(el.dataset.k), 1); rerender(); },
  'usar-sugerido': (el) => { ui.r.preco = inMoeda(el.dataset.v); rerender(); },
  'salvar-produto': async () => {
    const r = ui.r;
    if (!r.nome.trim()) { toast('Dê um nome ao produto.'); return; }
    if (r.linha === '__nova') {
      const nova = (r.novaLinha || '').trim();
      if (!nova) { toast('Escreva o nome da linha nova.'); return; }
      if (!E.config.linhas.includes(nova)) E.config.linhas.push(nova);
      r.linha = nova;
    }
    const p = {
      id: r.id || C.uid(), nome: r.nome.trim(), linha: r.linha, inspiracao: (r.inspiracao || '').trim(), tamanho: (r.tamanho || '').trim(),
      preco: num(r.preco), rendimento: Math.max(1, num(r.rendimento) || 1),
      itens: r.itens.filter((it) => it.insumoId && num(it.qtd) > 0).map((it) => ({ insumoId: it.insumoId, qtd: num(it.qtd), porLote: !!it.porLote })),
      custoManual: num(r.custoManual), custoExtra: num(r.custoExtra), tempoLote: num(r.tempoLote), qtdInicial: num(r.qtdInicial), minimo: num(r.minimo), ativo: r.ativo !== false,
    };
    const k = E.produtos.findIndex((x) => x.id === p.id);
    if (k >= 0) E.produtos[k] = p; else E.produtos.push(p);
    limparRascunho();
    await gravar('Produto salvo.');
    vai('#/produtos/produtos');
  },
  'apagar-produto': async (el) => {
    const id = el.dataset.id;
    const usado = E.vendas.some((v) => v.itens.some((it) => it.produtoId === id)) || E.producoes.some((p) => p.produtoId === id);
    if (usado) {
      if (!(await confirmar('Esse produto já tem vendas ou produção', 'Apagar deixa o histórico sem nome. O melhor é <b>desativar</b>: ele some da tela de venda, mas os números continuam certos.', 'Desativar', false))) return;
      porId(E.produtos, id).ativo = false;
      limparRascunho();
      await gravar('Produto desativado.');
      vai('#/produtos/produtos');
      return;
    }
    if (!(await confirmar('Apagar produto?', 'Isso não pode ser desfeito.', 'Apagar'))) return;
    E.produtos = E.produtos.filter((p) => p.id !== id);
    await gravar('Produto apagado.');
    vai('#/produtos/produtos');
  },

  'salvar-insumo': async () => {
    const r = ui.r;
    if (!r.nome.trim()) { toast('Dê um nome ao material.'); return; }
    if (!resolverLista(r, 'categoria', 'categoriasInsumo')) return;
    const i = { id: r.id || C.uid(), nome: r.nome.trim(), categoria: r.categoria, unidade: r.unidade, qtdInicial: paraBase(r.qtdIni, r.unIni), valorInicial: num(r.valorInicial), minimo: num(r.minimo) };
    const k = E.insumos.findIndex((x) => x.id === i.id);
    if (k >= 0) E.insumos[k] = i; else E.insumos.push(i);
    limparRascunho();
    await gravar('Material salvo.');
    if (k < 0 && ui.pendente) { // veio da receita do produto: volta para lá com o material já escolhido
      const pend = ui.pendente;
      pend.r.itens[pend.k].insumoId = i.id;
      vai(pend.volta);
      return;
    }
    vai(k >= 0 ? `#/insumo/${i.id}` : '#/produtos/materiais');
  },
  'apagar-insumo': async (el) => {
    const id = el.dataset.id;
    const usos = E.produtos.filter((p) => (p.itens || []).some((it) => it.insumoId === id));
    const temMov = E.compras.some((c) => c.insumoId === id);
    const txt = `${usos.length ? `Ele está na receita de: ${usos.map((p) => esc(p.nome)).join(', ')}. Vai sair dessas receitas. ` : ''}${temMov ? 'As compras dele também serão apagadas (e saem do caixa). ' : ''}Não pode ser desfeito.`;
    if (!(await confirmar('Apagar material?', txt, 'Apagar'))) return;
    E.insumos = E.insumos.filter((x) => x.id !== id);
    E.compras = E.compras.filter((c) => c.insumoId !== id);
    for (const p of usos) p.itens = p.itens.filter((it) => it.insumoId !== id);
    limparRascunho();
    await gravar('Material apagado.');
    vai('#/produtos/materiais');
  },
  'salvar-compra': async () => {
    const r = ui.r;
    let insumoId = r.insumoId;
    if (insumoId === '__novo') {
      if (!r.novoNome.trim()) { toast('Escreva o nome do material novo.'); return; }
      if (!resolverLista(r, 'novoCat', 'categoriasInsumo')) return;
      const novo = { id: C.uid(), nome: r.novoNome.trim(), categoria: r.novoCat, unidade: r.novoUn, qtdInicial: 0, valorInicial: 0, minimo: 0 };
      E.insumos.push(novo);
      insumoId = novo.id;
    }
    if (!insumoId) { toast('Escolha o material.'); return; }
    const qtd = paraBase(r.qtd, r.un);
    if (qtd <= 0) { toast('Coloque a quantidade.'); return; }
    if (num(r.valor) <= 0) { toast('Coloque quanto pagou.'); return; }
    E.compras.push({ id: C.uid(), data: r.data || C.hoje(), insumoId, qtd, valor: num(r.valor), fornecedor: (r.fornecedor || '').trim() });
    limparRascunho();
    await gravar('Compra salva.');
    vai(`#/insumo/${insumoId}`);
  },
  'apagar-compra': async (el) => {
    if (!(await confirmar('Apagar esta compra?', 'O material sai do estoque e o valor volta para o caixa.', 'Apagar'))) return;
    E.compras = E.compras.filter((c) => c.id !== el.dataset.id);
    await gravar('Compra apagada.');
    rerender();
  },
  'salvar-producao': async () => {
    const r = ui.r;
    if (!r.produtoId) { toast('Escolha o produto.'); return; }
    if (num(r.qtd) <= 0) { toast('Coloque quantas unidades fez.'); return; }
    const s = C.simularLote(E, r.produtoId, num(r.qtd));
    if (s.faltaAlgo && !(await confirmar('Falta material no estoque', 'Pelo app, você não tem material suficiente. Talvez falte registrar uma compra. Salvar mesmo assim? (o estoque do material fica negativo)', 'Salvar assim mesmo', false))) return;
    E.producoes.push(C.criarProducao(E, r.produtoId, num(r.qtd), r.data));
    limparRascunho();
    await gravar(`Produção salva: +${C.numero(num(r.qtd), 0)} prontos.`);
    vai('#/produtos/produtos');
  },
  'apagar-producao': async (el) => {
    if (!(await confirmar('Apagar esta produção?', 'Os materiais voltam para o estoque e os produtos prontos saem.', 'Apagar'))) return;
    E.producoes = E.producoes.filter((p) => p.id !== el.dataset.id);
    await gravar('Produção apagada.');
    rerender();
  },
  'salvar-ajuste': async (el) => {
    const r = ui.r;
    if (r.contagem === '') { toast('Coloque quanto tem.'); return; }
    const tipo = el.dataset.tipo;
    const id = el.dataset.id;
    const atual = tipo === 'insumo' ? C.estoqueInsumo(E, id) : C.estoqueProduto(E, id);
    const diff = paraBase(r.contagem, r.un) - atual;
    if (Math.abs(diff) > 1e-9) E.ajustes.push({ id: C.uid(), data: C.hoje(), tipo, refId: id, qtd: diff, motivo: r.motivo });
    limparRascunho();
    await gravar('Estoque corrigido.');
    vai(tipo === 'insumo' ? `#/insumo/${id}` : '#/produtos/produtos');
  },

  'salvar-cliente': async () => {
    const r = ui.r;
    if (!r.nome.trim()) { toast('Coloque o nome.'); return; }
    const c = { id: r.id || C.uid(), nome: r.nome.trim(), telefone: (r.telefone || '').trim(), instagram: (r.instagram || '').trim(), aniversario: r.aniversario || '', obs: r.obs || '' };
    const k = E.clientes.findIndex((x) => x.id === c.id);
    if (k >= 0) E.clientes[k] = c; else E.clientes.push(c);
    limparRascunho();
    await gravar('Cadastro salvo.');
    vai(`#/cliente/${c.id}`);
  },
  'apagar-cliente': async (el) => {
    if (!(await confirmar('Apagar cliente?', 'As vendas continuam, mas ficam “sem cliente”.', 'Apagar'))) return;
    const id = el.dataset.id;
    E.clientes = E.clientes.filter((c) => c.id !== id);
    for (const v of E.vendas) if (v.clienteId === id) v.clienteId = null;
    await gravar('Cliente apagado.');
    vai('#/clientes');
  },

  'salvar-lanc': async () => {
    const r = ui.r;
    if (num(r.valor) <= 0) { toast('Coloque o valor.'); return; }
    if (r.tipo === 'despesa' && !resolverLista(r, 'categoria', 'categoriasDespesa')) return;
    const l = { id: r.id || C.uid(), tipo: r.tipo, valor: num(r.valor), data: r.data || C.hoje(), descricao: (r.descricao || '').trim(), categoria: r.tipo === 'despesa' ? r.categoria : '' };
    if (r.tipo === 'despesa') l.natureza = r.natureza || C.naturezaPadrao(r.categoria);
    if (r.fixoId) l.fixoId = r.fixoId;
    const k = E.lancamentos.findIndex((x) => x.id === l.id);
    if (k >= 0) E.lancamentos[k] = l; else E.lancamentos.push(l);
    limparRascunho();
    await gravar('Lançamento salvo.');
    vai('#/caixa');
  },
  'apagar-lanc': async (el) => {
    if (!(await confirmar('Apagar lançamento?', 'Não pode ser desfeito.', 'Apagar'))) return;
    E.lancamentos = E.lancamentos.filter((l) => l.id !== el.dataset.id);
    await gravar('Apagado.');
    vai('#/caixa');
  },

  'entrar-google': () => { Nuvem.guardarConvite(ui.r && ui.r.convite); Nuvem.entrarComGoogle(); },
  'usar-convite': async () => { const c = (ui.r && ui.r.convite || '').trim(); if (c.length < 6) { toast('Coloque o código de 6 letras.'); return; } await usarConvite(c); },
  'trocar-empresa': async (el) => { const l = (ui.empresas || []).find((x) => x.empresa_id === el.dataset.id); if (l && l.empresa_id !== (Nuvem.empresa() || {}).id) await trocarEmpresa(l); },
  'recarregar-equipe': () => { ui.equipe = null; rerender(); },
  convidar: async (el) => {
    try { await Nuvem.criarConvite(el.dataset.v); ui.equipe = null; toast('Convite criado. Mande pelo WhatsApp ↓', 4000); rerender(); } catch (e) { toast(e.message, 4500); }
  },
  copiar: async (el) => { try { await navigator.clipboard.writeText(el.dataset.v); toast('Link copiado.'); } catch { toast(el.dataset.v, 8000); } },
  'cancelar-convite': async (el) => { try { await Nuvem.cancelarConvite(el.dataset.v); ui.equipe = null; toast('Convite cancelado.'); rerender(); } catch (e) { toast(e.message, 4500); } },
  'mudar-papel': async (el) => {
    const v = el.dataset.v;
    if (!(await confirmar(v === 'master' ? 'Virar master?' : 'Virar ajudante?', v === 'master' ? 'A pessoa passa a ver lucro, caixa e despesas, e pode convidar e tirar gente.' : 'A pessoa deixa de ver lucro, caixa e despesas e não pode mais apagar nada.', 'Confirmar', false))) return;
    try { await Nuvem.alterarMembro(el.dataset.u, v); ui.equipe = null; toast('Pronto. Muda no aparelho dela em alguns minutos.'); rerender(); } catch (e) { toast(e.message, 4500); }
  },
  'remover-membro': async (el) => {
    if (!(await confirmar('Tirar o acesso?', `${esc(el.dataset.email)} deixa de ver e mexer nos dados da empresa na hora. Dá para convidar de novo depois.`, 'Tirar acesso'))) return;
    try { await Nuvem.removerMembro(el.dataset.u); ui.equipe = null; toast('Acesso removido.'); rerender(); } catch (e) { toast(e.message, 4500); }
  },
  'sair-equipe': async () => {
    if (!(await confirmar('Sair desta equipe?', 'Você deixa de ver os dados desta empresa. Para voltar, precisa de um convite novo.', 'Sair'))) return;
    try {
      await Nuvem.removerMembro(Nuvem.userId());
      const l = await Nuvem.listarEmpresas();
      Nuvem.trocarEmpresa(l[0] || { empresa_id: null });
      if (!l[0]) await Nuvem.prepararEmpresa(E.config.empresa);
      E = C.estadoVazio(); E.config.iniciado = true; await DB.salvar(E);
      await Nuvem.sincronizar(); E = C.normalizar(E); await DB.salvar(E);
      ui.equipe = null; ui.empresas = null;
      toast('Você saiu da equipe.'); vai('#/inicio'); render();
    } catch (e) { toast(e.message, 4500); }
  },
  'ir-criar-conta': () => { ui.contaModo = 'criar'; vai('#/conta'); },
  'modo-conta': (el) => { ui.r.modo = el.dataset.v; ui.r.senha = ''; rerender(); },
  entrar: async (el) => {
    const r = ui.r;
    if (!r.email || !r.senha) { toast('Coloque o e-mail e a senha.'); return; }
    el.disabled = true;
    Nuvem.guardarConvite(r.convite);
    try { await Nuvem.entrar(r.email, r.senha); await depoisDeEntrar('Pronto! Você entrou na sua conta.'); } catch (e) { toast(e.message, 4500); el.disabled = false; }
  },
  'criar-conta': async (el) => {
    const r = ui.r;
    if (!r.email || (r.senha || '').length < 6) { toast('Coloque o e-mail e uma senha com pelo menos 6 caracteres.', 4000); return; }
    el.disabled = true;
    try {
      Nuvem.guardarConvite(r.convite);
      const res = await Nuvem.criarConta(r.email, r.senha);
      if (res.confirmar) { toast('Conta criada! Abra o e-mail que chegou, confirme e depois toque em “Já tenho conta”.', 7000); ui.r.modo = 'entrar'; ui.r.senha = ''; rerender(); return; }
      await depoisDeEntrar('Conta criada! Seus dados agora ficam na nuvem.');
    } catch (e) { toast(e.message, 4500); el.disabled = false; }
  },
  'esqueci-senha': async () => {
    if (!ui.r.email) { toast('Escreva seu e-mail primeiro.'); return; }
    try { await Nuvem.esqueciSenha(ui.r.email); toast('Mandei um e-mail com um link para criar uma senha nova. Se não chegar em 10 minutos (veja também o spam), fale com o Thales.', 8000); } catch (e) { toast(e.message, 4500); }
  },
  'salvar-nova-senha': async (el) => {
    if ((ui.r.senha || '').length < 6) { toast('A senha precisa ter pelo menos 6 caracteres.'); return; }
    el.disabled = true;
    try { await Nuvem.trocarSenha(ui.r.senha); await depoisDeEntrar('Senha nova salva! Você já está dentro da sua conta.'); } catch (e) { toast(e.message, 4500); el.disabled = false; }
  },
  sincronizar: async () => { toast('Sincronizando…'); await Nuvem.sincronizar(); toast(Nuvem.estado().erro ? 'Não consegui sincronizar.' : 'Tudo certo!'); rerender(); },
  'sair-conta': async () => {
    if (!(await confirmar('Sair da conta neste aparelho?', 'Seus dados continuam guardados na nuvem. Este aparelho fica vazio até você entrar de novo.', 'Sair'))) return;
    await Nuvem.sair();
    ui.equipe = null; ui.empresas = null;
    E = C.estadoVazio();
    await DB.salvar(E);
    toast('Você saiu da conta.');
    vai('#/');
    render();
  },

  'salvar-fixo': async () => {
    const r = ui.r;
    if (!r.nome.trim() || num(r.valor) <= 0) { toast('Coloque o nome e o valor por mês.'); return; }
    if (!resolverLista(r, 'categoria', 'categoriasDespesa')) return;
    E.custosFixos.push({ id: C.uid(), nome: r.nome.trim(), valor: num(r.valor), categoria: r.categoria });
    limparRascunho();
    await gravar('Custo fixo adicionado.');
    rerender();
  },
  'apagar-fixo': async (el) => {
    if (!(await confirmar('Tirar este custo fixo?', 'Os lançamentos que já foram feitos continuam no caixa.', 'Tirar'))) return;
    E.custosFixos = E.custosFixos.filter((c) => c.id !== el.dataset.id);
    await gravar('Custo fixo removido.');
    rerender();
  },
  'lancar-fixos': async () => {
    const pend = C.fixosPendentes(E);
    for (const c of pend) E.lancamentos.push({ id: C.uid(), tipo: 'despesa', valor: c.valor, data: C.hoje(), descricao: c.nome, categoria: c.categoria, natureza: 'fixa', fixoId: c.id });
    await gravar(`${pend.length} custo(s) fixo(s) lançado(s) no caixa.`);
    rerender();
  },

  'salvar-config': async () => {
    const r = ui.r;
    Object.assign(E.config, {
      empresa: r.empresa.trim() || 'Maison Roseli Fernandes', dona: r.dona.trim() || 'Roseli',
      taxaCredito: num(r.taxaCredito), taxaDebito: num(r.taxaDebito), taxaParcelado: num(r.taxaParcelado), taxaPix: num(r.taxaPix), impostoPct: num(r.impostoPct),
      proLaborePct: Math.min(100, Math.max(0, num(r.proLaborePct))), markup: num(r.markup) || 3,
      linhas: linhasTexto(r.linhasTxt),
      categoriasInsumo: linhasTexto(r.catInsTxt).length ? linhasTexto(r.catInsTxt) : [...C.CATEGORIAS_INSUMO],
      categoriasDespesa: linhasTexto(r.catDespTxt).length ? linhasTexto(r.catDespTxt) : [...C.CATEGORIAS_DESPESA],
    });
    limparRascunho();
    if (Nuvem.logado() && Nuvem.empresa() && Nuvem.empresa().nome !== E.config.empresa) Nuvem.renomearEmpresa(E.config.empresa).catch(() => {});
    await gravar('Configurações salvas.');
    vai('#/mais');
  },
  'logo-padrao': async () => { E.config.logo = null; limparRascunho(); await gravar('Logo padrão.'); rerender(); },

  excel: async () => {
    const bytes = excelDoEstado(E);
    await compartilharArquivo(bytes, `Maison Roseli - planilha ${carimbo()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  },
  backup: async () => {
    const texto = JSON.stringify({ app: 'maison-roseli', geradoEm: new Date().toISOString(), dados: { ...E, config: { ...E.config } } });
    const ok = await compartilharArquivo(new TextEncoder().encode(texto), `Maison Roseli - backup ${carimbo()}.json`, 'application/json');
    if (ok) { E.config.ultimoBackup = new Date().toISOString(); await gravar('Backup feito. Guarde o arquivo em lugar seguro.'); rerender(); }
  },
  'carregar-exemplo': async () => {
    if ((E.vendas.length || E.produtos.length) && !E.config.exemplo && !(await confirmar('Trocar pelos dados de exemplo?', 'Tudo que você cadastrou será substituído. Faça um backup antes se quiser guardar.', 'Trocar'))) return;
    const cfg = E.config;
    E = estadoExemplo(cfg);
    E.config.iniciado = true;
    E.config.exemplo = true;
    await gravar('Exemplo carregado.');
    vai('#/inicio');
  },
  'apagar-tudo': async () => {
    if (!(await confirmar('Apagar TUDO?', 'Vendas, produtos, materiais, clientes e caixa serão apagados deste celular. Só dá para recuperar com um backup.', 'Apagar tudo'))) return;
    const cfg = { ...E.config, exemplo: false, iniciado: true, ultimoBackup: null };
    E = C.estadoVazio();
    E.config = { ...E.config, ...cfg };
    await gravar('Tudo apagado. Agora é para valer!');
    vai('#/inicio');
  },
};

async function tratarArquivo(el) {
  const arq = el.files && el.files[0];
  if (!arq) return;
  if (!gestao()) { toast('Só a dona ou quem é master pode fazer isso.'); el.value = ''; return; }
  if (el.dataset.acaoArquivo === 'logo') {
    const url = await reduzirImagem(arq, 256);
    E.config.logo = url;
    limparRascunho();
    await gravar('Logo trocado.');
    rerender();
  } else if (el.dataset.acaoArquivo === 'restaurar') {
    try {
      const json = JSON.parse(await arq.text());
      const dados = json.dados || json;
      if (!dados || !Array.isArray(dados.vendas) || !dados.config) throw new Error('formato');
      const ok = await confirmar('Restaurar este backup?', `Backup de ${json.geradoEm ? new Date(json.geradoEm).toLocaleString('pt-BR') : 'data desconhecida'} com ${dados.vendas.length} vendas e ${(dados.produtos || []).length} produtos. O que está no app agora será substituído.`, 'Restaurar', false);
      if (!ok) return;
      E = C.normalizar(dados);
      E.config.iniciado = true;
      await gravar('Backup restaurado.');
      vai('#/inicio');
    } catch (e) {
      toast('Esse arquivo não é um backup do app.', 4000);
    }
  }
  el.value = '';
}

function reduzirImagem(arq, lado) {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = lado; cv.height = lado;
      const ctx = cv.getContext('2d');
      const m = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
      URL.revokeObjectURL(img.src);
      ok(cv.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = erro;
    img.src = URL.createObjectURL(arq);
  });
}

// ======================================================================= início

async function iniciar() {
  // Só para testes automáticos e só no PC (localhost): no site publicado nunca troca o banco.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const teste = local && localStorage.getItem('maison-nuvem-teste');
  if (teste) Nuvem.configurar(JSON.parse(teste));
  const salvo = await DB.carregar();
  if (salvo) E = C.normalizar(salvo);
  let avisoEmail = '';
  try { // voltou do link do e-mail ("esqueci a senha")?
    const tipo = Nuvem.configurada() && await Nuvem.retornoDoEmail();
    if (tipo) {
      await prepararConta();
      location.hash = tipo === 'recovery' ? '#/nova-senha' : '#/inicio';
      if (ui.avisoEquipe) { avisoEmail = ui.avisoEquipe; ui.avisoEquipe = null; }
    }
  } catch (e) { avisoEmail = e.message; }
  ultimaRota = location.hash;
  render();
  if (avisoEmail) toast(avisoEmail, 6000);
  DB.pedirPersistencia();
  Nuvem.iniciar({
    obter: () => E,
    aviso: (m) => toast(m, 5000),
    aplicar: async () => { E = C.normalizar(E); await DB.salvar(E); renderSeguro(); },
    equipeMudou: async (o) => {
      if (o && o.removida) { E = C.estadoVazio(); E.config.iniciado = true; } // dados da empresa antiga saem do aparelho
      else if (o === 'papel' && !gestao()) { E.lancamentos = []; E.custosFixos = []; toast('Seu acesso mudou para ajudante.', 5000); }
      else if (o === 'papel') toast('Seu acesso mudou: agora você vê tudo.', 5000);
      ui.equipe = null; ui.empresas = null;
      await DB.salvar(E);
      renderSeguro();
    },
  });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    const tinhaVersao = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recarregou || !tinhaVersao) return;
      recarregou = true;
      toast('App atualizado.');
    });
  }
}

window.__maison = { ui, nuvem: Nuvem, get estado() { return E; } }; // para testes automáticos
iniciar();
