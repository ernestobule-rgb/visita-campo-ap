// Componente "Processador de Registos": trata os lotes de registos enviados pela app de campo.
// Aplica o padrão Factory Method na variante parametrizada (Gamma et al., 1995): o método
// criarTratador(tipo) decide que tratador concreto criar, e processarLote() só conhece a interface
// TratadorRegisto. Um tipo de registo novo é mais um caso em criarTratador, ou uma subclasse que
// o redefine, sem alterar processarLote().
const {
  ErroRegisto,
  TratadorInstrucoesAbertas,
  TratadorVisitaIniciada,
  TratadorObservacao,
  TratadorFotografia,
  TratadorIdentificacao,
  TratadorConclusao
} = require('./tratadoresRegisto');
const { decorarSegundoConfiguracao } = require('./decoradoresRegisto');

class ErroTipoRegisto extends ErroRegisto {
  constructor(tipo) {
    super(`Tipo de registo desconhecido: ${tipo}`);
    this.tipo = tipo;
  }
}

class ProcessadorRegistos {
  constructor({ repositorio, motorAnalytics, armazemEvidencias }) {
    this.repositorio = repositorio;
    this.motorAnalytics = motorAnalytics;
    this.armazemEvidencias = armazemEvidencias;
  }

  // Factory Method parametrizado.
  criarTratador(tipo) {
    switch (tipo) {
      case 'instrucoes_abertas': return new TratadorInstrucoesAbertas();
      case 'visita_iniciada': return new TratadorVisitaIniciada();
      case 'observacao': return new TratadorObservacao();
      case 'fotografia': return new TratadorFotografia();
      case 'identificacao': return new TratadorIdentificacao();
      case 'conclusao': return new TratadorConclusao();
      default: throw new ErroTipoRegisto(tipo);
    }
  }

  // Idempotente por participação e identificador do registo: um reenvio não volta a ser tratado.
  // Devolve os registos confirmados (que a app pode retirar da fila) e os rejeitados, com o motivo.
  processarLote(participacaoID, registos) {
    const participacao = this.repositorio.lerParticipacao(participacaoID);
    if (!participacao) throw new ErroRegisto(`Participação desconhecida: ${participacaoID}`);

    const confirmados = [];
    const rejeitados = [];
    for (const registo of registos) {
      if (this.repositorio.existeRegisto(participacaoID, registo.id)) {
        confirmados.push(registo.id);
        continue;
      }
      try {
        // Criação (Factory Method) e, num passo separado, as regras da configuração (Decorator).
        const tratador = decorarSegundoConfiguracao(
          registo.tipo, this.criarTratador(registo.tipo), participacao.config
        );
        const evento = tratador.tratar(registo, {
          participacao, repositorio: this.repositorio, armazemEvidencias: this.armazemEvidencias
        });
        this.repositorio.guardarRegisto(participacaoID, { id: registo.id, ...evento });
        this.motorAnalytics.publicarEvento(participacao, evento);
        confirmados.push(registo.id);
      } catch (erro) {
        if (!(erro instanceof ErroRegisto)) throw erro;
        rejeitados.push({ id: registo.id, motivo: erro.message });
      }
    }
    this.motorAnalytics.publicarEvento(participacao, {
      tipo: 'sincronizacao', momento: new Date().toISOString(), dados: {}
    });
    return { confirmados, rejeitados };
  }
}

module.exports = { ProcessadorRegistos, ErroTipoRegisto };
