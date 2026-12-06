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
    assert.deepStrictEqual(dados.map(d => d.inveniraStdID), ['1001', '1002']);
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
