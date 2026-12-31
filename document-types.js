(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SinistroDocumentos = api;
})(globalThis, function () {
  const normalizar = (texto) => String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  function extensao(nome) {
    return /\.([a-z0-9]+)$/i.exec(String(nome ?? ''))?.[1]?.toUpperCase() || '';
  }

  function isFichaTxt(arquivoOuNome) {
    const nome = typeof arquivoOuNome === 'string' ? arquivoOuNome : arquivoOuNome?.name;
    return /\.(?:TXT|TEXT)$/i.test(String(nome ?? ''));
  }

  function tipoDe(nome) {
    const texto = String(nome ?? '');
    const ext = extensao(texto);
    const normalizado = normalizar(texto.replace(/\.[^.]+$/, '')).replace(/[_.]+/g, ' ');
    const ajudante = /AJUDANTE/.test(normalizado);

    if (/DEMONSTRATIVO|DEMONSTRACAO|PREJUIZO|\bDEMO\b/.test(normalizado)) return 'demo';
    if (/NOTAS? FISC/.test(normalizado)) return 'nf';
    if (/CARTA/.test(normalizado)) return ajudante ? 'aj_carta' : 'carta';
    if (/CONTRATO/.test(normalizado)) return ajudante ? 'aj_contrato' : 'contrato';
    if (/\bGR\b/.test(normalizado)) return /PLACA/.test(normalizado) ? 'gr_placa' : ajudante ? 'aj_gr' : 'gr';
    if (/CRLV/.test(normalizado)) return 'crlv';
    if (/\bCNH\b/.test(normalizado)) return 'cnh';
    if (/\bRG\b/.test(normalizado)) return 'aj_rg';
    if (/\bB ?O\b|BOLETIM/.test(normalizado)) return 'bo';
    if (['XLS', 'XLSX', 'XLSM', 'CSV'].includes(ext)) return 'demo';
    return 'outro';
  }

  return { extensao, isFichaTxt, tipoDe };
});
