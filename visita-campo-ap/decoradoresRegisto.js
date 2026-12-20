// Padrão de estrutura Decorator (Gamma et al., 1995) aplicado aos tratadores de registo.
// Cada decorador tem a mesma interface que o tratador que embrulha (tratar(registo, contexto)),
// acrescenta-lhe uma regra que vem da configuração da atividade e, se a regra for cumprida,
// passa o pedido ao tratador embrulhado. As regras só são montadas quando a configuração as pede.
const { TratadorRegisto, ErroRegisto } = require('./tratadoresRegisto');

// Decorator abstrato: guarda o componente e reencaminha o pedido.
class DecoradorTratador extends TratadorRegisto {
  constructor(componente) {
    super();
    this.componente = componente;
  }

  tratar(registo, contexto) {
    return this.componente.tratar(registo, contexto);
  }
}

// Decoradores concretos.

// Conclusão só aceite com, pelo menos, o número mínimo de observações já guardadas.
class ExigirMinimoObservacoes extends DecoradorTratador {
  constructor(componente, minimo) {
    super(componente);
    this.minimo = minimo;
  }

  tratar(registo, contexto) {
    const feitas = contexto.repositorio.lerRegistos(contexto.participacao.id, 'observacao').length;
    if (feitas < this.minimo) {
      throw new ErroRegisto(`Conclusão recusada: ${feitas} observações registadas, o mínimo é ${this.minimo}.`);
    }
    return super.tratar(registo, contexto);
  }
}

// Conclusão só aceite se houver, pelo menos, tantas fotografias como observações.
// Compara contagens: a ligação de cada fotografia à sua observação fica para quando a app de campo
// enviar essa referência no registo da fotografia.
class ExigirFotografias extends DecoradorTratador {
  tratar(registo, contexto) {
    const id = contexto.participacao.id;
    const observacoes = contexto.repositorio.lerRegistos(id, 'observacao').length;
    const fotografias = contexto.repositorio.lerRegistos(id, 'fotografia').length;
    if (fotografias < observacoes) {
      throw new ErroRegisto(`Conclusão recusada: ${observacoes} observações e só ${fotografias} fotografias.`);
    }
    return super.tratar(registo, contexto);
  }
}

// Identificação só aceite se a praga estiver na lista definida pelo professor.
class PragaDaLista extends DecoradorTratador {
  constructor(componente, pragas) {
    super(componente);
    this.pragas = pragas.map(normalizar);
  }

  tratar(registo, contexto) {
    const praga = registo.dados && registo.dados.praga;
    if (praga && !this.pragas.includes(normalizar(praga))) {
      throw new ErroRegisto(`Identificação recusada: «${praga}» não está na lista de pragas da atividade.`);
    }
    return super.tratar(registo, contexto);
  }
}

function normalizar(texto) {
  return String(texto || '').trim().toLowerCase();
}

// A configuração chega da Inven!RA como texto; estas funções leem-na de forma tolerante.
function lerMinimo(config) {
  const n = parseInt(config.num_minimo_observacoes, 10);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

function lerBooleano(valor) {
  return valor === true || String(valor).trim().toLowerCase() === 'true';
}

function lerLista(valor) {
  return String(valor || '').split(',').map(p => p.trim()).filter(Boolean);
}

// Monta os decoradores que a configuração da participação pede, à volta do tratador já criado.
function decorarSegundoConfiguracao(tipo, tratador, config = {}) {
  let resultado = tratador;
  if (tipo === 'conclusao') {
    // O último decorador montado é o primeiro a verificar: o mínimo de observações vem antes das fotografias.
    if (lerBooleano(config.exige_fotografia)) resultado = new ExigirFotografias(resultado);
    const minimo = lerMinimo(config);
    if (minimo > 0) resultado = new ExigirMinimoObservacoes(resultado, minimo);
  }
  if (tipo === 'identificacao') {
    const pragas = lerLista(config.lista_pragas);
    if (pragas.length > 0) resultado = new PragaDaLista(resultado, pragas);
  }
  return resultado;
}

module.exports = {
  DecoradorTratador,
  ExigirMinimoObservacoes,
  ExigirFotografias,
  PragaDaLista,
  decorarSegundoConfiguracao
};
