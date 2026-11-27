import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSupabaseMock } from '../test/supabaseMock.js';
import { definirLiberacaoLiderTurma, liderEstaLiberado } from '../services/liberacaoLider.service.js';

const holder = vi.hoisted(() => ({ supabase: null }));

vi.mock('../config/supabase.js', () => ({
  get supabaseAdmin() {
    return holder.supabase;
  },
}));

beforeEach(() => {
  holder.supabase = createSupabaseMock();
});

describe('liberacaoLiderService.liderEstaLiberado', () => {
  it('retorna true quando existe liberacao', async () => {
    holder.supabase.queue('liberacoes_lider', { data: { grupo_id: 'g1' }, error: null });
    expect(await liderEstaLiberado('g1', 2)).toBe(true);
  });

  it('retorna false quando nao existe liberacao', async () => {
    holder.supabase.queue('liberacoes_lider', { data: null, error: null });
    expect(await liderEstaLiberado('g1', 2)).toBe(false);
  });

  it('lanca HTTP 500 quando a consulta falha', async () => {
    holder.supabase.queue('liberacoes_lider', { data: null, error: { message: 'falhou' } });
    await expect(liderEstaLiberado('g1', 2)).rejects.toMatchObject({ statusCode: 500 });
  });
});

describe('liberacaoLiderService.definirLiberacaoLiderTurma', () => {
  it('libera todos os grupos da turma e registra auditoria', async () => {
    const supabase = holder.supabase;
    supabase.queue('turmas', { data: { id: 't1', nome: '3A' }, error: null });
    supabase.queue('grupos', { data: [{ id: 'g1' }, { id: 'g2' }], error: null });
    supabase.queue('liberacoes_lider', { data: null, error: null });
    supabase.queue('audit_logs', { data: null, error: null });

    const resultado = await definirLiberacaoLiderTurma({
      turmaId: 't1',
      bimestre: 2,
      liberado: true,
      professorId: 'prof-1',
    });

    expect(resultado).toEqual({ turma_id: 't1', bimestre: 2, liberado: true, total_grupos: 2 });
  });

  it('trava a turma sem apagar notas', async () => {
    const supabase = holder.supabase;
    supabase.queue('turmas', { data: { id: 't1', nome: '3A' }, error: null });
    supabase.queue('grupos', { data: [{ id: 'g1' }], error: null });
    supabase.queue('liberacoes_lider', { data: null, error: null });
    supabase.queue('audit_logs', { data: null, error: null });

    const resultado = await definirLiberacaoLiderTurma({
      turmaId: 't1',
      bimestre: 2,
      liberado: false,
      professorId: 'prof-1',
    });

    expect(resultado.liberado).toBe(false);
  });

  it('lanca HTTP 404 quando a turma nao existe', async () => {
    holder.supabase.queue('turmas', { data: null, error: null });
    await expect(
      definirLiberacaoLiderTurma({ turmaId: 'x', bimestre: 1, liberado: true, professorId: 'p' })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('lanca HTTP 400 quando a turma nao tem grupos', async () => {
    holder.supabase.queue('turmas', { data: { id: 't1', nome: '3A' }, error: null });
    holder.supabase.queue('grupos', { data: [], error: null });
    await expect(
      definirLiberacaoLiderTurma({ turmaId: 't1', bimestre: 1, liberado: true, professorId: 'p' })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('rejeita bimestre fora de 1 a 4', async () => {
    await expect(
      definirLiberacaoLiderTurma({ turmaId: 't1', bimestre: 5, liberado: true, professorId: 'p' })
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});