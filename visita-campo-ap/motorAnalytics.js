// Componente "Motor de Analytics": recebe os eventos do Processador de Registos e mantém
// os analytics de cada participação. Não conhece o formato da Inven!RA: a conversão é feita
// na API Inven!RA (apiInvenra.js).

const QUALITATIVOS = [
  { nome: 'Relatório da visita', slug: 'relatorio' },
  { nome: 'Recomendação ao produtor', slug: 'recomendacao' },
  { nome: 'Data da última sincronização', slug: 'sincronizacao' }
];

const QUANTITATIVOS = [
  { nome: 'Acedeu às instruções', tipo: 'boolean', chave: 'instrucoes' },
  { nome: 'Iniciou a visita de campo', tipo: 'boolean', chave: 'iniciou' },
  { nome: 'Número de observações registadas', tipo: 'integer', chave: 'observacoes' },
  { nome: 'Fotografias submetidas', tipo: 'integer', chave: 'fotografias' },
  { nome: 'Identificação correta da praga', tipo: 'boolean', chave: 'correta' },
  { nome: 'Tempo total da atividade (minutos)', tipo: 'integer', chave: 'minutos' },
  { nome: 'Atividade concluída', tipo: 'boolean', chave: 'concluida' }
];

function estadoInicial() {
  return {
    instrucoes: false, iniciou: false, inicio: null, observacoes: 0, fotografias: 0,
    correta: false, minutos: 0, concluida: false, recomendacao: null, ultimaSincronizacao: null
  };
}

const normalizar = texto => String(texto || '').trim().toLowerCase();

// Como cada evento altera o estado. O momento usado é o da ação no terreno, não o da receção.
const ATUALIZAR = {
  instrucoes_abertas: (e) => { e.instrucoes = true; },
  visita_iniciada: (e, ev) => { e.iniciou = true; e.inicio = e.inicio || ev.momento; },
  observacao: (e) => { e.observacoes += 1; },
  fotografia: (e) => { e.fotografias += 1; },
  identificacao: (e, ev, config) => {
    e.correta = Boolean(config.praga_esperada) &&
      normalizar(ev.dados.praga) === normalizar(config.praga_esperada);
  },
  conclusao: (e, ev) => {
    e.concluida = true;
    e.recomendacao = ev.dados.recomendacao;
    if (e.inicio) e.minutos = Math.round((new Date(ev.momento) - new Date(e.inicio)) / 60000);
  },
  sincronizacao: (e, ev) => { e.ultimaSincronizacao = ev.momento; }
};

function criarMotorAnalytics(repositorio) {
  return {
    // Definição dos analytics: quantitativos {nome, tipo}; qualitativos {nome, slug}.
    definirAnalytics() {
      return {
        quantitativos: QUANTITATIVOS.map(({ nome, tipo }) => ({ nome, tipo })),
        qualitativos: QUALITATIVOS.map(({ nome, slug }) => ({ nome, slug }))
      };
    },

    publicarEvento(participacao, evento) {
      const estado = repositorio.lerAnalytics(participacao.id) || estadoInicial();
      const atualizar = ATUALIZAR[evento.tipo];
      if (atualizar) atualizar(estado, evento, participacao.config);
      repositorio.guardarAnalytics(participacao.id, estado);
    },

    // Resultados de cada formando de uma instância, em formato interno.
    calcularResultados(activityID) {
      return repositorio.listarParticipacoes(activityID).map(p => {
        const estado = repositorio.lerAnalytics(p.id) || estadoInicial();
        return {
          stdID: p.stdID,
          quantitativos: QUANTITATIVOS.map(q => ({ nome: q.nome, tipo: q.tipo, valor: estado[q.chave] })),
          qualitativos: QUALITATIVOS.map(q => ({ nome: q.nome, slug: q.slug }))
        };
      });
    },

    lerEstado(participacaoID) {
      return repositorio.lerAnalytics(participacaoID) || estadoInicial();
    },

    qualitativo(slug) {
      return QUALITATIVOS.find(q => q.slug === slug) || null;
    }
  };
}

module.exports = { criarMotorAnalytics };
