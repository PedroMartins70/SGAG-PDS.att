-- ============================================================================
-- SGAG-PDS: MIGRAÇÃO — Anos letivos
-- Execute no SQL Editor do Supabase e, LOGO EM SEGUIDA, publique o código novo
-- (o código antigo não conhece estas regras; veja o GUIA_ANOS_LETIVOS.md).
--
-- O que faz:
--   1. Cria a tabela anos_letivos (sempre com UM ano "atual").
--   2. Coloca TUDO o que já existe hoje dentro do ano atual (2026 — veja o passo 2).
--   3. Turmas, modelo do trabalho, períodos da banca e relatórios passam a
--      pertencer a um ano. Grupos, notas, arquivos e materiais já pertencem a
--      uma turma, então acompanham o ano da turma sem nenhuma mudança.
--   4. Troca as regras "único no sistema inteiro" por "único dentro do ano".
--
-- Não apaga nem altera nenhuma nota, arquivo, grupo ou conta.
-- Pode ser executado mais de uma vez sem problema.
-- ============================================================================

-- 1. Tabela de anos letivos
CREATE TABLE IF NOT EXISTS public.anos_letivos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ano INTEGER NOT NULL UNIQUE CHECK (ano BETWEEN 2000 AND 2100),
    atual BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Só pode existir UM ano atual
CREATE UNIQUE INDEX IF NOT EXISTS anos_letivos_um_atual ON public.anos_letivos ((TRUE)) WHERE atual;

-- Segurança (escritas só pelo back-end/service role; leitura autenticada)
ALTER TABLE public.anos_letivos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_anos_letivos" ON public.anos_letivos;
CREATE POLICY "select_anos_letivos" ON public.anos_letivos
    FOR SELECT TO authenticated USING (true);

-- 2. O ano em andamento hoje. TROQUE 2026 se o seu ano letivo atual for outro.
INSERT INTO public.anos_letivos (ano, atual)
SELECT 2026, TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.anos_letivos);

-- Função que devolve o id do ano atual (usada como valor padrão das colunas ano_id,
-- assim nada quebra durante a troca do código antigo pelo novo)
CREATE OR REPLACE FUNCTION public.ano_atual_id() RETURNS UUID
LANGUAGE sql STABLE AS $$
    SELECT id FROM public.anos_letivos WHERE atual LIMIT 1
$$;

-- 3. TURMAS: cada turma pertence a um ano; o nome passa a ser único DENTRO do ano
ALTER TABLE public.turmas ADD COLUMN IF NOT EXISTS ano_id UUID REFERENCES public.anos_letivos(id);
UPDATE public.turmas SET ano_id = public.ano_atual_id() WHERE ano_id IS NULL;
ALTER TABLE public.turmas ALTER COLUMN ano_id SET DEFAULT public.ano_atual_id();
ALTER TABLE public.turmas ALTER COLUMN ano_id SET NOT NULL;
ALTER TABLE public.turmas DROP CONSTRAINT IF EXISTS turmas_nome_key;
ALTER TABLE public.turmas DROP CONSTRAINT IF EXISTS turmas_ano_nome_key;
ALTER TABLE public.turmas ADD CONSTRAINT turmas_ano_nome_key UNIQUE (ano_id, nome);
CREATE INDEX IF NOT EXISTS idx_turmas_ano ON public.turmas (ano_id);

-- 4. MODELO DO TRABALHO: um por bimestre, em cada ano
ALTER TABLE public.modelos_trabalho ADD COLUMN IF NOT EXISTS ano_id UUID REFERENCES public.anos_letivos(id);
UPDATE public.modelos_trabalho SET ano_id = public.ano_atual_id() WHERE ano_id IS NULL;
ALTER TABLE public.modelos_trabalho ALTER COLUMN ano_id SET DEFAULT public.ano_atual_id();
ALTER TABLE public.modelos_trabalho ALTER COLUMN ano_id SET NOT NULL;
ALTER TABLE public.modelos_trabalho DROP CONSTRAINT IF EXISTS modelos_trabalho_bimestre_key;
ALTER TABLE public.modelos_trabalho DROP CONSTRAINT IF EXISTS modelos_trabalho_ano_bimestre_key;
ALTER TABLE public.modelos_trabalho ADD CONSTRAINT modelos_trabalho_ano_bimestre_key UNIQUE (ano_id, bimestre);

-- 5. PERÍODO DA BANCA: um por bimestre, em cada ano
ALTER TABLE public.periodos_avaliacao_banca ADD COLUMN IF NOT EXISTS ano_id UUID REFERENCES public.anos_letivos(id);
UPDATE public.periodos_avaliacao_banca SET ano_id = public.ano_atual_id() WHERE ano_id IS NULL;
ALTER TABLE public.periodos_avaliacao_banca ALTER COLUMN ano_id SET DEFAULT public.ano_atual_id();
ALTER TABLE public.periodos_avaliacao_banca ALTER COLUMN ano_id SET NOT NULL;
ALTER TABLE public.periodos_avaliacao_banca DROP CONSTRAINT IF EXISTS periodos_avaliacao_banca_bimestre_key;
ALTER TABLE public.periodos_avaliacao_banca DROP CONSTRAINT IF EXISTS periodos_avaliacao_banca_ano_bimestre_key;
ALTER TABLE public.periodos_avaliacao_banca
    ADD CONSTRAINT periodos_avaliacao_banca_ano_bimestre_key UNIQUE (ano_id, bimestre);

-- 6. RELATÓRIOS: cada ano tem os seus
ALTER TABLE public.relatorios ADD COLUMN IF NOT EXISTS ano_id UUID REFERENCES public.anos_letivos(id);
UPDATE public.relatorios SET ano_id = public.ano_atual_id() WHERE ano_id IS NULL;
ALTER TABLE public.relatorios ALTER COLUMN ano_id SET DEFAULT public.ano_atual_id();
ALTER TABLE public.relatorios ALTER COLUMN ano_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_relatorios_ano ON public.relatorios (ano_id);

-- Conferência (opcional): tudo deve aparecer dentro do ano atual
-- SELECT a.ano, a.atual,
--        (SELECT COUNT(*) FROM public.turmas t WHERE t.ano_id = a.id)                    AS turmas,
--        (SELECT COUNT(*) FROM public.grupos g JOIN public.turmas t ON t.id = g.turma_id
--          WHERE t.ano_id = a.id)                                                        AS grupos,
--        (SELECT COUNT(*) FROM public.modelos_trabalho m WHERE m.ano_id = a.id)          AS modelos,
--        (SELECT COUNT(*) FROM public.periodos_avaliacao_banca p WHERE p.ano_id = a.id)  AS periodos,
--        (SELECT COUNT(*) FROM public.relatorios r WHERE r.ano_id = a.id)                AS relatorios
-- FROM public.anos_letivos a ORDER BY a.ano;
