// Componente "Armazém de Evidências": guarda as fotografias das observações.
// Por privacidade, guarda só a localidade (nunca as coordenadas exatas) e não guarda os metadados da imagem.

function criarArmazemEvidencias() {
  const fotografias = new Map(); // participacaoID -> lista de fotografias
  let contador = 0;

  // Sem nome de localidade, as coordenadas são arredondadas a duas casas decimais (cerca de 1 km).
  function reduzirLocalizacao(localizacao) {
    if (localizacao.localidade) return localizacao.localidade;
    if (typeof localizacao.lat === 'number' && typeof localizacao.lon === 'number') {
      return `aprox. ${localizacao.lat.toFixed(2)}, ${localizacao.lon.toFixed(2)}`;
    }
    return 'localidade não indicada';
  }

  return {
    guardarFotografia(participacaoID, foto, localizacao) {
      contador += 1;
      const refFoto = `foto-${contador}`;
      const localidade = reduzirLocalizacao(localizacao);
      const lista = fotografias.get(participacaoID) || [];
      lista.push({ refFoto, localidade, conteudo: foto.conteudo }); // foto.metadados não é guardado
      fotografias.set(participacaoID, lista);
      return { refFoto, localidade };
    },

    lerFotografias(participacaoID) {
      return fotografias.get(participacaoID) || [];
    }
  };
}

module.exports = { criarArmazemEvidencias };
