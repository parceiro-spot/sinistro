# Requisitos do produto

## Objetivo
Aprimorar o sistema Parceiro Spot para cadastrar e acompanhar sinistros, reconhecer fichas em texto e analisar valores faturados, cobertos pelo seguro ou em acompanhamento.

## Requisitos funcionais
- O dashboard inicial mostra somente a quantidade de sinistros e a soma do valor sinistrado; mantém a lista “Acompanhamento / Sinistros recentes”, sem valores por linha.
- Os valores aparecem em reais no padrão brasileiro, com ponto de milhar e vírgula decimal. O formulário preserva centavos.
- Ficha `.txt` escolhida pelo seletor ou solta na área de documentos é lida e reconhecida automaticamente; os campos preenchidos abrem para conferência e edição antes de salvar. A ficha não deve ser adicionada como documento avulso.
- A captação aceita texto colado, reconhece rótulos com emojis e acentos, valores monetários brasileiros e valores que continuam na linha seguinte; campos ausentes não são inventados.
- Os documentos aceitam PDF, imagens e planilhas `.xls`, `.xlsx`, `.xlsm` ou `.csv`. Planilhas reconhecidas como demonstrativo ficam classificadas em “Demonstrativo de prejuízo”. O sistema anexa a planilha original, mas não importa automaticamente valores das células do Excel para os campos do sinistro.
- O cadastro mantém abas para Formulário, Dados do sinistro e Documentos em PDF, além de ações de adicionar informações, salvar e excluir com confirmação.
- Documentos permanecem anexáveis, classificáveis e removíveis; são preservados pesquisa, filtros, análises e backup/restauração.
- Na Análise Sinistro, o total bruto representa todos os valores do período; faturado aparece em vermelho, coberto pelo seguro em verde e casos em andamento como aguardando definição.
- Contam como faturados seguro não aberto, ADF Com Pendência, ADF Sem Pendência ou Finalizado S/ Pagamento. Em Finalizado Pago, o valor total é considerado coberto por padrão; cobertura parcial pode ser informada, e a diferença fica faturada.
- O resumo mensal é expansível e mostra quantidade, valor bruto e detalhes de cada sinistro, incluindo dados e motivo disponível.
- Os registros e anexos ficam no IndexedDB deste navegador, sem login ou sincronização entre navegadores.

## Restrições e compatibilidade
Preservar os registros existentes, a identidade visual e o armazenamento local. `valorCoberto` é opcional e compatível com dados antigos. Com Finalizado Pago e sem esse campo, considerar todo o sinistro coberto.
