# Arquitetura e direção visual

## Arquitetura
Aplicação web estática em HTML, CSS e JavaScript, sem dependências de runtime. Dados e anexos permanecem no IndexedDB local do navegador. `ficha-parser.js` interpreta campos de texto; `document-types.js` identifica fichas `.txt` e classifica tipos/extensões; `finance-summary.js` normaliza moedas brasileiras e calcula a análise. Os módulos independentes são testados em Node. Fichas TXT são interpretadas, enquanto planilhas Excel/CSV são anexadas à categoria “Demonstrativo de prejuízo” como arquivo original, sem leitura automática das células. `valorCoberto` é opcional e compatível com registros antigos. Os arquivos principais ficam juntos na raiz do ZIP.

## Direção visual
Preservar a identidade Parceiro Spot: fundo claro, cartões brancos, azul-marinho institucional e verde-lima. O dashboard destaca quantidade de registros e total bruto em reais; abaixo aparecem “Acompanhamento” e “Sinistros recentes”. Na Análise Sinistro, faturado é vermelho, coberto é verde e em acompanhamento é âmbar; a linha mensal expansível preserva o total e mostra os sinistros que o compõem.

## Interações
- Escolher ou soltar `.txt` na captação lê e reconhece a ficha e abre os campos preenchidos para revisão e edição antes de salvar.
- Planilhas `.xls`, `.xlsx`, `.xlsm` e `.csv` podem ser adicionadas como demonstrativo; a planilha original fica anexada e não altera os campos financeiros até que seus dados sejam digitados ou importados de outro modo.
- Em “Ocorrência e Carga”, campos monetários aceitam vírgula decimal e exibem pontos de milhar e duas casas.
- Em Finalizado Pago, a cobertura em branco equivale ao total; valor parcial explícito calcula diferença faturada.
- Em seguro não aberto ou situações sem pagamento, classificar o total como faturado. Em andamento, manter aguardando definição.
- Manter abas claras, ações alinhadas à direita, feedback de salvamento e confirmação para exclusão.
