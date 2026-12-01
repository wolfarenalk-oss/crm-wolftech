export const stageLabels: Record<string, string> = {
  'lead': 'Leads',
  'prospecção': 'Prospecção',
  'amostra': 'Demo / Piloto',
  'amostra_perdida': 'Demo Encerrada',
  'proposta': 'Proposta',
  'negociacao': 'Negociação',
  'follow_up': 'Implantação / Ativos',
  'inativo': 'Clientes Inativos',
  'perdido': 'Perdido'
}

export const transicoesPermitidas: Record<string, string[]> = {
  'lead': ['prospecção'],
  'prospecção': ['lead', 'amostra', 'perdido'],
  'amostra': ['proposta', 'amostra_perdida'],
  'amostra_perdida': ['amostra', 'perdido'],
  'proposta': ['negociacao', 'inativo', 'perdido'],
  'negociacao': ['follow_up', 'proposta', 'perdido'],
  'follow_up': ['proposta', 'negociacao', 'perdido'],
  'inativo': ['prospecção', 'proposta', 'perdido'],
  'perdido': ['prospecção', 'proposta']
}

export const subStatusAmostra = [
  'solicitada', 'aguardando_gerente', 'liberada', 'coletada', 'entregue', 'em_teste', 'aprovada', 'reprovada', 'cancelamento_pendente'
] as const

export const subStatusFollowUp = [
  'aguardando_aprovacao_gerente', 'pedido_aprovado', 'em_producao', 'faturado', 'expedido', 'entregue', 'satisfacao_pendente', 'concluido', 'cancelado'
] as const

export const subStatusAmostraLabels: Record<string, string> = {
  'solicitada': 'Demo Solicitada',
  'aguardando_gerente': 'Piloto Aguard. Gerente',
  'liberada': 'Demo Agendada',
  'coletada': 'Demo Realizada',
  'entregue': 'Piloto Proposto',
  'em_teste': 'Piloto em Andamento',
  'aprovada': 'Piloto Convertido',
  'reprovada': 'Sem Fit',
  'cancelamento_pendente': 'Cancelamento Pendente',
}

export const subStatusFollowUpLabels: Record<string, string> = {
  'aguardando_aprovacao_gerente': 'Contrato em Aprovação',
  'pedido_aprovado': 'Contrato Aprovado — Aguard. Kickoff',
  'em_producao': 'Implantação em Andamento',
  'faturado': 'Configuração Concluída',
  'expedido': 'Treinamento Agendado',
  'entregue': 'Go-live Realizado',
  'satisfacao_pendente': 'Acompanhamento Pós Go-live',
  'concluido': 'Cliente Ativo (Recorrência)',
  'novo_ciclo_iniciado': 'Renovação / Upsell Iniciado',
  'cancelado': 'Contrato Cancelado',
}
