import type { Cliente } from '../types'

export const prazosEtapa: Record<string, number> = { amostra: 30, proposta: 30, negociacao: 21, follow_up: 30 }

/**
 * Cria um objeto Cliente "limpo" para um novo ciclo de vendas.
 * Copia apenas os dados base do cliente e reseta todos os status/datas do ciclo anterior.
 */
export function buildNovoCicloCliente(
  cliente: Cliente,
  etapaDestino: string,
  loggedUserId?: number,
  extras: Partial<Cliente> = {}
): Omit<Cliente, 'id'> {
  const now = new Date().toISOString()
  return {
    // Dados base (identidade do cliente)
    razaoSocial: cliente.razaoSocial,
    nomeFantasia: cliente.nomeFantasia,
    // CNPJ/CPF não são copiados para evitar violação de índices únicos em novos ciclos
    cnpj: undefined as any,
    cpf: undefined,
    inscricaoEstadual: cliente.inscricaoEstadual,
    contatoNome: cliente.contatoNome,
    contatoTelefone: cliente.contatoTelefone,
    contatoCelular: cliente.contatoCelular,
    contatoTelefoneFixo: cliente.contatoTelefoneFixo,
    contatoEmail: cliente.contatoEmail,
    endereco: cliente.endereco,
    enderecoRua: cliente.enderecoRua,
    enderecoNumero: cliente.enderecoNumero,
    enderecoComplemento: cliente.enderecoComplemento,
    enderecoBairro: cliente.enderecoBairro,
    enderecoCidade: cliente.enderecoCidade,
    enderecoEstado: cliente.enderecoEstado,
    enderecoCep: cliente.enderecoCep,
    // cnpj2 não é copiado: identificador externo que pode ter índice único no banco
    cnpj2: undefined,
    enderecoRua2: cliente.enderecoRua2,
    enderecoNumero2: cliente.enderecoNumero2,
    enderecoComplemento2: cliente.enderecoComplemento2,
    enderecoBairro2: cliente.enderecoBairro2,
    enderecoCidade2: cliente.enderecoCidade2,
    enderecoEstado2: cliente.enderecoEstado2,
    enderecoCep2: cliente.enderecoCep2,
    cnaePrimario: cliente.cnaePrimario,
    cnaeSecundario: cliente.cnaeSecundario,
    redesSociais: cliente.redesSociais,
    whatsapp: cliente.whatsapp,
    omieCodigo: cliente.omieCodigo,
    // agendorCodigo não é copiado: código de importação único do card original
    agendorCodigo: undefined,
    instagram: cliente.instagram,
    facebook: cliente.facebook,
    linkedin: cliente.linkedin,
    website: cliente.website,
    contatoFinanceiroNome: cliente.contatoFinanceiroNome,
    contatoFinanceiroTelefone: cliente.contatoFinanceiroTelefone,
    contatoComprasNome: cliente.contatoComprasNome,
    contatoComprasTelefone: cliente.contatoComprasTelefone,
    produtosInteresse: cliente.produtosInteresse,
    produtosQuantidadesMensais: cliente.produtosQuantidadesMensais,
    segmento: cliente.segmento,
    classeCliente: cliente.classeCliente,
    localizacao: cliente.localizacao,
    origemLead: cliente.origemLead,
    statusCliente: cliente.statusCliente,
    grupoEconomicoId: cliente.grupoEconomicoId,
    descricao: cliente.descricao,
    latitude: cliente.latitude,
    longitude: cliente.longitude,

    // Controle de ciclo
    etapa: etapaDestino,
    etapaAnterior: cliente.etapa,
    novoCiclo: true,
    cicloNumero: (cliente.cicloNumero || 1) + 1,
    dataEntradaEtapa: now,
    historicoEtapas: [],

    // Estado do funil resetado
    score: cliente.score,
    diasInativo: 0,
    valorEstimado: undefined,
    ultimaInteracao: now.split('T')[0],
    dataEnvioAmostra: undefined,
    statusAmostra: undefined,
    dataHomologacao: undefined,
    proximoPedidoPrevisto: undefined,
    valorProposta: undefined,
    dataProposta: undefined,
    statusEntrega: undefined,
    dataEntregaPrevista: undefined,
    dataEntregaRealizada: undefined,
    statusFaturamento: undefined,
    dataUltimoPedido: undefined,
    motivoPerda: undefined,
    categoriaPerda: undefined,
    dataPerda: undefined,
    resultadoAmostra: undefined,
    dataResultadoAmostra: undefined,
    motivoReprovacao: undefined,
    statusFollowUp: undefined,
    statusSatisfacao: undefined,
    notaSatisfacao: undefined,
    feedbackSatisfacao: undefined,
    cicloRecompra: cliente.cicloRecompra,
    dataProximaRecompra: undefined,
    totalCompras: undefined,
    omieStatusLogistico: undefined,
    omieCodigoRastreio: undefined,
    omieNotaFiscal: undefined,
    omieDataFaturamento: undefined,
    tentativaAmostra: 0,
    whatsappValido: cliente.whatsappValido,
    // whatsappJid/validadoEm não são copiados: identificador único da sessão WhatsApp do card original
    whatsappJid: undefined,
    whatsappValidadoEm: undefined,
    googlePlaceId: undefined,
    googleRating: cliente.googleRating,
    googleReviews: cliente.googleReviews,
    dataUltimaAmostra: undefined,
    dataUltimaVenda: undefined,
    motivoInativacao: undefined,
    dataInativacao: undefined,
    inativadoPor: undefined,
    inativadoPorAbandono: undefined,

    // Vendedor responsável
    vendedorId: loggedUserId || cliente.vendedorId,

    // Extras podem sobrescrever qualquer coisa acima
    ...extras,
  }
}

export function diasDesde(dateStr?: string): number {
  if (!dateStr) return 0
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
}

export function getCardUrgencia(cliente: Cliente): 'normal' | 'atencao' | 'critico' {
  const dias = diasDesde(cliente.dataEntradaEtapa)
  const prazo = prazosEtapa[cliente.etapa]
  if (prazo) {
    if (dias >= prazo) return 'critico'
    if (dias >= prazo * 0.83) return 'atencao'
  }
  if ((cliente.diasInativo || 0) > 14) return 'atencao'
  return 'normal'
}

export function getNextAction(cliente: Cliente): { text: string; color: string } | null {
  const diasInativo = cliente.diasInativo || 0
  const diasEtapa = diasDesde(cliente.dataEntradaEtapa)
  switch (cliente.etapa) {
    case 'prospecção':
      if (diasInativo >= 5) return { text: '🚨 URGENTE: sem contato há ' + diasInativo + 'd — lead será devolvido!', color: 'text-red-600' }
      if (diasInativo >= 3) return { text: '📞 Ligar agora — inativo há ' + diasInativo + 'd (prazo: 5d)', color: 'text-orange-600' }
      if (diasInativo > 1) return { text: '💬 Enviar WhatsApp de contato', color: 'text-blue-600' }
      return { text: '📧 Enviar apresentação', color: 'text-green-600' }
    case 'amostra': {
      const sub = cliente.statusAmostra
      if (sub === 'solicitada') return { text: '📅 Agendar demo com o cliente', color: 'text-yellow-600' }
      if (sub === 'aguardando_gerente') return { text: '👤 Gerente precisa aprovar o piloto', color: 'text-orange-600' }
      if (sub === 'liberada') return { text: '🖥️ Demo agendada — preparar apresentação', color: 'text-blue-600' }
      if (sub === 'coletada') return { text: '✅ Demo realizada — propor piloto pago', color: 'text-blue-600' }
      if (sub === 'entregue') return { text: '📝 Piloto proposto — cobrar aceite', color: 'text-gray-500' }
      if (sub === 'em_teste') {
        if (diasEtapa >= 25) return { text: '🚨 Piloto perto do fim — cobrar decisão!', color: 'text-red-600' }
        if (diasEtapa >= 10) return { text: '📞 Check-point do piloto — como está o uso?', color: 'text-orange-600' }
        return { text: '⏳ Piloto em andamento — acompanhar meta', color: 'text-gray-500' }
      }
      if (diasEtapa >= 20) return { text: '🚨 Cobrar retorno da demo URGENTE', color: 'text-red-600' }
      if (diasEtapa >= 7) return { text: '📞 Follow-up pós-demo', color: 'text-orange-600' }
      return { text: '⏳ Aguardar avaliação da demo', color: 'text-gray-500' }
    }
    case 'proposta':
      if (diasEtapa >= 50) return { text: '🚨 Enviar proposta URGENTE (' + (60 - diasEtapa) + 'd restantes!)', color: 'text-red-600' }
      if (diasEtapa >= 30) return { text: '📞 Follow-up da proposta — ' + (60 - diasEtapa) + 'd restantes', color: 'text-orange-600' }
      return { text: '📝 Preparar proposta comercial', color: 'text-blue-600' }
    case 'negociacao':
      if (diasEtapa >= 35) return { text: '🚨 Cobrar resposta proposta', color: 'text-red-600' }
      if (diasEtapa >= 14) return { text: '📞 Follow-up negociação', color: 'text-orange-600' }
      return { text: '💬 Aguardar decisão', color: 'text-gray-500' }
    case 'follow_up': {
      const sub = cliente.statusFollowUp
      if (sub === 'aguardando_aprovacao_gerente') return { text: '⏳ Aguardando aprovação da gerência', color: 'text-amber-600' }
      if (sub === 'pedido_aprovado') return { text: '🚀 Contrato aprovado — agendar kickoff', color: 'text-blue-600' }
      if (sub === 'em_producao') return { text: '⚙️ Implantação em andamento', color: 'text-blue-600' }
      if (sub === 'faturado') return { text: '⚙️ Configuração concluída — importar base', color: 'text-blue-600' }
      if (sub === 'expedido') return { text: '🎓 Treinamento agendado — confirmar equipe', color: 'text-blue-600' }
      if (sub === 'entregue') return { text: '🎉 Go-live realizado — acompanhar adoção', color: 'text-green-600' }
      if (sub === 'satisfacao_pendente') return { text: '⭐ Coletar feedback pós go-live', color: 'text-purple-600' }
      if (sub === 'concluido') return { text: '✅ Cliente ativo — acompanhar recorrência e upsell', color: 'text-green-600' }
      if (sub === 'cancelado') return { text: '❌ Contrato cancelado — verificar motivo', color: 'text-red-600' }
      if (diasEtapa >= 25) return { text: '⚙️ Implantação parada há ' + diasEtapa + 'd', color: 'text-red-600' }
      return { text: '⚙️ Acompanhar implantação', color: 'text-blue-600' }
    }
    case 'lead': {
      const diasLead = diasDesde(cliente.dataEntradaEtapa)
      if (diasLead >= 3) return { text: '🚨 Lead há ' + diasLead + 'd sem vendedor! Atribuir agora.', color: 'text-red-600' }
      if (diasLead >= 2) return { text: '⚠️ Lead há ' + diasLead + 'd — atribuir vendedor (prazo: 3d)', color: 'text-orange-600' }
      return { text: '📋 Avaliar e encaminhar para prospecção', color: 'text-blue-600' }
    }
    case 'amostra_perdida': {
      const tentativa = cliente.tentativaAmostra || 0
      if (tentativa >= 2) return { text: '❌ Sem mais tentativas — mover para Perdido', color: 'text-red-600' }
      return { text: '🔄 2ª tentativa disponível — agendar nova demo', color: 'text-amber-600' }
    }
    case 'inativo': {
      const diasIn = cliente.diasInativo || 0
      if (diasIn >= 180) return { text: 'â ï¸ Inativo há ' + diasIn + 'd — avaliar descarte', color: 'text-red-600' }
      if (diasIn >= 120) return { text: '📞 Tentar reativação urgente', color: 'text-orange-600' }
      return { text: '📋 Avaliar reativação — inativo há ' + diasIn + 'd', color: 'text-blue-600' }
    }
    case 'perdido': {
      const diasPerdido = diasDesde(cliente.dataPerda)
      if (diasPerdido >= 60) return { text: '🔄 Pronto para reconquista!', color: 'text-green-600' }
      if (diasPerdido >= 45) return { text: '⏳ Reconquista em ' + (60 - diasPerdido) + 'd', color: 'text-blue-600' }
      return null
    }
    default: return null
  }
}

export function mapEtapaAgendor(etapa: string, status: string): string {
  const s = status.toLowerCase().trim()
  if (s === 'perdido' || s === 'lost') return 'perdido'
  const e = etapa.toLowerCase().trim()
  if (e.includes('contato') || e.includes('prospec')) return 'prospecção'
  if (e.includes('proposta')) return 'proposta'
  if (e.includes('negocia')) return 'negociacao'
  if (e.includes('envio') || e.includes('pedido')) return 'negociacao'
  if (e.includes('follow') || e.includes('pós') || e.includes('pos')) return 'follow_up'
  if (e.includes('amostra')) return 'amostra'
  if (e.includes('homolog')) return 'proposta'
  if (e.includes('ativo') || e.includes('carteira')) return 'follow_up'
  return 'prospecção'
}

export function mapCategoriaPerdaAgendor(motivo: string): Cliente['categoriaPerda'] {
  const m = motivo.toLowerCase()
  if (m.includes('preço') || m.includes('preco') || m.includes('valor') || m.includes('caro')) return 'preco'
  if (m.includes('prazo') || m.includes('demor') || m.includes('tempo')) return 'prazo'
  if (m.includes('qualidade') || m.includes('produto')) return 'qualidade'
  if (m.includes('concorr')) return 'concorrencia'
  if (m.includes('resposta') || m.includes('retorno') || m.includes('contato')) return 'sem_resposta'
  return 'outro'
}

export function sortCards(
  cards: Cliente[],
  sortBy: 'urgencia' | 'score' | 'valor' | 'antigo' | 'recente',
): Cliente[] {
  return [...cards].sort((a, b) => {
    if (sortBy === 'urgencia') {
      const urgOrder = { critico: 0, atencao: 1, normal: 2 }
      const diff = urgOrder[getCardUrgencia(a)] - urgOrder[getCardUrgencia(b)]
      if (diff !== 0) return diff
      return (b.score || 0) - (a.score || 0)
    }
    if (sortBy === 'score') return (b.score || 0) - (a.score || 0)
    if (sortBy === 'antigo') {
      const da = a.dataEntradaEtapa ? new Date(a.dataEntradaEtapa).getTime() : 0
      const db2 = b.dataEntradaEtapa ? new Date(b.dataEntradaEtapa).getTime() : 0
      return da - db2
    }
    if (sortBy === 'recente') {
      const da = a.dataEntradaEtapa ? new Date(a.dataEntradaEtapa).getTime() : 0
      const db2 = b.dataEntradaEtapa ? new Date(b.dataEntradaEtapa).getTime() : 0
      return db2 - da
    }
    return (b.valorEstimado || 0) - (a.valorEstimado || 0)
  })
}
