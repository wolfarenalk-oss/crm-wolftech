-- ============================================================
-- Migration: adiciona serviço Wolf CRM na base de produtos.
-- ============================================================

INSERT INTO produtos (nome, descricao, categoria, preco, unidade, sku, ativo, destaque)
SELECT 'WOLF CRM — LICENÇA USUÁRIO/MÊS',
       'CRM comercial com IA, funil, automação de cadências e WhatsApp integrado.',
       'saas',
       97,
       'usuário/mês',
       'WOLF-CRM',
       true,
       true
WHERE NOT EXISTS (
  SELECT 1 FROM produtos WHERE upper(nome) = 'WOLF CRM — LICENÇA USUÁRIO/MÊS'
);
