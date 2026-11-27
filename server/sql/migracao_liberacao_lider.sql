-- ============================================================================
-- SGAG-PDS: MIGRAÇÃO — Liberação bimestral da avaliação dos integrantes pelo LÍDER
-- Execute no SQL Editor do Supabase ANTES de publicar o novo código.
-- Só CRIA a tabela nova (liberacoes_lider); notas, avaliações e contas que já
-- existem são preservados.
--
-- Regra: o Líder só consegue avaliar os integrantes do grupo em um bimestre se o
-- Professor tiver liberado aquele grupo/bimestre (existir uma linha aqui).
-- É separada da liberação do Vice-Líder (tabela liberacoes_vice), que continua igual.
--
-- ATENÇÃO: depois desta migração, TODOS os líderes ficam bloqueados até o professor
-- liberar o bimestre (pelo painel). As notas já lançadas continuam visíveis.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.liberacoes_lider (
    grupo_id UUID NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
    bimestre INTEGER NOT NULL CHECK (bimestre >= 1 AND bimestre <= 4),
    liberado_por UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (grupo_id, bimestre)
);

-- Segurança (escritas só pelo back-end/service role; leitura autenticada)
ALTER TABLE public.liberacoes_lider ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_liberacoes_lider" ON public.liberacoes_lider;
CREATE POLICY "select_liberacoes_lider" ON public.liberacoes_lider
    FOR SELECT TO authenticated USING (true);

-- OPCIONAL: para não trancar os líderes no dia em que isto entra no ar, libere já o
-- bimestre em andamento para todos os grupos que têm líder. Troque o 4 pelo bimestre atual
-- e tire os dois traços do início das linhas abaixo:
--
-- INSERT INTO public.liberacoes_lider (grupo_id, bimestre)
-- SELECT id, 4 FROM public.grupos WHERE lider_id IS NOT NULL
-- ON CONFLICT DO NOTHING;
--
-- (Também dá para fazer isso depois, com um clique, pelo painel do professor.)
