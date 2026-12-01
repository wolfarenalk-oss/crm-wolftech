// Versão enxuta para a Academia — lista de funções do vendedor.
// Se no futuro o Wolf precisar de parâmetros editáveis via UI, migrar para tabela.
export interface OpcaoParametro {
  id: string
  valor: string
  label: string
  ativo: boolean
  ordem: number
}

const FUNCOES_VENDEDOR: OpcaoParametro[] = [
  { id: '1', valor: 'nao_definida', label: 'Não definida', ativo: true, ordem: 0 },
  { id: '2', valor: 'vendedor', label: 'Vendedor', ativo: true, ordem: 1 },
  { id: '3', valor: 'sdr', label: 'SDR / Prospecção', ativo: true, ordem: 2 },
  { id: '4', valor: 'interno', label: 'Interno', ativo: true, ordem: 3 },
  { id: '5', valor: 'gerente', label: 'Gerente', ativo: true, ordem: 4 },
]

export function useParametrosListas() {
  return {
    parametros: {
      listas: {
        funcao_vendedor: FUNCOES_VENDEDOR,
      } as Record<string, OpcaoParametro[]>,
    },
    loading: false,
  }
}
