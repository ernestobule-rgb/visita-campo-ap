// Componente "Gerador de Relatório": páginas das analíticas qualitativas de um formando numa atividade.

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function criarGeradorRelatorio({ repositorio, motorAnalytics, armazemEvidencias }) {
  function conteudo(slug, participacao) {
    const estado = motorAnalytics.lerEstado(participacao.id);
    if (slug === 'recomendacao') {
      return `<p>${esc(estado.recomendacao || 'Ainda sem recomendação.')}</p>`;
    }
    if (slug === 'sincronizacao') {
      return `<p>${esc(estado.ultimaSincronizacao || 'Ainda não sincronizou.')}</p>`;
    }
    // Relatório da visita: observações, fotografias e praga identificada.
    const observacoes = repositorio.lerRegistos(participacao.id, 'observacao');
    const fotografias = armazemEvidencias.lerFotografias(participacao.id);
    const identificacao = repositorio.lerRegistos(participacao.id, 'identificacao').pop();
    if (!estado.iniciou) return '<p>O formando ainda não iniciou a visita.</p>';
    const linhas = observacoes.map(o =>
      `<li>${esc(o.momento)}${o.dados.planta ? ` · planta ${esc(o.dados.planta)}` : ''}: ${esc(o.dados.sintomas)}</li>`
    ).join('');
    return `<p><b>Cultura:</b> ${esc(participacao.config.cultura || '—')}</p>
<p><b>Observações (${observacoes.length}):</b></p><ul>${linhas}</ul>
<p><b>Fotografias:</b> ${fotografias.length}${fotografias.length ? ` (localidade: ${esc(fotografias[0].localidade)})` : ''}</p>
<p><b>Praga identificada:</b> ${esc(identificacao ? identificacao.dados.praga : '—')}</p>`;
  }

  return {
    paginaQualitativa(slug, activityID, stdID) {
      const q = motorAnalytics.qualitativo(slug);
      const participacao = repositorio.lerParticipacao(`${activityID}/${Number(stdID)}`);
      if (!q || !participacao) return null;
      return `<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>${esc(q.nome)}</title></head>
<body style="font-family:Arial,sans-serif;margin:16px">
<h2>${esc(q.nome)}</h2>
<p><b>Atividade:</b> ${esc(activityID)} · <b>Formando (Inven!RA):</b> ${esc(participacao.stdID)}</p>
${conteudo(slug, participacao)}
</body></html>`;
    }
  };
}

module.exports = { criarGeradorRelatorio };
