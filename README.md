# Registro de Sinistros — Parceiro Spot

Aplicativo estático em português para cadastrar sinistros, importar fichas em texto, organizar documentos e analisar valores por mês. Os arquivos principais (`index.html`, `style.css`, `app.js`, `ficha-parser.js`, `document-types.js` e `finance-summary.js`) e as imagens ficam juntos na raiz do projeto, sem pastas.

## Executar localmente

Não há dependências de runtime. Com Python, extraia o ZIP e execute na pasta:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000`. Para os testes automatizados, execute `npm test` (Node.js 18 ou superior).

## Reconhecimento de arquivos

Selecione ou solte a ficha `.txt` na captação: o sistema identifica o texto, preenche o formulário e abre os campos para conferência. PDF, imagens e arquivos `.xls`, `.xlsx`, `.xlsm` e `.csv` podem ser anexados. Planilhas ficam classificadas como **Demonstrativo de prejuízo** e são guardadas como arquivo original; seus valores e células não são importados automaticamente para os campos do sinistro.

## Preencher manualmente

No topo da captação rápida, digite o nome do motorista. O sistema abre a aba **Formulário** para você preencher.

## Dashboard e valores

O painel inicial mostra quantidade de sinistros registrados e valor sinistrado agregado. A lista de acompanhamento não mostra valores por sinistro. Valores monetários seguem o padrão brasileiro, por exemplo `31.923,97` ou `R$ 31.923,97`.

## Regras financeiras

Seguro não aberto, `ADF Com Pendência`, `ADF Sem Pendência` e `Finalizado S/ Pagamento` contam como faturados. `Finalizado Pago` conta como coberto; se a cobertura for parcial, informe **Valor coberto pelo seguro** para calcular a diferença faturada. Se esse campo ficar vazio, o sistema considera o total coberto. Casos em andamento aparecem como “Aguardando definição”. O total mensal continua sendo o valor bruto de todos os sinistros do mês.

## Dados e publicação

Os registros e documentos ficam no IndexedDB local do navegador. Não há sincronização automática entre computadores ou perfis do navegador; use **Baixar backup** e **Restaurar backup** para transferir dados. O projeto pode ser hospedado em qualquer provedor estático, incluindo GitHub Pages.
