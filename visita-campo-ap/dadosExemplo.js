// Participações de exemplo. Enquanto o acesso do formando («Provide activity») e a sincronização
// da app de campo não estão implementados, cada instância recebe estes dois formandos, cujos
// registos passam pelo Processador de Registos como passariam os registos reais.

const CONFIG_EXEMPLO = {
  cultura: 'Milho',
  instrucoes: 'Observe 10 plantas escolhidas ao acaso. Registe os sintomas em cada uma e fotografe as folhas afetadas.',
  lista_pragas: 'Lagarta do funil, Ferrugem, Estria do milho',
  praga_esperada: 'Lagarta do funil',
  num_minimo_observacoes: 5,
  exige_fotografia: true
};

function registosFormando1001() {
  const registos = [
    { id: 'r01', tipo: 'instrucoes_abertas', momento: '2026-11-16T07:55:00Z' },
    { id: 'r02', tipo: 'visita_iniciada', momento: '2026-11-16T08:01:00Z' }
  ];
  const sintomas = [
    'Folhas do cartucho roídas, com orifícios irregulares',
    'Excrementos em serradura no funil',
    'Lagarta verde-acastanhada dentro do funil',
    'Folhas jovens perfuradas em fila',
    'Danos no cartucho, sem lagarta visível',
    'Orifícios grandes nas folhas e excrementos frescos'
  ];
  sintomas.forEach((s, i) => {
    const minuto = String(10 + i * 8).padStart(2, '0');
    registos.push({ id: `r${10 + i * 2}`, tipo: 'observacao', momento: `2026-11-16T08:${minuto}:00Z`,
      dados: { planta: i + 1, sintomas: s } });
    registos.push({ id: `r${11 + i * 2}`, tipo: 'fotografia', momento: `2026-11-16T08:${minuto}:30Z`,
      dados: { foto: { conteudo: `imagem-${i + 1}`, metadados: { modelo: 'telemóvel' } },
        localizacao: { lat: -25.9621, lon: 32.4589, localidade: 'Boane' } } });
  });
  registos.push({ id: 'r30', tipo: 'identificacao', momento: '2026-11-16T09:05:00Z', dados: { praga: 'Lagarta do funil' } });
  registos.push({ id: 'r31', tipo: 'conclusao', momento: '2026-11-16T09:15:00Z',
    dados: { recomendacao: 'Aplicar controlo no funil nas próximas 48 horas e voltar a observar dentro de uma semana.' } });
  return registos;
}

function lotesExemplo() {
  return [
    { stdID: 1001, config: CONFIG_EXEMPLO, registos: registosFormando1001() },
    { stdID: 1002, config: CONFIG_EXEMPLO,
      registos: [{ id: 'r01', tipo: 'instrucoes_abertas', momento: '2026-11-16T10:20:00Z' }] }
  ];
}

module.exports = { lotesExemplo };
