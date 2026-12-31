const test = require('node:test');
const assert = require('node:assert/strict');
const { lerFicha } = require('./ficha-parser.js');

const fichaExemplo = `SINISTRO

🗒️ Operação: ERJ8
🗓️ Data: 09/12/2026
🚚 Transportadora: PARCEIRO SPOT
🆔 ID da rota:#489017194
📱 Rota: >T11_PM1
👤 Motorista: Maria Exemplo
🆔 ID Motorista: 5451241
🆔 CPF: 123.456.789-10
🪪 CNH: 07918856155
☎️ TELEFONE: 21 999795957
🔲 POSSUI AJUDANTE: NAO
👤 AJUDANTE:
🚘 Placa: HNP9A57
🚙 Veículo: Passeio
🏷️ Adesivado: Não
📍 Local (Endereço) do fato:
Rua de Exemplo, 100 - Centro, Cidade - RJ, 20000-000
📍 Local (Endereço) transbordo:
⌚ Horário da ocorrência aproximadamente: por volta das 18h
📦📦 Quantidade total de pacotes: 21
📦📬 Quantidade entregues: 6
📦📬 Quantidade coletados:
📦❌ Quantidade sinistrado: 12
📦 ✅ Quantidade recuperada: 3 unidades recuperadas
💰 💰 Valor do sinistro: 1.269,46

Relato do acontecimento: Relato em primeira linha.
Complemento do relato.`;

test('reconhece a ficha estruturada e preserva campos com continuação em outra linha', () => {
  const resultado = lerFicha(fichaExemplo, {});
  assert.equal(resultado.base, 'ERJ8');
  assert.equal(resultado.data, '2026-12-09');
  assert.equal(resultado.idRota, '489017194');
  assert.equal(resultado.rota, 'T11_PM1');
  assert.equal(resultado.nome, 'Maria Exemplo');
  assert.equal(resultado.idMot, '5451241');
  assert.equal(resultado.cpf, '123.456.789-10');
  assert.equal(resultado.ajudante, 'Não');
  assert.equal(resultado.placa, 'HNP9A57');
  assert.equal(resultado.local, 'Rua de Exemplo, 100 - Centro, Cidade - RJ, 20000-000');
  assert.equal(resultado.hora, 'por volta das 18h');
  assert.equal(resultado.total, 21);
  assert.equal(resultado.entregues, 6);
  assert.equal(resultado.sinistrados, 12);
  assert.equal(resultado.recuperados, 3);
  assert.equal(resultado.valor, 1269.46);
  assert.equal(resultado.relato, 'Relato em primeira linha.\nComplemento do relato.');
  assert.equal(resultado.transportadora, 'PARCEIRO SPOT');
});

test('não inventa campos ausentes e respeita valor digitado com ponto decimal', () => {
  const resultado = lerFicha('SINISTRO\nData: 02/01/2027\nValor: 1269.46', {});
  assert.equal(resultado.data, '2027-01-02');
  assert.equal(resultado.valor, 1269.46);
  assert.equal(resultado.seguro, undefined);
  assert.equal(resultado.logistica, undefined);
});
