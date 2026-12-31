const test = require('node:test');
const assert = require('node:assert/strict');
const { parseValor, classificarSinistro, resumirSinistros } = require('./finance-summary.js');

test('seguro não aberto e ADF sem pagamento entram como faturados em vermelho', () => {
  const semSeguro = classificarSinistro({ valor: 1000, seguro: 'Não', motivoSeguro: 'Sem abertura' });
  const adf = classificarSinistro({ valor: 250, seguro: 'Sim', status: 'ADF Com Pendência' });
  const adfSemPendencia = classificarSinistro({ valor: 300, seguro: 'Sim', status: 'ADF Sem Pendência' });
  const finalizadoSemPagamento = classificarSinistro({ valor: 90, status: 'Finalizado S/ Pagamento' });
  assert.deepEqual([semSeguro.faturado, semSeguro.coberto, semSeguro.categoria], [1000, 0, 'faturado']);
  assert.deepEqual([adf.faturado, adf.coberto], [250, 0]);
  assert.deepEqual([adfSemPendencia.faturado, adfSemPendencia.coberto], [300, 0]);
  assert.deepEqual([finalizadoSemPagamento.faturado, finalizadoSemPagamento.coberto], [90, 0]);
  assert.ok(semSeguro.motivos.includes('Sem abertura'));
});

test('finalizado pago considera coberto o total, exceto quando há valor parcial informado', () => {
  const pago = classificarSinistro({ valor: 1200, seguro: 'Sim', status: 'Finalizado Pago' });
  const parcial = classificarSinistro({ valor: 1200, seguro: 'Sim', status: 'Finalizado Pago', valorCoberto: 800 });
  assert.deepEqual([pago.faturado, pago.coberto], [0, 1200]);
  assert.deepEqual([parcial.faturado, parcial.coberto], [400, 800]);
  assert.equal(parcial.motivos[0], 'Diferença não coberta pelo seguro');
});

test('Andamento fica aguardando definição e não é contado como faturado nem coberto', () => {
  const andamento = classificarSinistro({ valor: 500, seguro: 'Sim', status: 'Andamento' });
  assert.deepEqual([andamento.faturado, andamento.coberto, andamento.emAcompanhamento], [0, 0, 500]);
});

test('resumo agrega total sinistrado e as três destinações sem perder a quantidade de casos', () => {
  const resumo = resumirSinistros([
    { valor: 1000, seguro: 'Não' },
    { valor: 1200, status: 'Finalizado Pago' },
    { valor: 500, seguro: 'Sim', status: 'Andamento' }
  ]);
  assert.deepEqual(resumo, { quantidade: 3, total: 2700, faturado: 1000, coberto: 1200, emAcompanhamento: 500 });
});

test('interpreta e soma valores brasileiros preservando ponto de milhar e centavos', () => {
  assert.equal(parseValor('R$ 31.923,97'), 31923.97);
  assert.equal(parseValor('31923.97'), 31923.97);
  assert.equal(parseValor('1.234.567,89'), 1234567.89);
  const resumo = resumirSinistros([
    { valor: 'R$ 31.923,97', seguro: 'Não' },
    { valor: '0,03', status: 'Finalizado Pago' }
  ]);
  assert.equal(resumo.total, 31924);
  assert.equal(resumo.faturado, 31923.97);
  assert.equal(resumo.coberto, 0.03);
});
