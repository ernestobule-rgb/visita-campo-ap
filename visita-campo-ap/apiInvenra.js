// Componente "API Inven!RA": recebe os pedidos da especificação e delega
// nos componentes internos (ver diagrama de componentes, E1–E6).
const express = require('express');

function baseUrl(req) {
  return process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
}

// Conversão para o formato da especificação «Activity Providers na Inven!RA».
// É o único sítio do servidor que conhece esse formato.
function listaParaInvenra(def) {
  return {
    qualAnalytics: def.qualitativos.map(q => ({ name: q.nome, type: 'URL' })),
    quantAnalytics: def.quantitativos.map(q => ({ name: q.nome, type: q.tipo }))
  };
}

// Cada analítica qualitativa é do tipo URL: aponta para uma página com o conteúdo dessa analítica,
// para esse formando, nessa atividade.
function resultadosParaInvenra(resultados, activityID, b) {
  return resultados.map(r => ({
    inveniraStdID: String(r.stdID),
    quantAnalytics: r.quantitativos.map(q => ({ name: q.nome, type: q.tipo, value: q.valor })),
    qualAnalytics: r.qualitativos.map(q => ({
      name: q.nome,
      type: 'URL',
      value: `${b}/analytic/${encodeURIComponent(q.slug)}/${encodeURIComponent(activityID)}/${encodeURIComponent(String(r.stdID))}`
    }))
  }));
}

function criarApiInvenra({ configurador, gestorInstancias, motorAnalytics, geradorRelatorio }) {
  const router = express.Router();

  // Ficheiro de registo da atividade.
  router.get('/registo-visita.json', (req, res) => {
    const b = baseUrl(req);
    res.json({
      name: 'Visita de Campo Guiada',
      config_url: `${b}/configuracao-visita.html`,
      json_params_url: `${b}/json-params-visita`,
      user_url: `${b}/deploy-visita`,
      analytics_url: `${b}/analytics-visita`,
      analytics_list_url: `${b}/lista-analytics-visita`
    });
  });

  // E1 — config_url: página de configuração (C1 gerarPaginaConfig).
  router.get('/configuracao-visita.html', (req, res) => {
    res.type('html').send(configurador.gerarPaginaConfig());
  });

  // E2 — json_params_url: lista de parâmetros (C1 obterParametros).
  router.get('/json-params-visita', (req, res) => {
    res.json(configurador.obterParametros());
  });

  // E3 — user_url: deploy de uma instância (C3 criarInstancia).
  // A especificação indica que recebe o identificador da instância e devolve um URL.
  // Como não fixa a forma de envio, aceita GET ou POST, com o identificador no caminho
  // (/deploy-visita/<id>), na query (?activityID=) ou no corpo.
  function deploy(req, res) {
    const id = req.params.activityID || req.query.activityID || (req.body && req.body.activityID);
    if (!id) {
      return res.status(400).json({ erro: 'Falta o parâmetro activityID.' });
    }
    res.type('text/plain').send(gestorInstancias.criarInstancia(String(id), baseUrl(req)));
  }
  router.get('/deploy-visita', deploy);
  router.post('/deploy-visita', deploy);
  router.get('/deploy-visita/:activityID', deploy);
  router.post('/deploy-visita/:activityID', deploy);

  // E5 — analytics_list_url: lista de analytics (C9 definirAnalytics).
  router.get('/lista-analytics-visita', (req, res) => {
    res.json(listaParaInvenra(motorAnalytics.definirAnalytics()));
  });

  // E6 — analytics_url: analytics de todos os formandos de uma instância (C9 calcularResultados).
  router.post('/analytics-visita', (req, res) => {
    const activityID = req.body && req.body.activityID;
    if (!activityID) {
      return res.status(400).json({ erro: 'Falta activityID no corpo do pedido.' });
    }
    const id = String(activityID);
    gestorInstancias.garantirInstancia(id);
    res.json(resultadosParaInvenra(motorAnalytics.calcularResultados(id), id, baseUrl(req)));
  });

  // E7 — páginas das analíticas qualitativas (URL devolvidos em qualAnalytics).
  router.get('/analytic/:slug/:activityID/:stdID', (req, res) => {
    gestorInstancias.garantirInstancia(req.params.activityID);
    const html = geradorRelatorio.paginaQualitativa(req.params.slug, req.params.activityID, req.params.stdID);
    if (!html) return res.status(404).send('Analítica não encontrada.');
    res.type('html').send(html);
  });

  // E4 — acesso do formando ("Provide activity"): fica para uma fase posterior.
  // Por agora, o URL devolvido no deploy responde a qualquer método com 501.
  router.all('/visita/:activityID', (req, res) => {
    res.status(501).json({
      activityID: req.params.activityID,
      erro: 'Acesso do formando («Provide activity») ainda não implementado nesta fase do projeto.'
    });
  });

  return router;
}

module.exports = { criarApiInvenra };
