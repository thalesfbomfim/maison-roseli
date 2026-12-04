// Dados de EXEMPLO para mostrar o app funcionando (valores ilustrativos, não são da Roseli).
// Datas relativas a "hoje" para o painel sempre ter movimento no mês atual e nos anteriores.
import * as C from './calc.js';

function diasAtras(n, ref = new Date()) {
  const d = new Date(ref);
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function estadoExemplo(configAtual) {
  const est = C.estadoVazio();
  if (configAtual) est.config = { ...est.config, ...configAtual };
  let n = 0;
  const id = (p) => `${p}${++n}`;

  const ins = (nome, categoria, unidade, minimo) => {
    const i = { id: id('i'), nome, categoria, unidade, qtdInicial: 0, valorInicial: 0, minimo };
    est.insumos.push(i);
    return i.id;
  };
  const compra = (insumoId, qtd, valor, dias, fornecedor) => est.compras.push({ id: id('c'), data: diasAtras(dias), insumoId, qtd, valor, fornecedor });

  const e1m = ins('Essência inspiração 1 Million', 'Essência', 'ml', 100);
  const eAlg = ins('Essência Flor de Algodão', 'Essência', 'ml', 100);
  const eBau = ins('Essência Baunilha (vela)', 'Essência', 'ml', 100);
  const eLav = ins('Essência Lavanda', 'Essência', 'ml', 100);
  const alc = ins('Álcool de cereais', 'Base / álcool', 'ml', 1000);
  const fix = ins('Fixador', 'Fixador / aditivo', 'ml', 50);
  const agua = ins('Água deionizada', 'Base / álcool', 'ml', 1000);
  const cera = ins('Cera vegetal de soja', 'Cera', 'g', 1000);
  const pav = ins('Pavio com base', 'Pavio', 'un', 10);
  const fPerf = ins('Frasco perfume 50 ml', 'Frasco / recipiente', 'un', 10);
  const fBody = ins('Frasco body splash 200 ml', 'Frasco / recipiente', 'un', 5);
  const fSpray = ins('Frasco spray 500 ml', 'Frasco / recipiente', 'un', 5);
  const pote = ins('Pote de vidro 180 g', 'Frasco / recipiente', 'un', 5);
  const rot = ins('Selo dourado com logo', 'Rótulo / etiqueta', 'un', 30);
  const caixa = ins('Caixinha presente', 'Embalagem / caixa', 'un', 10);
  const laco = ins('Laço de cetim pronto', 'Fita / laço', 'un', 10);

  compra(e1m, 500, 230, 70, 'Fornecedor de essências');
  compra(eAlg, 500, 120, 70, 'Fornecedor de essências');
  compra(eBau, 500, 110, 70, 'Fornecedor de essências');
  compra(eLav, 500, 95, 70, 'Fornecedor de essências');
  compra(alc, 10000, 240, 70, 'Distribuidora');
  compra(fix, 250, 45, 70, 'Fornecedor de essências');
  compra(agua, 10000, 30, 70, 'Distribuidora');
  compra(cera, 5000, 175, 68, 'Loja de velas');
  compra(pav, 100, 30, 68, 'Loja de velas');
  compra(fPerf, 50, 210, 66, 'Vidraria');
  compra(fBody, 30, 105, 66, 'Vidraria');
  compra(fSpray, 30, 120, 66, 'Vidraria');
  compra(pote, 30, 165, 66, 'Vidraria');
  compra(rot, 300, 90, 66, 'Gráfica');
  compra(caixa, 100, 130, 40, 'Embalagens');
  compra(laco, 100, 25, 40, 'Armarinho');
  compra(e1m, 500, 230, 12, 'Fornecedor de essências');

  const prod = (nome, linha, inspiracao, tamanho, preco, rendimento, itens, minimo, extra = {}) => {
    const p = { id: id('p'), nome, linha, inspiracao, tamanho, preco, rendimento, itens, minimo, qtdInicial: 0, custoExtra: 0, custoManual: 0, ativo: true, ...extra };
    est.produtos.push(p);
    return p.id;
  };
  const L = (insumoId, qtd) => ({ insumoId, qtd, porLote: true });
  const U = (insumoId, qtd) => ({ insumoId, qtd, porLote: false });

  // tempoLote = minutos para fazer o lote inteiro (misturar, envasar, etiquetar, embalar)
  const pPerf = prod('Nº 1 Masculino', 'Perfume', '1 Million', '50 ml', 89.9, 20,
    [L(e1m, 200), L(alc, 760), L(fix, 40), U(fPerf, 1), U(rot, 1), U(caixa, 1)], 5, { tempoLote: 100 });
  const pBody = prod('Body splash Flor de Algodão', 'Body splash', '', '200 ml', 49.9, 10,
    [L(eAlg, 100), L(alc, 1400), L(agua, 500), U(fBody, 1), U(rot, 1)], 4, { tempoLote: 60 });
  const pVela = prod('Vela aromática Baunilha', 'Vela aromática', '', '180 g', 59.9, 10,
    [L(cera, 1800), L(eBau, 180), U(pote, 1), U(pav, 1), U(rot, 1), U(laco, 1)], 4, { tempoLote: 120 });
  const pAgua = prod('Água de passar Lavanda', 'Água de passar', '', '500 ml', 34.9, 10,
    [L(eLav, 150), L(alc, 500), L(agua, 4350), U(fSpray, 1), U(rot, 1)], 4, { tempoLote: 40 });
  // Natal (itens que ela postou em dez/2026: casinhas iluminadas, lanterna com vela). Sem receita: custo direto.
  const pCasa = prod('Casinha de Natal iluminada', 'Sazonal / artesanato', '', '', 120, 1, [], 0, { custoManual: 45, tempoLote: 150 });
  const pLant = prod('Lanterna natalina com vela', 'Sazonal / artesanato', '', '', 89.9, 1, [], 0, { custoManual: 32, tempoLote: 90 });
  const pKit = prod('Kit Natal: casinha + vela Baunilha', 'Kit presente', '', '', 169.9, 1, [], 0, { custoManual: 62, tempoLote: 165 });

  const produzir = (produtoId, qtd, dias) => {
    const p = C.criarProducao(est, produtoId, qtd, diasAtras(dias));
    est.producoes.push(p);
  };
  produzir(pPerf, 20, 64);
  produzir(pBody, 10, 63);
  produzir(pVela, 10, 62);
  produzir(pAgua, 10, 62);
  produzir(pCasa, 6, 30);
  produzir(pLant, 4, 25);
  produzir(pKit, 3, 15);
  produzir(pPerf, 20, 10);

  const cliente = (nome, telefone, instagram, aniversario) => {
    const c = { id: id('k'), nome, telefone, instagram, aniversario, obs: '' };
    est.clientes.push(c);
    return c.id;
  };
  const mes = String(new Date().getMonth() + 1).padStart(2, '0');
  const kThales = cliente('Thales', '11999990001', '', `1990-${mes}-20`);
  const kJoana = cliente('Joana', '11999990002', '@joana', '1985-03-10');
  const kMari = cliente('Mariana', '11999990003', '', '');
  const kClau = cliente('Cláudia', '11999990004', '@claudia', '');
  const kPati = cliente('Patrícia', '11999990005', '', '');
  const kBia = cliente('Beatriz', '11999990006', '', '');

  const venda = (clienteId, itens, dias, pagamento, extra = {}) => {
    const precos = Object.fromEntries(est.produtos.map((p) => [p.id, p.preco]));
    const v = C.criarVenda(est, {
      clienteId, data: diasAtras(dias), pagamento,
      itens: itens.map(([produtoId, qtd, preco]) => ({ produtoId, qtd, preco: preco ?? precos[produtoId] })),
      ...extra,
    });
    est.vendas.push(v);
  };
  venda(kMari, [[pPerf, 2]], 58, 'pix');
  venda(kClau, [[pVela, 1], [pAgua, 1]], 55, 'credito');
  venda(kPati, [[pBody, 2]], 50, 'dinheiro');
  venda(kBia, [[pPerf, 1], [pVela, 1]], 44, 'pix', { desconto: 9.8 });
  venda(kMari, [[pAgua, 2]], 38, 'pix');
  venda(kClau, [[pCasa, 2]], 26, 'credito');
  venda(kPati, [[pPerf, 1]], 22, 'debito');
  venda(kBia, [[pCasa, 1], [pVela, 2]], 18, 'pix');
  venda(kThales, [[pPerf, 1]], 6, 'pix', { frete: 1.1, obs: 'Entrega em mãos' });
  venda(kJoana, [[pVela, 1], [pBody, 1]], 4, 'credito', { frete: 8.2 });
  venda(kMari, [[pPerf, 1], [pAgua, 1]], 2, 'fiado', { obs: 'Paga dia 10' });
  venda(kClau, [[pCasa, 1]], 1, 'pix');
  venda(kPati, [[pLant, 1]], 20, 'pix');
  venda(kJoana, [[pKit, 1]], 9, 'parcelado');
  venda(kBia, [[pLant, 1], [pPerf, 1]], 3, 'credito');

  est.custosFixos.push({ id: 'f1', nome: 'Guia do MEI (DAS)', valor: 81.9, categoria: 'Imposto / MEI' });
  est.custosFixos.push({ id: 'f2', nome: 'Parte da internet e celular', valor: 40, categoria: 'Internet / celular' });
  est.custosFixos.push({ id: 'f3', nome: 'Canva Pro', valor: 34.9, categoria: 'Assinaturas / apps' });
  const lanc = (tipo, valor, dias, descricao, categoria, extra = {}) => est.lancamentos.push({ id: id('l'), tipo, valor, data: diasAtras(dias), descricao, categoria, natureza: categoria ? C.naturezaPadrao(categoria) : undefined, ...extra });
  lanc('aporte', 2000, 72, 'Dinheiro que coloquei para começar');
  lanc('despesa', 81.9, 60, 'Guia do MEI (exemplo)', 'Imposto / MEI');
  lanc('despesa', 30, 45, 'Impulsionar post', 'Anúncio / Instagram');
  lanc('despesa', 22.5, 40, 'Envio pelos Correios', 'Correio / entrega');
  lanc('despesa', 81.9, 30, 'Guia do MEI (exemplo)', 'Imposto / MEI');
  lanc('retirada', 200, 28, 'Meu salário');
  lanc('despesa', 18, 8, 'Uber para entrega', 'Transporte');
  lanc('despesa', 50, 5, 'Impulsionar post de Natal', 'Anúncio / Instagram');
  lanc('despesa', 81.9, 1, 'Guia do MEI (DAS)', 'Imposto / MEI', { fixoId: 'f1' });
  return est;
}
