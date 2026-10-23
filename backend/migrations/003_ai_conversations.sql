-- Tabela para persistir conversas de IA por usuário
-- (modelo atual: sem coluna channel — ver 20250410_ai_conversations_multi.sql)
CREATE TABLE IF NOT EXISTS ai_conversations (
  id serial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  context text,
  messages jsonb NOT NULL DEFAULT '[]',
  model text,
  title text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_conversations_user_updated_idx
  ON ai_conversations(user_id, updated_at DESC);

-- RLS
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;

-- Cada usuário só vê/edita suas próprias conversas
DROP POLICY IF EXISTS "Users manage own conversations" ON ai_conversations;
CREATE POLICY "Users manage own conversations"
  ON ai_conversations FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
