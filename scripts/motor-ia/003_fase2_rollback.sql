-- Rollback da Fase 2 — remove tudo que 003_fase2.sql criou
ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS agente_canais;
DROP TABLE IF EXISTS agente_canais;

ALTER TABLE agente_rascunhos DROP CONSTRAINT IF EXISTS agente_rascunhos_unico;
ALTER TABLE agente_rascunhos DROP COLUMN IF EXISTS canal;
ALTER TABLE agente_rascunhos DROP COLUMN IF EXISTS angulo;
ALTER TABLE agente_rascunhos DROP COLUMN IF EXISTS variacao;
ALTER TABLE agente_rascunhos DROP COLUMN IF EXISTS diff_edicao;
ALTER TABLE agente_rascunhos
  ADD CONSTRAINT agente_rascunhos_agente_id_agente_lead_id_tipo_passo_key
  UNIQUE (agente_id, agente_lead_id, tipo, passo);

ALTER TABLE optouts_globais DROP COLUMN IF EXISTS email;
ALTER TABLE optouts_globais DROP COLUMN IF EXISTS canal;

ALTER TABLE agente_leads DROP COLUMN IF EXISTS email;
ALTER TABLE agente_leads DROP COLUMN IF EXISTS email_valido;
ALTER TABLE agente_leads DROP COLUMN IF EXISTS passo_atual;

ALTER TABLE agentes_ia DROP COLUMN IF EXISTS autonomia;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS canais_ordem;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS whatsapp_primeiro_toque;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS teto_por_canal;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS regras_escalonamento;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS ab_alocacao;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS modo_teste;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS numeros_permitidos;
ALTER TABLE agentes_ia DROP COLUMN IF EXISTS limiar_similaridade;
