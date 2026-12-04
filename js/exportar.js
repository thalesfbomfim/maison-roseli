// Monta o Excel completo a partir dos dados do app.
import * as C from './calc.js';
import { gerarXlsx } from './xlsx.js';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const r2 = (v) => Math.round(v * 100) / 100;

function mesesComMovimento(est) {
  const s = new Set();
  for (const lista of [est.vendas, est.compras, est.lancamentos, est.producoes]) for (const x of lista) if (x.data) s.add(x.data.slice(0, 7));
  return [...s].sort();
}

export function planilhasDoEstado(est) {
  const prod = new Map(est.produtos.map((p) => [p.id, p]));
  const ins = new Map(est.insumos.map((i) => [i.id, i]));
  const cli = new Map(est.clientes.map((c) => [c.id, c]));
  const out = [];

  // 1. Resumo mês a mês
  out.push({
    nome: 'Resumo por mês',
    colunas: [
      { titulo: 'Mês', largura: 16 }, { titulo: 'Nº de vendas', tipo: 'inteiro', largura: 12 },
      { titulo: 'Vendas', tipo: 'moeda' }, { titulo: 'Descontos', tipo: 'moeda' }, { titulo: 'Frete cobrado', tipo: 'moeda' },
      { titulo: 'Receita', tipo: 'moeda' }, { titulo: 'Custo dos produtos', tipo: 'moeda', largura: 18 },
      { titulo: 'Taxas cartão', tipo: 'moeda' }, { titulo: 'Impostos', tipo: 'moeda' }, { titulo: 'Despesas variáveis', tipo: 'moeda', largura: 18 }, { titulo: 'Custos fixos', tipo: 'moeda' },
      { titulo: 'LUCRO', tipo: 'moeda' }, { titulo: 'Margem', tipo: 'pct', largura: 10 },
      { titulo: 'Retiradas (salário)', tipo: 'moeda', largura: 18 }, { titulo: 'Compras de insumo', tipo: 'moeda', largura: 18 },
    ],
    linhas: mesesComMovimento(est).map((m) => {
      const [a, mm] = m.split('-').map(Number);
      const r = C.resumo(est, `${m}-01`, `${m}-31`);
      return [`${MESES[mm - 1]}/${a}`, r.nVendas, r2(r.vendasBrutas), r2(r.descontos), r2(r.frete), r2(r.receita), r2(r.cmv),
        r2(r.taxas), r2(r.impostos), r2(r.despesasVariaveis), r2(r.despesasFixas), r2(r.lucro), r.margem, r2(r.retiradas), r2(r.comprasInsumo)];
    }),
  });

  // 2. Lucro por produto (desde o começo)
  const geral = C.resumo(est, null, null);
  out.push({
    nome: 'Lucro por produto',
    colunas: [
      { titulo: 'Produto', largura: 40 }, { titulo: 'Linha', largura: 22 }, { titulo: 'Qtd vendida', tipo: 'inteiro', largura: 12 },
      { titulo: 'Receita', tipo: 'moeda' }, { titulo: 'Custo', tipo: 'moeda' }, { titulo: 'Lucro', tipo: 'moeda' }, { titulo: 'Margem', tipo: 'pct', largura: 10 },
      { titulo: 'Horas de trabalho', tipo: 'numero', largura: 16 }, { titulo: 'Lucro por hora', tipo: 'moeda', largura: 15 },
    ],
    linhas: geral.porProduto.map((p) => [p.nome, p.linha, p.qtd, r2(p.receita), r2(p.custo), r2(p.lucro), p.receita > 0 ? p.lucro / p.receita : 0, p.horas ? r2(p.horas) : '', p.lucroHora !== null ? r2(p.lucroHora) : '']),
  });

  // 3. Vendas (uma linha por pedido)
  const vendasOrd = [...est.vendas].sort((a, b) => (a.data < b.data ? -1 : 1));
  out.push({
    nome: 'Vendas',
    colunas: [
      { titulo: 'Data', tipo: 'data', largura: 12 }, { titulo: 'Cliente', largura: 24 }, { titulo: 'Itens', largura: 50 },
      { titulo: 'Subtotal', tipo: 'moeda' }, { titulo: 'Desconto', tipo: 'moeda' }, { titulo: 'Frete', tipo: 'moeda' },
      { titulo: 'Total', tipo: 'moeda' }, { titulo: 'Pagamento', largura: 18 }, { titulo: 'Taxa', tipo: 'moeda' },
      { titulo: 'Recebido?', largura: 11 }, { titulo: 'Observação', largura: 30 },
    ],
    linhas: vendasOrd.map((v) => [
      v.data, cli.get(v.clienteId)?.nome || '', (v.itens || []).map((it) => `${it.qtd}x ${prod.get(it.produtoId)?.nome || it.nome}`).join('; '),
      r2(C.subtotalVenda(v)), r2(+v.desconto || 0), r2(+v.frete || 0), r2(C.totalVenda(v)), C.PAGAMENTOS[v.pagamento] || v.pagamento,
      r2(+v.taxaValor || 0), v.recebido ? 'Sim' : 'NÃO', v.obs || '',
    ]),
  });

  // 4. Itens vendidos (bom para tabela dinâmica)
  const itens = [];
  for (const v of vendasOrd) {
    for (const it of v.itens || []) {
      const p = prod.get(it.produtoId);
      itens.push([v.data, cli.get(v.clienteId)?.nome || '', p?.nome || it.nome, p?.linha || '', it.qtd, r2(it.preco), r2(it.qtd * it.preco), r2(it.custoUnit), r2(it.qtd * (it.preco - it.custoUnit)), C.PAGAMENTOS[v.pagamento] || v.pagamento]);
    }
  }
  out.push({
    nome: 'Itens vendidos',
    colunas: [
      { titulo: 'Data', tipo: 'data', largura: 12 }, { titulo: 'Cliente', largura: 24 }, { titulo: 'Produto', largura: 40 },
      { titulo: 'Linha', largura: 22 }, { titulo: 'Qtd', tipo: 'inteiro', largura: 8 }, { titulo: 'Preço unit.', tipo: 'moeda' },
      { titulo: 'Total', tipo: 'moeda' }, { titulo: 'Custo unit.', tipo: 'moeda' }, { titulo: 'Lucro bruto', tipo: 'moeda' }, { titulo: 'Pagamento', largura: 18 },
    ],
    linhas: itens,
  });

  // 5. Produtos e ficha de custo
  out.push({
    nome: 'Produtos',
    colunas: [
      { titulo: 'Produto', largura: 40 }, { titulo: 'Linha', largura: 22 }, { titulo: 'Inspiração', largura: 22 }, { titulo: 'Tamanho', largura: 10 },
      { titulo: 'Preço de venda', tipo: 'moeda', largura: 15 }, { titulo: 'Custo por unidade', tipo: 'moeda', largura: 17 },
      { titulo: 'Lucro por unidade', tipo: 'moeda', largura: 17 }, { titulo: 'Margem', tipo: 'pct', largura: 10 },
      { titulo: 'Preço sugerido', tipo: 'moeda', largura: 15 }, { titulo: 'Minutos por unidade', tipo: 'numero', largura: 18 }, { titulo: 'Lucro por hora', tipo: 'moeda', largura: 15 },
      { titulo: 'Em estoque', tipo: 'numero', largura: 11 }, { titulo: 'Ativo?', largura: 8 },
    ],
    linhas: est.produtos.map((p) => {
      const a = C.analisePreco(est, p);
      return [p.nome, p.linha || '', p.inspiracao || '', p.tamanho || '', r2(a.preco), r2(a.custo), r2(a.lucro), a.margem, r2(a.sugerido), a.minutos ? r2(a.minutos) : '', a.lucroHora !== null ? r2(a.lucroHora) : '', C.estoqueProduto(est, p.id), p.ativo === false ? 'Não' : 'Sim'];
    }),
  });

  // 6. Insumos
  out.push({
    nome: 'Insumos',
    colunas: [
      { titulo: 'Insumo', largura: 36 }, { titulo: 'Categoria', largura: 20 }, { titulo: 'Em estoque', tipo: 'numero', largura: 12 },
      { titulo: 'Unidade', largura: 9 }, { titulo: 'Custo por unidade', tipo: 'moeda', largura: 17 }, { titulo: 'Custo por litro/kg', tipo: 'moeda', largura: 17 },
      { titulo: 'Valor em estoque', tipo: 'moeda', largura: 16 }, { titulo: 'Estoque mínimo', tipo: 'numero', largura: 14 },
    ],
    linhas: est.insumos.map((i) => {
      const q = C.estoqueInsumo(est, i.id);
      const cu = C.custoMedioInsumo(est, i.id);
      return [i.nome, i.categoria || '', q, i.unidade, Math.round(cu * 10000) / 10000, i.unidade === 'un' ? '' : r2(cu * 1000), r2(Math.max(0, q) * cu), +i.minimo || 0];
    }),
  });

  // 7. Compras
  out.push({
    nome: 'Compras',
    colunas: [
      { titulo: 'Data', tipo: 'data', largura: 12 }, { titulo: 'Insumo', largura: 36 }, { titulo: 'Quantidade', tipo: 'numero', largura: 12 },
      { titulo: 'Unidade', largura: 9 }, { titulo: 'Valor pago', tipo: 'moeda' }, { titulo: 'Fornecedor', largura: 24 },
    ],
    linhas: [...est.compras].sort((a, b) => (a.data < b.data ? -1 : 1)).map((c) => {
      const i = ins.get(c.insumoId);
      return [c.data, i?.nome || '(apagado)', c.qtd, i?.unidade || '', r2(c.valor), c.fornecedor || ''];
    }),
  });

  // 8. Produção
  out.push({
    nome: 'Produção',
    colunas: [
      { titulo: 'Data', tipo: 'data', largura: 12 }, { titulo: 'Produto', largura: 40 }, { titulo: 'Unidades', tipo: 'inteiro', largura: 10 },
      { titulo: 'Custo por unidade', tipo: 'moeda', largura: 17 }, { titulo: 'Custo total', tipo: 'moeda' },
    ],
    linhas: [...est.producoes].sort((a, b) => (a.data < b.data ? -1 : 1)).map((p) => [p.data, prod.get(p.produtoId)?.nome || '(apagado)', p.qtd, r2(p.custoUnit), r2(p.custoUnit * p.qtd)]),
  });

  // 9. Caixa (extrato)
  const movs = C.movimentosCaixa(est).reverse();
  let saldo = 0;
  out.push({
    nome: 'Caixa (extrato)',
    colunas: [
      { titulo: 'Data', tipo: 'data', largura: 12 }, { titulo: 'Descrição', largura: 44 }, { titulo: 'Categoria', largura: 22 },
      { titulo: 'Entrou', tipo: 'moeda' }, { titulo: 'Saiu', tipo: 'moeda' }, { titulo: 'Saldo', tipo: 'moeda' },
    ],
    linhas: movs.map((m) => { saldo += m.valor; return [m.data, m.descricao, m.categoria, m.valor > 0 ? r2(m.valor) : '', m.valor < 0 ? r2(-m.valor) : '', r2(saldo)]; }),
  });

  // 9b. Custos fixos cadastrados
  out.push({
    nome: 'Custos fixos',
    colunas: [{ titulo: 'Custo fixo', largura: 34 }, { titulo: 'Tipo', largura: 22 }, { titulo: 'Valor por mês', tipo: 'moeda', largura: 15 }],
    linhas: est.custosFixos.map((c) => [c.nome, c.categoria, r2(c.valor)]),
  });

  // 10. Clientes
  out.push({
    nome: 'Clientes',
    colunas: [
      { titulo: 'Nome', largura: 28 }, { titulo: 'WhatsApp', largura: 16 }, { titulo: 'Instagram', largura: 18 }, { titulo: 'Aniversário', tipo: 'data', largura: 12 },
      { titulo: 'Nº compras', tipo: 'inteiro', largura: 11 }, { titulo: 'Total comprado', tipo: 'moeda', largura: 15 }, { titulo: 'A receber', tipo: 'moeda' },
      { titulo: 'Última compra', tipo: 'data', largura: 13 }, { titulo: 'Observações', largura: 36 },
    ],
    linhas: est.clientes.map((c) => {
      const r = C.resumoCliente(est, c.id);
      return [c.nome, c.telefone || '', c.instagram || '', c.aniversario || '', r.n, r2(r.total), r2(r.aReceber), r.ultima || '', c.obs || ''];
    }).sort((a, b) => b[5] - a[5]),
  });

  return out;
}

export function excelDoEstado(est) {
  return gerarXlsx(planilhasDoEstado(est));
}
