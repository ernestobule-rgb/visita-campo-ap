// Componente "Gestor de Instâncias": cria uma instância por activityID no deploy.
const { lotesExemplo } = require('./dadosExemplo');

function criarGestorInstancias({ repositorio, processadorRegistos }) {
  // Enquanto não há participações reais, a instância recebe as participações de exemplo.
  function carregarExemplo(activityID) {
    for (const lote of lotesExemplo()) {
      const participacao = repositorio.guardarParticipacao(activityID, lote.stdID, lote.config);
      processadorRegistos.processarLote(participacao.id, lote.registos);
    }
  }

  function garantirInstancia(activityID) {
    if (!repositorio.lerInstancia(activityID)) {
      repositorio.guardarInstancia(activityID);
      carregarExemplo(activityID);
    }
  }

  return {
    criarInstancia(activityID, baseUrl) {
      garantirInstancia(activityID);
      return `${baseUrl}/visita/${encodeURIComponent(activityID)}`;
    },

    // Usado também pelos analytics: depois de um reinício do servidor, a instância volta a existir.
    garantirInstancia
  };
}

module.exports = { criarGestorInstancias };
