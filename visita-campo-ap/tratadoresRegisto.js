// Produtos do padrão Factory Method: um tratador para cada tipo de registo enviado pela app de campo.
// Todos têm a mesma interface, tratar(registo, contexto), e devolvem o evento a publicar no Motor de Analytics.
// Os tipos são os definidos na arquitetura: instrucoes_abertas, visita_iniciada, observacao,
// fotografia, identificacao e conclusao.

class ErroRegisto extends Error {}

// Produto abstrato.
class TratadorRegisto {
  tratar(registo, contexto) {
    throw new Error('tratar() tem de ser implementado pelo tratador concreto.');
  }

  exigir(valor, mensagem) {
    if (valor === undefined || valor === null || valor === '') throw new ErroRegisto(mensagem);
    return valor;
  }
}

// Produtos concretos.
class TratadorInstrucoesAbertas extends TratadorRegisto {
  tratar(registo) {
    return { tipo: 'instrucoes_abertas', momento: registo.momento, dados: {} };
  }
}

class TratadorVisitaIniciada extends TratadorRegisto {
  tratar(registo) {
    return { tipo: 'visita_iniciada', momento: registo.momento, dados: {} };
  }
}

class TratadorObservacao extends TratadorRegisto {
  tratar(registo) {
    const dados = registo.dados || {};
    return {
      tipo: 'observacao',
      momento: registo.momento,
      dados: {
        planta: dados.planta,
        sintomas: this.exigir(dados.sintomas, 'Observação sem sintomas descritos.')
      }
    };
  }
}

// A fotografia passa pelo Armazém de Evidências, que guarda só a localidade e remove os metadados.
class TratadorFotografia extends TratadorRegisto {
  tratar(registo, contexto) {
    const dados = registo.dados || {};
    const foto = this.exigir(dados.foto, 'Fotografia sem imagem.');
    const { refFoto, localidade } = contexto.armazemEvidencias.guardarFotografia(
      contexto.participacao.id, foto, dados.localizacao || {}
    );
    return { tipo: 'fotografia', momento: registo.momento, dados: { refFoto, localidade } };
  }
}

class TratadorIdentificacao extends TratadorRegisto {
  tratar(registo) {
    const dados = registo.dados || {};
    return {
      tipo: 'identificacao',
      momento: registo.momento,
      dados: { praga: this.exigir(dados.praga, 'Identificação sem praga indicada.') }
    };
  }
}

class TratadorConclusao extends TratadorRegisto {
  tratar(registo) {
    const dados = registo.dados || {};
    return {
      tipo: 'conclusao',
      momento: registo.momento,
      dados: { recomendacao: this.exigir(dados.recomendacao, 'Conclusão sem recomendação ao produtor.') }
    };
  }
}

module.exports = {
  ErroRegisto,
  TratadorRegisto,
  TratadorInstrucoesAbertas,
  TratadorVisitaIniciada,
  TratadorObservacao,
  TratadorFotografia,
  TratadorIdentificacao,
  TratadorConclusao
};
