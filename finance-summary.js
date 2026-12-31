(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SinistroFinanceiro = api;
})(globalThis, function () {
  const statusesFaturados = new Set([
    'ADF Com Pendência',
    'ADF Sem Pendência',
    'Finalizado S/ Pagamento'
  ]);

  function parseValor(valor) {
    if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
    let texto = String(valor ?? '').trim().replace(/[^\d.,-]/g, '');
    if (!texto || !/\d/.test(texto)) return 0;
    const negativo = texto.startsWith('-');
    texto = texto.replace(/-/g, '');

    const ultimaVirgula = texto.lastIndexOf(',');
    const ultimoPonto = texto.lastIndexOf('.');
    let normalizado;
    if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
      if (ultimaVirgula > ultimoPonto) {
        normalizado = texto.replace(/\./g, '').replace(',', '.');
      } else {
        normalizado = texto.replace(/,/g, '');
      }
    } else if (ultimaVirgula >= 0) {
      normalizado = texto.replace(/\./g, '').replace(',', '.');
    } else {
      const partes = texto.split('.');
      if (partes.length === 1) normalizado = texto;
      else {
        const decimais = partes.at(-1);
        if (decimais.length === 2) normalizado = partes.slice(0, -1).join('') + '.' + decimais;
        else normalizado = partes.join('');
      }
    }

    const numero = Number((negativo ? '-' : '') + normalizado);
    return Number.isFinite(numero) ? numero : 0;
  }

  const dinheiro = (valor) => Math.max(0, parseValor(valor));
  const arredondarCentavos = (valor) => Math.round((valor + Number.EPSILON) * 100) / 100;

  function classificarSinistro(registro = {}) {
    const total = dinheiro(registro.valor);
    const status = String(registro.status || '');
    const motivos = [];

    if (registro.seguro === 'Não') motivos.push('Seguro não aberto');
    if (statusesFaturados.has(status)) motivos.push(status);

    if (registro.seguro === 'Não' || statusesFaturados.has(status)) {
      if (registro.motivoSeguro) motivos.push(String(registro.motivoSeguro));
      if (registro.motivoStatus) motivos.push(String(registro.motivoStatus));
      if (!motivos.length) motivos.push('Valor sem cobertura de seguro');
      return { total, faturado: total, coberto: 0, emAcompanhamento: 0, categoria: 'faturado', motivos };
    }

    if (status === 'Finalizado Pago') {
      const informado = registro.valorCoberto !== undefined && registro.valorCoberto !== null && registro.valorCoberto !== '';
      const coberto = Math.min(total, informado ? dinheiro(registro.valorCoberto) : total);
      const faturado = arredondarCentavos(Math.max(0, total - coberto));
      if (faturado > 0) motivos.push('Diferença não coberta pelo seguro');
      if (registro.motivoStatus) motivos.push(String(registro.motivoStatus));
      return { total, faturado, coberto, emAcompanhamento: 0, categoria: 'pago', motivos };
    }

    return { total, faturado: 0, coberto: 0, emAcompanhamento: total, categoria: 'aberto', motivos: [status || 'Aguardando definição do seguro'] };
  }

  function resumirSinistros(registros = []) {
    return registros.reduce((soma, registro) => {
      const r = classificarSinistro(registro);
      soma.quantidade += 1;
      soma.total = arredondarCentavos(soma.total + r.total);
      soma.faturado = arredondarCentavos(soma.faturado + r.faturado);
      soma.coberto = arredondarCentavos(soma.coberto + r.coberto);
      soma.emAcompanhamento = arredondarCentavos(soma.emAcompanhamento + r.emAcompanhamento);
      return soma;
    }, { quantidade: 0, total: 0, faturado: 0, coberto: 0, emAcompanhamento: 0 });
  }

  return { parseValor, classificarSinistro, resumirSinistros };
});
