// Testes do padrão Factory Method no Processador de Registos e dos serviços da Inven!RA.
// Executar com: npm test
const test = require('node:test');
const assert = require('node:assert');
const { criarAplicacao } = require('./server');
const { ErroTipoRegisto } = require('./processadorRegistos');
const T = require('./tratadoresRegisto');

test('criarTratador devolve o tratador concreto de cada tipo', () => {
  const { processadorRegistos } = criarAplicacao();
  const esperado = {
    instrucoes_abertas: T.TratadorInstrucoesAbertas,
    visita_iniciada: T.TratadorVisitaIniciada,
    observacao: T.TratadorObservacao,
    fotografia: T.TratadorFotografia,
    identificacao: T.TratadorIdentificacao,
    conclusao: T.TratadorConclusao
  };
  for (const [tipo, Classe] of Object.entries(esperado)) {
    const tratador = processadorRegistos.criarTratador(tipo);
    assert.ok(tratador instanceof Classe, tipo);
    assert.ok(tratador instanceof T.TratadorRegisto, `${tipo} segue a interface TratadorRegisto`);
  }
});

test('tipo desconhecido dá erro em vez de falhar o servidor', () => {
  const { processadorRegistos } = criarAplicacao();
  assert.throws(() => processadorRegistos.criarTratador('video'), ErroTipoRegisto);
});

test('processarLote confirma, rejeita e é idempotente', () => {
  const { processadorRegistos, repositorio } = criarAplicacao();
  const p = repositorio.guardarParticipacao('A1', 7, { praga_esperada: 'Ferrugem' });
  const lote = [
    { id: 'x1', tipo: 'visita_iniciada', momento: '2026-11-20T08:00:00Z' },
    { id: 'x2', tipo: 'observacao', momento: '2026-11-20T08:05:00Z', dados: { sintomas: 'pústulas' } },
    { id: 'x3', tipo: 'video', momento: '2026-11-20T08:06:00Z' },
    { id: 'x4', tipo: 'observacao', momento: '2026-11-20T08:07:00Z', dados: {} }
  ];
  const r1 = processadorRegistos.processarLote(p.id, lote);
  assert.deepStrictEqual(r1.confirmados, ['x1', 'x2']);
  assert.deepStrictEqual(r1.rejeitados.map(r => r.id), ['x3', 'x4']);

  const r2 = processadorRegistos.processarLote(p.id, lote.slice(0, 2)); // reenvio
  assert.deepStrictEqual(r2.confirmados, ['x1', 'x2']);
  assert.strictEqual(repositorio.lerRegistos(p.id, 'observacao').length, 1, 'o reenvio não duplica');
});

test('a fotografia guarda só a localidade', () => {
  const { processadorRegistos, repositorio } = criarAplicacao();
  const p = repositorio.guardarParticipacao('A2', 8, {});
  processadorRegistos.processarLote(p.id, [{ id: 'f1', tipo: 'fotografia', momento: '2026-11-20T08:00:00Z',
    dados: { foto: { conteudo: 'img', metadados: { gps: 'x' } }, localizacao: { lat: -25.96213, lon: 32.45891 } } }]);
  const [registo] = repositorio.lerRegistos(p.id, 'fotografia');
  assert.strictEqual(registo.dados.localidade, 'aprox. -25.96, 32.46');
  assert.ok(!JSON.stringify(registo).includes('-25.96213'));
});

test('os serviços da Inven!RA devolvem os analytics calculados a partir dos registos', async () => {
  const { app } = criarAplicacao();
  const servidor = app.listen(0);
  const base = `http://localhost:${servidor.address().port}`;
  try {
    const deploy = await (await fetch(`${base}/deploy-visita?activityID=teste-1`)).text();
    assert.strictEqual(deploy, `${base}/visita/teste-1`);
    const deployPost = await (await fetch(`${base}/deploy-visita/teste-2`, { method: 'POST' })).text();
    assert.strictEqual(deployPost, `${base}/visita/teste-2`);

    const resp = await fetch(`${base}/analytics-visita`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activityID: 'teste-1' })
    });
    const dados = await resp.json();
    assert.deepStrictEqual(dados.map(d => d.inveniraStdID), ['1001', '1002', '1003']);
    const valores = Object.fromEntries(dados[0].quantAnalytics.map(q => [q.name, q.value]));
    assert.deepStrictEqual(valores, {
      'Acedeu às instruções': true,
      'Iniciou a visita de campo': true,
      'Número de observações registadas': 6,
      'Fotografias submetidas': 6,
      'Identificação correta da praga': true,
      'Tempo total da atividade (minutos)': 74,
      'Atividade concluída': true
    });
    assert.strictEqual(dados[1].quantAnalytics[1].value, false);
    assert.deepStrictEqual(Object.keys(dados[0].quantAnalytics[0]), ['name', 'type', 'value']);
    assert.deepStrictEqual(dados[0].qualAnalytics.map(q => q.type), ['URL', 'URL', 'URL']);

    const relatorio = await fetch(dados[0].qualAnalytics[0].value);
    assert.strictEqual(relatorio.status, 200);
    assert.match(await relatorio.text(), /Observações \(6\)/);
  } finally {
    servidor.close();
  }
});

// ---------- Padrão Decorator: regras da configuração à volta dos tratadores ----------
const D = require('./decoradoresRegisto');

test('a configuração decide que decoradores embrulham o tratador', () => {
  const { processadorRegistos } = criarAplicacao();
  const config = { num_minimo_observacoes: '5', exige_fotografia: 'true', lista_pragas: 'Ferrugem, Lagarta do funil' };
  const conclusao = D.decorarSegundoConfiguracao('conclusao', processadorRegistos.criarTratador('conclusao'), config);
  assert.ok(conclusao instanceof D.ExigirMinimoObservacoes);
  assert.ok(conclusao.componente instanceof D.ExigirFotografias);
  assert.ok(conclusao.componente.componente instanceof T.TratadorConclusao);
  assert.ok(conclusao instanceof T.TratadorRegisto, 'o decorado continua a ser um TratadorRegisto');

  const semRegras = processadorRegistos.criarTratador('conclusao');
  assert.strictEqual(D.decorarSegundoConfiguracao('conclusao', semRegras, {}), semRegras);
  const obs = processadorRegistos.criarTratador('observacao');
  assert.strictEqual(D.decorarSegundoConfiguracao('observacao', obs, config), obs);
});

test('os decoradores recusam o que a configuração não permite e deixam passar o resto', () => {
  const { processadorRegistos, repositorio } = criarAplicacao();
  const p = repositorio.guardarParticipacao('A3', 9, {
    num_minimo_observacoes: 2, exige_fotografia: true, lista_pragas: 'Ferrugem'
  });
  const obs = (id, m) => ({ id, tipo: 'observacao', momento: `2026-11-20T08:${m}:00Z`, dados: { sintomas: 's' } });
  const foto = (id, m) => ({ id, tipo: 'fotografia', momento: `2026-11-20T08:${m}:30Z`,
    dados: { foto: { conteudo: 'x' }, localizacao: { localidade: 'Boane' } } });
  const concluir = id => ({ id, tipo: 'conclusao', momento: '2026-11-20T09:00:00Z', dados: { recomendacao: 'r' } });

  let r = processadorRegistos.processarLote(p.id, [
    obs('o1', 10), concluir('c1'),
    { id: 'i1', tipo: 'identificacao', momento: '2026-11-20T08:20:00Z', dados: { praga: 'Gafanhoto' } }
  ]);
  assert.deepStrictEqual(r.rejeitados.map(x => x.id), ['c1', 'i1']);
  assert.match(r.rejeitados[0].motivo, /mínimo é 2/);

  r = processadorRegistos.processarLote(p.id, [obs('o2', 30), concluir('c2')]);
  assert.match(r.rejeitados[0].motivo, /fotografias/, 'faltam fotografias');

  r = processadorRegistos.processarLote(p.id, [foto('f1', 11), foto('f2', 31), concluir('c3'),
    { id: 'i2', tipo: 'identificacao', momento: '2026-11-20T08:40:00Z', dados: { praga: 'ferrugem' } }]);
  assert.deepStrictEqual(r.rejeitados, []);
});

test('sem a exigência de fotografias, a conclusão passa só com o mínimo', () => {
  const { processadorRegistos, repositorio } = criarAplicacao();
  const p = repositorio.guardarParticipacao('A4', 10, { num_minimo_observacoes: '1', exige_fotografia: 'false' });
  const r = processadorRegistos.processarLote(p.id, [
    { id: 'o1', tipo: 'observacao', momento: '2026-11-20T08:00:00Z', dados: { sintomas: 's' } },
    { id: 'c1', tipo: 'conclusao', momento: '2026-11-20T08:30:00Z', dados: { recomendacao: 'r' } }
  ]);
  assert.deepStrictEqual(r.rejeitados, []);
});

test('o formando 1003 de exemplo mostra as regras nos analytics', async () => {
  const { app } = criarAplicacao();
  const servidor = app.listen(0);
  const base = `http://localhost:${servidor.address().port}`;
  try {
    const dados = await (await fetch(`${base}/analytics-visita`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activityID: 'teste-3' })
    })).json();
    const f = dados.find(d => d.inveniraStdID === '1003');
    const v = Object.fromEntries(f.quantAnalytics.map(q => [q.name, q.value]));
    assert.strictEqual(v['Número de observações registadas'], 3);
    assert.strictEqual(v['Identificação correta da praga'], false);
    assert.strictEqual(v['Atividade concluída'], false);
  } finally {
    servidor.close();
  }
});
