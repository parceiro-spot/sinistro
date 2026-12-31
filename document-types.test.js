const test = require('node:test');
const assert = require('node:assert/strict');
const { isFichaTxt, tipoDe } = require('./document-types.js');

test('reconhece ficha TXT tanto por nome simples quanto por objeto File-like', () => {
  assert.equal(isFichaTxt('ficha-sinistro.txt'), true);
  assert.equal(isFichaTxt({ name: 'ficha.text' }), true);
  assert.equal(isFichaTxt('demonstrativo.xlsx'), false);
});

test('classifica demonstrativos XLS/XLSX mesmo quando o nome não contém palavras-chave', () => {
  assert.equal(tipoDe('demonstrativo de prejuízo.xlsx'), 'demo');
  assert.equal(tipoDe('planilha.xlsx'), 'demo');
  assert.equal(tipoDe('relatorio.xls'), 'demo');
  assert.equal(tipoDe('demonstrativo.csv'), 'demo');
});

test('preserva o reconhecimento das categorias de documentos existentes', () => {
  assert.equal(tipoDe('GR - motorista.pdf'), 'gr');
  assert.equal(tipoDe('CRLV - placa.pdf'), 'crlv');
  assert.equal(tipoDe('notas fiscais.pdf'), 'nf');
  assert.equal(tipoDe('documento-sem-categoria.pdf'), 'outro');
});
