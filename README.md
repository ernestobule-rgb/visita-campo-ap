# Activity Provider «Visita de Campo Guiada» (Inven!RA)

Projeto da UC 22304 Arquitetura e Padrões de Software (MEIW, Universidade Aberta).
Autor: José Ernesto Constantino Bule.

Servidor RESTful que responde aos serviços de um Activity Provider definidos na especificação
«Activity Providers na Inven!RA».

## Serviços

| Serviço | Método e caminho | Componente (arquitetura) |
|---|---|---|
| Ficheiro de registo | `GET /registo-visita.json` | API Inven!RA |
| config_url | `GET /configuracao-visita.html` | Configurador |
| json_params_url | `GET /json-params-visita` | Configurador |
| user_url (deploy) | `GET` ou `POST` em `/deploy-visita/<activityID>` ou `/deploy-visita?activityID=...` | Gestor de Instâncias |
| analytics_list_url | `GET /lista-analytics-visita` | Motor de Analytics |
| analytics_url | `POST /analytics-visita` com `{"activityID": "..."}` | Motor de Analytics |

- A página de configuração tem os campos `cultura`, `instrucoes`, `lista_pragas`, `praga_esperada`,
  `num_minimo_observacoes` e `exige_fotografia`, que a Inven!RA recolhe pelo nome. Não tem botão de guardar.
- O deploy devolve, em texto, o URL de acesso à instância: `/visita/<activityID>`.
- Os analytics seguem o formato da especificação, `{name, type, value}`. As analíticas qualitativas são
  do tipo `URL` e apontam para páginas com o resultado de cada formando:
  `GET /analytic/<analitica>/<activityID>/<stdID>`.
- A conversão para o formato da Inven!RA é feita só na API Inven!RA (`apiInvenra.js`).
- O acesso do formando («Provide activity») fica para uma fase posterior do projeto;
  por agora, o URL `/visita/<activityID>` responde com o código 501.

## Padrão de criação: Factory Method (variante parametrizada)

A app de campo envia lotes de registos de seis tipos: `instrucoes_abertas`, `visita_iniciada`,
`observacao`, `fotografia`, `identificacao` e `conclusao`. Cada tipo é tratado de forma diferente
(por exemplo, a fotografia passa pelo Armazém de Evidências, que guarda só a localidade).

- **Criador:** `ProcessadorRegistos` (`processadorRegistos.js`). O método `criarTratador(tipo)` é o
  factory method: recebe o tipo do registo e devolve o tratador concreto.
- **Produto:** `TratadorRegisto` (`tratadoresRegisto.js`), com a operação `tratar(registo, contexto)`,
  que devolve o evento a publicar no Motor de Analytics.
- **Produtos concretos:** `TratadorInstrucoesAbertas`, `TratadorVisitaIniciada`, `TratadorObservacao`,
  `TratadorFotografia`, `TratadorIdentificacao` e `TratadorConclusao`.

`processarLote()` só conhece a interface `TratadorRegisto`. Um tipo novo é mais um caso em
`criarTratador`, ou uma subclasse de `ProcessadorRegistos` que o redefine, sem alterar `processarLote()`.
Um tipo desconhecido é rejeitado com o motivo, e o resto do lote continua a ser processado.
O processamento é idempotente: um registo reenviado (mesmo identificador) não volta a ser tratado.

Enquanto a sincronização da app de campo não está implementada, cada instância recebe dois formandos
de exemplo (`dadosExemplo.js`), cujos registos passam pelo Processador de Registos como passariam os reais.
Os analytics devolvidos à Inven!RA são calculados a partir desses registos.

## Estrutura

    server.js                   arranque: cria os componentes uma vez e liga-os entre si
    apiInvenra.js               pedidos da Inven!RA e conversão de formato
    configurador.js             parâmetros e página de configuração
    gestorInstancias.js         criação de instâncias no deploy
    processadorRegistos.js      Processador de Registos (criador, com o factory method)
    tratadoresRegisto.js        tratadores dos tipos de registo (produtos)
    armazemEvidencias.js        fotografias, só com a localidade
    motorAnalytics.js           analytics calculados a partir dos eventos
    geradorRelatorio.js         páginas das analíticas qualitativas
    repositorio.js              armazenamento em memória
    dadosExemplo.js             registos de dois formandos de exemplo
    processadorRegistos.test.js testes

## Executar e testar localmente

    npm install
    npm start      # servidor em http://localhost:3000
    npm test       # testes do padrão e dos serviços

## Testar no servidor

    curl https://<domínio>/registo-visita.json
    curl https://<domínio>/json-params-visita
    curl "https://<domínio>/deploy-visita?activityID=visita-0042"
    curl https://<domínio>/lista-analytics-visita
    curl -X POST -H "Content-Type: application/json" -d '{"activityID":"visita-0042"}' https://<domínio>/analytics-visita

