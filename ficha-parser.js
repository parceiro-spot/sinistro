(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SinistroFicha = api;
})(globalThis, function () {
  const normalizar = (value) => String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  function classificar(rotulo) {
    const r = normalizar(rotulo).replace(/[^A-Z0-9]+/g, ' ').trim();
    if (/^ID (DA )?ROTA$/.test(r)) return 'idRota';
    if (/^ID (DO )?MOTORISTA$/.test(r)) return 'idMot';
    if (/^ROTA NOME E ID$/.test(r)) return 'rotaComId';
    if (/^(OPERACAO|BASE)$/.test(r)) return 'base';
    if (/^POSSUI AJUDANTE$/.test(r)) return 'ajudante';
    if (/^AJUDANTE$/.test(r)) return 'ajNome';
    if (/^MOTORISTA$/.test(r)) return 'nome';
    if (/^DATA$/.test(r)) return 'data';
    if (/^TRANSPORTADORA$/.test(r)) return 'transportadora';
    if (/^LOGISTICA$/.test(r)) return 'logistica';
    if (/^CPF$/.test(r)) return 'cpf';
    if (/^CNH$/.test(r)) return 'cnh';
    if (/^TELEFONE$/.test(r)) return 'fone';
    if (/^PLACA$/.test(r)) return 'placa';
    if (/^VEICULO$/.test(r)) return 'veiculo';
    if (/^ADESIVADO$/.test(r)) return 'adesivado';
    if (/^LOCAL .*TRANSBORDO$/.test(r)) return 'localTransbordo';
    if (/^LOCAL/.test(r)) return 'local';
    if (/^HORARIO/.test(r)) return 'hora';
    if (/^QUANTIDADE .*COLET/.test(r)) return 'coletados';
    if (/^QUANTIDADE .*TOTAL|^TOTAL/.test(r)) return 'total';
    if (/^QUANTIDADE .*ENTREG|^ENTREG/.test(r)) return 'entregues';
    if (/^QUANTIDADE .*SINISTR|^SINISTR/.test(r)) return 'sinistrados';
    if (/^QUANTIDADE .*RECUPER|^RECUPER/.test(r)) return 'recuperados';
    if (/^VALOR/.test(r)) return 'valor';
    if (/^RELATO(?: DO)? (?:ACONTECIMENTO|SINISTRO)$/.test(r)) return 'relato';
    if (/^ROTA$/.test(r)) return 'rota';
    if (/^ROUBO OU FURTO$/.test(r)) return 'tipo';
    return '';
  }

  function lerValor(texto, decimal = false) {
    const capturado = String(texto).match(/-?\d[\d.,]*/)?.[0];
    if (!capturado) return '';
    if (!decimal) return Number.parseInt(capturado.replace(/[.,].*$/, ''), 10) || '';
    let n = capturado;
    const ponto = n.lastIndexOf('.');
    const virgula = n.lastIndexOf(',');
    if (ponto >= 0 && virgula >= 0) {
      n = virgula > ponto ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, '');
    } else if (virgula >= 0) {
      n = n.replace(/\./g, '').replace(',', '.');
    } else if ((n.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(n)) {
      n = n.replace(/\./g, '');
    }
    const resultado = Number(n);
    return Number.isFinite(resultado) ? resultado : '';
  }

  function limparValor(value) {
    return String(value ?? '').replace(/^[\s>#\-–—]+/, '').trim();
  }

  function lerFicha(texto, registro) {
    const linhas = String(texto ?? '').replace(/\r/g, '').split('\n');
    const obterLinha = (linha) => {
      const limpa = linha.trim().replace(/^[^\p{L}\p{N}]+/u, '');
      if (!limpa) return null;
      const separador = limpa.indexOf(':');
      if (separador >= 0) {
        const rotulo = limpa.slice(0, separador).trim();
        return { campo: classificar(rotulo), valor: limpa.slice(separador + 1).trim() };
      }
      const idSemDoisPontos = limpa.match(/^(ID\s+(?:DA\s+)?ROTA|ID\s+(?:DO\s+)?MOTORISTA)\s*#?\s*(\d+)$/i);
      if (idSemDoisPontos) return { campo: classificar(idSemDoisPontos[1]), valor: idSemDoisPontos[2] };
      return { campo: '', valor: '' };
    };

    const chavesNumericas = new Set(['total', 'entregues', 'coletados', 'sinistrados', 'recuperados']);
    for (let i = 0; i < linhas.length; i++) {
      const item = obterLinha(linhas[i]);
      if (!item?.campo) continue;
      let valor = limparValor(item.valor);

      if (item.campo === 'relato') {
        const relato = [valor, ...linhas.slice(i + 1)].map(x => x.trim()).filter(Boolean).join('\n').trim();
        if (relato) registro.relato = relato;
        break;
      }

      if (!valor) {
        let seguinte = i + 1;
        while (seguinte < linhas.length && !linhas[seguinte].trim()) seguinte++;
        const proximoItem = seguinte < linhas.length ? obterLinha(linhas[seguinte]) : null;
        if (seguinte < linhas.length && !proximoItem?.campo) {
          valor = linhas[seguinte].trim();
          i = seguinte;
        }
      }
      if (!valor) continue;

      const campo = item.campo;
      if (campo === 'data') {
        const data = valor.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
        if (data) registro.data = `${data[3]}-${data[2].padStart(2, '0')}-${data[1].padStart(2, '0')}`;
      } else if (campo === 'ajudante') {
        registro.ajudante = /^(SIM|S|YES|Y)\b/.test(normalizar(valor)) ? 'Sim' : 'Não';
      } else if (campo === 'ajNome') {
        if (!/^(NAO|NÃO|NO)\b/i.test(normalizar(valor))) {
          registro.ajNome = valor;
          registro.ajudante = 'Sim';
        }
      } else if (campo === 'rotaComId') {
        const m = valor.match(/^(.*?)\s+#?(\d{5,})$/);
        if (m) {
          registro.rota = m[1].replace(/^>/, '').trim();
          registro.idRota = m[2];
        } else {
          registro.rota = valor.replace(/^>/, '').trim();
        }
      } else if (campo === 'idRota') {
        registro.idRota = valor.replace(/^#/, '').trim();
      } else if (campo === 'rota') {
        registro.rota = valor.replace(/^>/, '').trim();
      } else if (campo === 'base') {
        registro.base = valor.trim().toUpperCase();
      } else if (campo === 'valor') {
        registro.valor = lerValor(valor, true);
      } else if (chavesNumericas.has(campo)) {
        registro[campo] = lerValor(valor);
      } else if (campo === 'logistica') {
        const n = normalizar(valor);
        registro.logistica = /SHOPEE/.test(n) ? 'Shopee' : /MERCADO LIVRE/.test(n) ? 'Mercado Livre' : valor;
      } else if (campo === 'transportadora') {
        registro.transportadora = 'PARCEIRO SPOT';
      } else {
        registro[campo] = valor;
      }
    }

    if (!registro.base) {
      const base = normalizar(texto).match(/\bE?(?:RJ|SP|BA|MG|ES)\d{1,2}\b/);
      if (base) registro.base = base[0];
    }
    registro.transportadora = 'PARCEIRO SPOT';
    const norm = normalizar(texto);
    if (/\bROUBO\b/.test(norm)) registro.tipo = 'Roubo';
    else if (/\bFURTO\b/.test(norm)) registro.tipo = 'Furto';
    return registro;
  }

  return { lerFicha };
});
