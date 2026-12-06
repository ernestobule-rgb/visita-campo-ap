// Componente "Repositório": guarda instâncias, participações, registos e analytics.
// Nesta fase os dados ficam em memória. O repositório é criado uma vez, no arranque do servidor
// (server.js), e passado aos componentes que o usam, em vez de cada um o importar.

function criarRepositorio() {
  const instancias = new Map();
  const participacoes = new Map();
  const registos = new Map();   // participacaoID -> Map(idRegisto -> registo)
  const analytics = new Map();  // participacaoID -> estado dos analytics

  return {
    guardarInstancia(activityID) {
      if (!instancias.has(activityID)) {
        instancias.set(activityID, { activityID, criadaEm: new Date().toISOString() });
      }
      return instancias.get(activityID);
    },

    lerInstancia(activityID) {
      return instancias.get(activityID) || null;
    },

    // Uma participação por formando em cada instância, com a configuração recebida da Inven!RA.
    guardarParticipacao(activityID, stdID, config) {
      const id = `${activityID}/${stdID}`;
      if (!participacoes.has(id)) {
        participacoes.set(id, { id, activityID, stdID: Number(stdID), config: config || {} });
        registos.set(id, new Map());
      }
      return participacoes.get(id);
    },

    lerParticipacao(participacaoID) {
      return participacoes.get(participacaoID) || null;
    },

    listarParticipacoes(activityID) {
      return [...participacoes.values()].filter(p => p.activityID === activityID);
    },

    existeRegisto(participacaoID, idRegisto) {
      return Boolean(registos.get(participacaoID)?.has(idRegisto));
    },

    guardarRegisto(participacaoID, registo) {
      registos.get(participacaoID).set(registo.id, registo);
    },

    lerRegistos(participacaoID, tipo) {
      const todos = [...(registos.get(participacaoID)?.values() || [])];
      return tipo ? todos.filter(r => r.tipo === tipo) : todos;
    },

    lerAnalytics(participacaoID) {
      return analytics.get(participacaoID) || null;
    },

    guardarAnalytics(participacaoID, estado) {
      analytics.set(participacaoID, estado);
    }
  };
}

module.exports = { criarRepositorio };
