// Regras de negócio da Maison Roseli: custos, estoque, lucro e caixa.
// Funções puras (sem tela), testadas em tests/calc.test.mjs.
// Estoque e custo médio são CALCULADOS a partir do histórico: apagar ou editar
// uma compra/venda corrige tudo sozinho, sem número "solto" para dessincronizar.

export const VERSAO_DADOS = 1;

export const UNIDADES = {
  ml: { nome: 'ml', grande: 'L', fator: 1000, rotulo: 'Líquido (ml / litro)' },
  g: { nome: 'g', grande: 'kg', fator: 1000, rotulo: 'Peso (g / kg)' },
  un: { nome: 'un', grande: null, fator: 1, rotulo: 'Unidade (peça)' },
};

export const PAGAMENTOS = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  debito: 'Cartão de débito',
  credito: 'Cartão de crédito',
  parcelado: 'Crédito parcelado',
  fiado: 'A receber (fiado)',
};

export const LINHAS_PADRAO = [
  'Perfume', 'Body splash', 'Vela aromática', 'Home spray (lençol e ambiente)',
  'Água de passar', 'Difusor', 'Sais de banho', 'Kit presente', 'Sazonal / artesanato',
];

export const CATEGORIAS_INSUMO = [
  'Essência', 'Base / álcool', 'Fixador / aditivo', 'Cera', 'Pavio', 'Frasco / recipiente',
  'Válvula / tampa', 'Rótulo / etiqueta', 'Embalagem / caixa', 'Fita / laço',
  'Cola / fita adesiva', 'Outros',
];

export const CATEGORIAS_DESPESA = [
  'Correio / entrega', 'Anúncio / Instagram', 'Transporte', 'Imposto / MEI', 'Aluguel / espaço',
  'Internet / celular', 'Assinaturas / apps', 'Ferramentas / equipamentos', 'Embalagem avulsa',
  'Feira / evento', 'Outros',
];

/** Fixo = paga todo mês, vendendo ou não. Variável = só existe quando vende/produz. */
const CATEGORIAS_FIXAS = new Set(['Imposto / MEI', 'Aluguel / espaço', 'Internet / celular', 'Assinaturas / apps']);
export function naturezaPadrao(categoria) {
  return CATEGORIAS_FIXAS.has(categoria) ? 'fixa' : 'variavel';
}
export function naturezaDe(lanc) {
  return lanc.natureza || naturezaPadrao(lanc.categoria);
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function estadoVazio() {
  return {
    versao: VERSAO_DADOS,
    config: {
      empresa: 'Maison Roseli Fernandes',
      dona: 'Roseli',
      logo: null, // dataURL se ela trocar pelo logo original
      taxaCredito: 4.99,
      taxaDebito: 1.99,
      taxaParcelado: 9.99,
      taxaPix: 0,
      impostoPct: 0,
      proLaborePct: 50,
      markup: 3,
      linhas: [...LINHAS_PADRAO],
      categoriasInsumo: [...CATEGORIAS_INSUMO],
      categoriasDespesa: [...CATEGORIAS_DESPESA],
      ultimoBackup: null,
    },
    insumos: [],
    produtos: [],
    compras: [],
    producoes: [],
    vendas: [],
    clientes: [],
    lancamentos: [],
    ajustes: [],
    custosFixos: [], // [{ id, nome, valor, categoria }] valores por mês
  };
}

/** Garante que um estado lido (backup antigo, etc.) tenha todos os campos. */
export function normalizar(est) {
  const base = estadoVazio();
  const out = { ...base, ...(est || {}) };
  out.config = { ...base.config, ...((est && est.config) || {}) };
  for (const k of ['insumos', 'produtos', 'compras', 'producoes', 'vendas', 'clientes', 'lancamentos', 'ajustes', 'custosFixos']) {
    if (!Array.isArray(out[k])) out[k] = [];
  }
  out.versao = VERSAO_DADOS;
  return out;
}

const num = (v) => (Number.isFinite(+v) ? +v : 0);
export const arred = (v) => Math.round(num(v) * 100) / 100;
const porId = (lista, id) => lista.find((x) => x.id === id);

// ---------------------------------------------------------------- insumos

/** Custo médio por unidade-base (ml, g ou un), ponderado por tudo que já entrou. */
export function custoMedioInsumo(est, insumoId) {
  const ins = porId(est.insumos, insumoId);
  if (!ins) return 0;
  let q = num(ins.qtdInicial);
  let v = num(ins.valorInicial);
  for (const c of est.compras) {
    if (c.insumoId === insumoId) { q += num(c.qtd); v += num(c.valor); }
  }
  return q > 0 ? v / q : 0;
}

export function estoqueInsumo(est, insumoId) {
  const ins = porId(est.insumos, insumoId);
  if (!ins) return 0;
  let q = num(ins.qtdInicial);
  for (const c of est.compras) if (c.insumoId === insumoId) q += num(c.qtd);
  for (const p of est.producoes) for (const k of p.consumo || []) if (k.insumoId === insumoId) q -= num(k.qtd);
  for (const a of est.ajustes) if (a.tipo === 'insumo' && a.refId === insumoId) q += num(a.qtd);
  return q;
}

// ---------------------------------------------------------------- produtos

/** Quanto de cada insumo vai em UMA unidade do produto. */
export function consumoPorUnidade(prod) {
  const rend = Math.max(1, num(prod.rendimento) || 1);
  return (prod.itens || [])
    .filter((it) => it.insumoId && num(it.qtd) > 0)
    .map((it) => ({ insumoId: it.insumoId, qtd: it.porLote ? num(it.qtd) / rend : num(it.qtd) }));
}

export function custoProduto(est, prod) {
  if (!prod) return 0;
  const itens = consumoPorUnidade(prod);
  let c = num(prod.custoExtra);
  if (!itens.length) return c + num(prod.custoManual);
  for (const it of itens) c += it.qtd * custoMedioInsumo(est, it.insumoId);
  return c;
}

/** Lista o custo de cada ingrediente de 1 unidade (para mostrar a "ficha técnica"). */
export function detalheCusto(est, prod) {
  return consumoPorUnidade(prod).map((it) => {
    const ins = porId(est.insumos, it.insumoId);
    const unit = custoMedioInsumo(est, it.insumoId);
    return { insumoId: it.insumoId, nome: ins ? ins.nome : '(insumo apagado)', unidade: ins ? ins.unidade : 'un', qtd: it.qtd, custo: it.qtd * unit };
  });
}

export function estoqueProduto(est, produtoId) {
  const prod = porId(est.produtos, produtoId);
  if (!prod) return 0;
  let q = num(prod.qtdInicial);
  for (const p of est.producoes) if (p.produtoId === produtoId) q += num(p.qtd);
  for (const v of est.vendas) for (const it of v.itens || []) if (it.produtoId === produtoId) q -= num(it.qtd);
  for (const a of est.ajustes) if (a.tipo === 'produto' && a.refId === produtoId) q += num(a.qtd);
  return q;
}

/** Minutos de trabalho em 1 unidade (tempo do lote ÷ rendimento). 0 = não informado. */
export function tempoUnidade(prod) {
  if (!prod) return 0;
  return num(prod.tempoLote) / Math.max(1, num(prod.rendimento) || 1);
}

/** Margem e lucro de 1 unidade vendida pelo preço de tabela (pagamento no Pix, sem taxa). */
export function analisePreco(est, prod) {
  const custo = custoProduto(est, prod);
  const preco = num(prod.preco);
  const imposto = preco * num(est.config.impostoPct) / 100;
  const lucro = preco - custo - imposto;
  const lucroCredito = lucro - preco * num(est.config.taxaCredito) / 100;
  return {
    custo,
    preco,
    lucro,
    lucroCredito,
    margem: preco > 0 ? lucro / preco : 0,
    sugerido: custo * (num(est.config.markup) || 3),
    vezes: custo > 0 ? preco / custo : 0,
    minutos: tempoUnidade(prod),
    lucroHora: tempoUnidade(prod) > 0 ? lucro / (tempoUnidade(prod) / 60) : null,
  };
}

// ---------------------------------------------------------------- produção / rendimento

/** Simula produzir N unidades: o que gasta, o que falta, quanto custa e quanto pode render de lucro. */
export function simularLote(est, produtoId, n) {
  const prod = porId(est.produtos, produtoId);
  if (!prod) return null;
  n = num(n);
  const itens = consumoPorUnidade(prod).map((it) => {
    const ins = porId(est.insumos, it.insumoId);
    const precisa = it.qtd * n;
    const tem = estoqueInsumo(est, it.insumoId);
    return {
      insumoId: it.insumoId,
      nome: ins ? ins.nome : '(insumo apagado)',
      unidade: ins ? ins.unidade : 'un',
      precisa,
      tem,
      falta: Math.max(0, precisa - tem),
      custo: precisa * custoMedioInsumo(est, it.insumoId),
    };
  });
  const custoUnit = custoProduto(est, prod);
  const receita = n * num(prod.preco);
  // Quantas unidades dá para fazer com o estoque de hoje (o ingrediente que acaba primeiro manda).
  let maximo = Infinity;
  for (const it of consumoPorUnidade(prod)) {
    if (it.qtd > 0) maximo = Math.min(maximo, Math.floor(Math.max(0, estoqueInsumo(est, it.insumoId)) / it.qtd + 1e-9));
  }
  return {
    produto: prod,
    n,
    itens,
    custoTotal: custoUnit * n,
    custoUnit,
    receita,
    lucro: receita - custoUnit * n,
    maximo: maximo === Infinity ? null : maximo,
    faltaAlgo: itens.some((i) => i.falta > 0),
  };
}

/** "Tenho X de tal essência: quantas unidades de cada produto isso faz?" */
export function rendimentoInsumo(est, insumoId, qtd) {
  qtd = num(qtd);
  const out = [];
  for (const prod of est.produtos) {
    const it = consumoPorUnidade(prod).find((i) => i.insumoId === insumoId);
    if (it && it.qtd > 0) out.push({ produto: prod, porUnidade: it.qtd, unidades: Math.floor(qtd / it.qtd + 1e-9) });
  }
  return out.sort((a, b) => b.unidades - a.unidades);
}

export function criarProducao(est, produtoId, n, data) {
  const prod = porId(est.produtos, produtoId);
  const consumo = consumoPorUnidade(prod).map((it) => ({ insumoId: it.insumoId, qtd: it.qtd * num(n) }));
  return { id: uid(), data: data || hoje(), produtoId, qtd: num(n), consumo, custoUnit: custoProduto(est, prod) };
}

// ---------------------------------------------------------------- vendas

export function taxaPagamento(est, forma) {
  const c = est.config;
  if (forma === 'credito') return num(c.taxaCredito);
  if (forma === 'debito') return num(c.taxaDebito);
  if (forma === 'parcelado') return num(c.taxaParcelado);
  if (forma === 'pix') return num(c.taxaPix);
  return 0;
}

export function subtotalVenda(v) {
  return (v.itens || []).reduce((s, it) => s + num(it.qtd) * num(it.preco), 0);
}

/** Quanto o cliente paga. */
export function totalVenda(v) {
  return Math.max(0, subtotalVenda(v) - num(v.desconto) + num(v.frete));
}

/** Monta a venda congelando custo, taxa e imposto do momento (mudar preço depois não mexe no passado). */
export function criarVenda(est, rascunho) {
  const itens = (rascunho.itens || [])
    .filter((it) => num(it.qtd) > 0)
    .map((it) => {
      const prod = porId(est.produtos, it.produtoId);
      return { produtoId: it.produtoId, nome: prod ? prod.nome : it.nome, qtd: num(it.qtd), preco: num(it.preco), custoUnit: custoProduto(est, prod) };
    });
  const v = {
    id: rascunho.id || uid(),
    data: rascunho.data || hoje(),
    clienteId: rascunho.clienteId || null,
    itens,
    desconto: num(rascunho.desconto),
    frete: num(rascunho.frete),
    pagamento: rascunho.pagamento || 'pix',
    obs: rascunho.obs || '',
  };
  v.recebido = v.pagamento !== 'fiado' ? true : !!rascunho.recebido;
  const total = totalVenda(v);
  v.taxaPct = taxaPagamento(est, v.pagamento);
  v.taxaValor = arred(total * v.taxaPct / 100);
  v.impostoPct = num(est.config.impostoPct);
  return v;
}

// ---------------------------------------------------------------- relatórios

export function noPeriodo(data, ini, fim) {
  return (!ini || data >= ini) && (!fim || data <= fim);
}

export function periodo(chave, ref = hoje()) {
  const [a, m] = ref.split('-').map(Number);
  const ultimoDia = (ano, mes) => new Date(ano, mes, 0).getDate();
  const f = (ano, mes, d) => `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (chave === 'mes') return { ini: f(a, m, 1), fim: f(a, m, ultimoDia(a, m)), rotulo: 'este mês' };
  if (chave === 'mesPassado') {
    const ano = m === 1 ? a - 1 : a;
    const mes = m === 1 ? 12 : m - 1;
    return { ini: f(ano, mes, 1), fim: f(ano, mes, ultimoDia(ano, mes)), rotulo: 'mês passado' };
  }
  if (chave === 'ano') return { ini: f(a, 1, 1), fim: f(a, 12, 31), rotulo: `em ${a}` };
  return { ini: null, fim: null, rotulo: 'desde o começo' };
}

/**
 * Resultado do período (regime de competência, o "lucro de verdade"):
 *   vendas - descontos + frete cobrado = receita
 *   receita - custo dos produtos vendidos - taxas - impostos - despesas = lucro
 * Compra de insumo NÃO é despesa aqui: vira custo quando o produto é vendido.
 * Retirada (salário dela) NÃO é despesa: é divisão do lucro.
 */
export function resumo(est, ini, fim) {
  const r = {
    vendasBrutas: 0, descontos: 0, frete: 0, receita: 0, cmv: 0, taxas: 0, impostos: 0,
    despesas: 0, despesasFixas: 0, despesasVariaveis: 0, lucroBruto: 0, lucro: 0, nVendas: 0, ticket: 0, itensVendidos: 0,
    retiradas: 0, aportes: 0, outrasEntradas: 0, comprasInsumo: 0, aReceber: 0,
    porProduto: [], porLinha: [], porDespesa: [], porPagamento: [],
  };
  const prodMap = new Map();
  const linhaMap = new Map();
  const despMap = new Map();
  const pagMap = new Map();

  for (const v of est.vendas) {
    if (!noPeriodo(v.data, ini, fim)) continue;
    const sub = subtotalVenda(v);
    const total = totalVenda(v);
    const imposto = sub * num(v.impostoPct) / 100;
    r.nVendas++;
    r.vendasBrutas += sub;
    r.descontos += num(v.desconto);
    r.frete += num(v.frete);
    r.taxas += num(v.taxaValor);
    r.impostos += imposto;
    if (!v.recebido) r.aReceber += total;
    pagMap.set(v.pagamento, (pagMap.get(v.pagamento) || 0) + total);
    for (const it of v.itens || []) {
      const bruto = num(it.qtd) * num(it.preco);
      const fatia = sub > 0 ? bruto / sub : 0; // desconto, taxa e imposto rateados pelo peso do item
      const receitaItem = bruto - num(v.desconto) * fatia;
      const custoItem = num(it.qtd) * num(it.custoUnit);
      const lucroItem = receitaItem - custoItem - num(v.taxaValor) * fatia - imposto * fatia;
      r.cmv += custoItem;
      r.itensVendidos += num(it.qtd);
      const prod = porId(est.produtos, it.produtoId);
      const chave = it.produtoId || it.nome;
      const p = prodMap.get(chave) || { id: it.produtoId, nome: prod ? prod.nome : it.nome || '(produto apagado)', linha: prod ? prod.linha : '-', qtd: 0, receita: 0, custo: 0, lucro: 0, horas: 0 };
      const horasItem = num(it.qtd) * tempoUnidade(prod) / 60;
      p.qtd += num(it.qtd); p.receita += receitaItem; p.custo += custoItem; p.lucro += lucroItem; p.horas += horasItem;
      prodMap.set(chave, p);
      const l = linhaMap.get(p.linha) || { nome: p.linha, qtd: 0, receita: 0, lucro: 0, horas: 0 };
      l.qtd += num(it.qtd); l.receita += receitaItem; l.lucro += lucroItem; l.horas += horasItem;
      linhaMap.set(p.linha, l);
    }
  }

  for (const l of est.lancamentos) {
    if (!noPeriodo(l.data, ini, fim)) continue;
    const v = num(l.valor);
    if (l.tipo === 'despesa') {
      r.despesas += v;
      if (naturezaDe(l) === 'fixa') r.despesasFixas += v; else r.despesasVariaveis += v;
      despMap.set(l.categoria || 'Outros', (despMap.get(l.categoria || 'Outros') || 0) + v);
    } else if (l.tipo === 'retirada') r.retiradas += v;
    else if (l.tipo === 'aporte') r.aportes += v;
    else if (l.tipo === 'entrada') r.outrasEntradas += v;
  }
  for (const c of est.compras) if (noPeriodo(c.data, ini, fim)) r.comprasInsumo += num(c.valor);

  r.receita = r.vendasBrutas - r.descontos + r.frete;
  r.lucroBruto = r.receita - r.cmv;
  r.lucro = r.receita - r.cmv - r.taxas - r.impostos - r.despesas + r.outrasEntradas;
  r.ticket = r.nVendas ? r.receita / r.nVendas : 0;
  r.margem = r.receita > 0 ? r.lucro / r.receita : 0;
  // margem de contribuição: o que sobra de cada venda depois dos custos variáveis (paga os fixos e vira lucro)
  r.contribuicao = r.receita - r.cmv - r.taxas - r.impostos - r.despesasVariaveis;
  r.margemContribuicao = r.receita > 0 ? r.contribuicao / r.receita : 0;
  const pct = num(est.config.proLaborePct) / 100;
  r.salarioSugerido = r.lucro > 0 ? r.lucro * pct : 0;
  r.ficaNaEmpresa = r.lucro > 0 ? r.lucro - r.salarioSugerido : r.lucro;
  const comHora = (x) => ({ ...x, lucroHora: x.horas > 0 ? x.lucro / x.horas : null });
  r.porProduto = [...prodMap.values()].map(comHora).sort((a, b) => b.lucro - a.lucro);
  r.porLinha = [...linhaMap.values()].map(comHora).sort((a, b) => b.lucro - a.lucro);
  r.porDespesa = [...despMap.entries()].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor);
  r.porPagamento = [...pagMap.entries()].map(([forma, valor]) => ({ forma, nome: PAGAMENTOS[forma] || forma, valor })).sort((a, b) => b.valor - a.valor);
  return r;
}

/**
 * Ponto de equilíbrio: quanto precisa vender no mês para pagar os custos fixos (sem lucro nem prejuízo).
 * Fixos = custos fixos cadastrados (ou, se não tiver, as despesas fixas lançadas no mês).
 * Margem de contribuição = dos últimos 90 dias; sem vendas, usa a média das margens dos produtos.
 */
export function pontoEquilibrio(est, ref = hoje()) {
  const mes = periodo('mes', ref);
  const doMes = resumo(est, mes.ini, mes.fim);
  const cadastrados = est.custosFixos.reduce((s, c) => s + num(c.valor), 0);
  const fixos = cadastrados > 0 ? cadastrados : doMes.despesasFixas;
  const d = new Date(`${ref}T12:00:00`);
  d.setDate(d.getDate() - 90);
  const ini90 = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const r90 = resumo(est, ini90, ref);
  let mc = r90.margemContribuicao;
  let ticket = r90.ticket;
  let fonte = 'vendas';
  if (r90.receita <= 0) {
    const ativos = est.produtos.filter((p) => p.ativo !== false && num(p.preco) > 0);
    mc = ativos.length ? ativos.reduce((s, p) => s + analisePreco(est, p).margem, 0) / ativos.length : 0;
    ticket = ativos.length ? ativos.reduce((s, p) => s + num(p.preco), 0) / ativos.length : 0;
    fonte = 'produtos';
  }
  const valor = mc > 0 ? fixos / mc : null;
  return {
    fixos, cadastrados, mc, fonte,
    valor,
    vendasEstimadas: valor && ticket > 0 ? Math.ceil(valor / ticket) : null,
    vendidoMes: doMes.receita,
    falta: valor ? Math.max(0, valor - doMes.receita) : null,
    pct: valor ? Math.min(1, doMes.receita / valor) : 0,
  };
}

/** Quais custos fixos cadastrados ainda não foram lançados como despesa neste mês. */
export function fixosPendentes(est, ref = hoje()) {
  const mes = ref.slice(0, 7);
  return est.custosFixos.filter((c) => !est.lancamentos.some((l) => l.fixoId === c.id && l.data.slice(0, 7) === mes));
}

/** Todos os movimentos de dinheiro (para a tela Caixa e para o Excel). Valor + entra, - sai. */
export function movimentosCaixa(est) {
  const out = [];
  for (const v of est.vendas) {
    if (!v.recebido) continue;
    const cli = porId(est.clientes, v.clienteId);
    const total = totalVenda(v);
    out.push({ id: v.id, origem: 'venda', data: v.dataRecebido || v.data, descricao: `Venda${cli ? ' - ' + cli.nome : ''}`, categoria: PAGAMENTOS[v.pagamento] || 'Venda', valor: total });
    if (num(v.taxaValor) > 0) out.push({ id: v.id + '-taxa', origem: 'venda', data: v.dataRecebido || v.data, descricao: 'Taxa da maquininha', categoria: 'Taxa de cartão', valor: -num(v.taxaValor) });
  }
  for (const c of est.compras) {
    const ins = porId(est.insumos, c.insumoId);
    out.push({ id: c.id, origem: 'compra', data: c.data, descricao: `Compra: ${ins ? ins.nome : 'insumo'}${c.fornecedor ? ' (' + c.fornecedor + ')' : ''}`, categoria: 'Compra de insumo', valor: -num(c.valor) });
  }
  const nomes = { despesa: 'Despesa', retirada: 'Retirada (salário)', aporte: 'Dinheiro colocado', entrada: 'Outra entrada' };
  for (const l of est.lancamentos) {
    const sinal = l.tipo === 'aporte' || l.tipo === 'entrada' ? 1 : -1;
    out.push({ id: l.id, origem: 'lancamento', tipo: l.tipo, data: l.data, descricao: l.descricao || nomes[l.tipo], categoria: l.tipo === 'despesa' ? l.categoria || 'Outros' : nomes[l.tipo], valor: sinal * num(l.valor) });
  }
  return out.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
}

/** Dinheiro que deveria estar no caixa da empresa hoje (pode ficar negativo = no vermelho). */
export function saldoCaixa(est, ate = null) {
  return movimentosCaixa(est).filter((m) => !ate || m.data <= ate).reduce((s, m) => s + m.valor, 0);
}

export function totalAReceber(est) {
  return est.vendas.filter((v) => !v.recebido).reduce((s, v) => s + totalVenda(v), 0);
}

/** Vendas e lucro dos últimos N meses (para o gráfico). */
export function serieMensal(est, n = 6, ref = hoje()) {
  const [a, m] = ref.split('-').map(Number);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    let mes = m - i;
    let ano = a;
    while (mes < 1) { mes += 12; ano--; }
    const ini = `${ano}-${String(mes).padStart(2, '0')}-01`;
    const fim = `${ano}-${String(mes).padStart(2, '0')}-31`;
    const r = resumo(est, ini, fim);
    out.push({ ano, mes, rotulo: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][mes - 1], receita: r.receita, lucro: r.lucro });
  }
  return out;
}

export function estoqueBaixo(est) {
  const prods = est.produtos
    .filter((p) => p.ativo !== false && num(p.minimo) > 0)
    .map((p) => ({ tipo: 'produto', item: p, qtd: estoqueProduto(est, p.id) }))
    .filter((x) => x.qtd <= num(x.item.minimo));
  const ins = est.insumos
    .filter((i) => num(i.minimo) > 0)
    .map((i) => ({ tipo: 'insumo', item: i, qtd: estoqueInsumo(est, i.id) }))
    .filter((x) => x.qtd <= num(x.item.minimo));
  return [...prods, ...ins];
}

export function resumoCliente(est, clienteId) {
  const vendas = est.vendas.filter((v) => v.clienteId === clienteId).sort((a, b) => (a.data < b.data ? 1 : -1));
  const total = vendas.reduce((s, v) => s + totalVenda(v), 0);
  const aReceber = vendas.filter((v) => !v.recebido).reduce((s, v) => s + totalVenda(v), 0);
  return { vendas, total, aReceber, n: vendas.length, ultima: vendas[0] ? vendas[0].data : null };
}

export function aniversariantes(est, mes) {
  return est.clientes.filter((c) => c.aniversario && Number(c.aniversario.split('-')[1]) === mes);
}

// ---------------------------------------------------------------- formatação

const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function brl(v) { return fmtBRL.format(num(v)).replace(/ /g, ' '); }

export function numero(v, casas = 2) {
  return num(v).toLocaleString('pt-BR', { maximumFractionDigits: casas });
}

export function pct(v) { return `${numero(num(v) * 100, 1)}%`; }

/** 1500 ml -> "1,5 L"; 250 g -> "250 g"; 3 un -> "3 un" */
export function qtdFmt(q, unidade) {
  const u = UNIDADES[unidade] || UNIDADES.un;
  q = num(q);
  if (u.grande && Math.abs(q) >= u.fator) return `${numero(q / u.fator, 2)} ${u.grande}`;
  return `${numero(q, u.nome === 'un' ? 0 : 1)} ${u.nome}`;
}

export function dataFmt(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

/** Aceita "12,50", "12.50", "R$ 1.234,56". */
export function lerNumero(txt) {
  if (typeof txt === 'number') return txt;
  let s = String(txt || '').replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : 0;
}
