import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../middlewares/error.middleware.js';
import { registrarAuditoria } from '../utils/audit.js';

/**
 * Valida o bimestre (1 a 4).
 *
 * @param {number} bimestre Bimestre informado.
 * @returns {number} Bimestre como número.
 * @throws {AppError} 400 se for inválido.
 */
function validarBimestre(bimestre) {
  const valor = Number(bimestre);
  if (!Number.isInteger(valor) || valor < 1 || valor > 4) {
    throw new AppError(400, 'Bimestre invalido (deve ser um numero entre 1 e 4)');
  }
  return valor;
}

/**
 * Indica se o Professor liberou a avaliação do Líder neste grupo e bimestre.
 * Sem liberação, o líder fica em modo somente leitura.
 *
 * @param {string} grupoId UUID do grupo.
 * @param {number} bimestre Bimestre (1 a 4).
 * @returns {Promise<boolean>} true se o líder está liberado.
 * @throws {AppError} 500 se a consulta falhar.
 */
export async function liderEstaLiberado(grupoId, bimestre) {
  const { data, error } = await supabaseAdmin
    .from('liberacoes_lider')
    .select('grupo_id')
    .eq('grupo_id', grupoId)
    .eq('bimestre', bimestre)
    .maybeSingle();

  if (error) {
    throw new AppError(500, 'Falha ao consultar a liberacao do lider');
  }

  return Boolean(data);
}

/**
 * Ids dos grupos de uma turma. A turma já pertence a um único ano letivo
 * (turmas.ano_id), então não é preciso filtrar os grupos por ano.
 *
 * @param {string} turmaId UUID da turma.
 * @returns {Promise<string[]>} Ids dos grupos.
 * @throws {AppError} 404 se a turma não existir.
 */
async function buscarGruposDaTurma(turmaId) {
  const { data: turma, error: turmaError } = await supabaseAdmin
    .from('turmas')
    .select('id, nome')
    .eq('id', turmaId)
    .maybeSingle();

  if (turmaError || !turma) {
    throw new AppError(404, 'Turma nao encontrada');
  }

  const { data, error } = await supabaseAdmin.from('grupos').select('id').eq('turma_id', turmaId);
  if (error) {
    throw new AppError(500, 'Falha ao listar os grupos da turma');
  }

  return (data ?? []).map((g) => g.id);
}

/**
 * Situação da liberação do líder em cada bimestre para uma turma.
 *
 * @param {string} turmaId UUID da turma.
 * @returns {Promise<Object>} Total de grupos e, por bimestre, quantos estão liberados.
 */
export async function listarLiberacoesLiderTurma(turmaId) {
  const grupoIds = await buscarGruposDaTurma(turmaId);

  let linhas = [];
  if (grupoIds.length > 0) {
    const { data, error } = await supabaseAdmin
      .from('liberacoes_lider')
      .select('grupo_id, bimestre')
      .in('grupo_id', grupoIds);

    if (error) {
      throw new AppError(500, 'Falha ao consultar as liberacoes do lider');
    }
    linhas = data ?? [];
  }

  return {
    turma_id: turmaId,
    total_grupos: grupoIds.length,
    bimestres: [1, 2, 3, 4].map((bimestre) => {
      const liberados = linhas.filter((l) => l.bimestre === bimestre).length;
      return {
        bimestre,
        liberados,
        total: grupoIds.length,
        liberado: grupoIds.length > 0 && liberados === grupoIds.length,
      };
    }),
  };
}

/**
 * Libera ou trava a avaliação do Líder em um bimestre para TODOS os grupos de
 * uma turma (exclusivo do Professor). Travar não apaga notas já lançadas.
 *
 * @param {Object} params Parâmetros.
 * @param {string} params.turmaId UUID da turma.
 * @param {number} params.bimestre Bimestre (1 a 4).
 * @param {boolean} params.liberado true para liberar, false para travar.
 * @param {string} params.professorId UUID do professor executor.
 * @returns {Promise<{turma_id: string, bimestre: number, liberado: boolean, total_grupos: number}>} Estado final.
 * @throws {AppError} 404 se a turma não existir; 400 se não tiver grupos.
 */
export async function definirLiberacaoLiderTurma({ turmaId, bimestre, liberado, professorId }) {
  const bimestreValido = validarBimestre(bimestre);
  const grupoIds = await buscarGruposDaTurma(turmaId);

  if (grupoIds.length === 0) {
    throw new AppError(400, 'Esta turma ainda nao tem grupos');
  }

  if (liberado) {
    const linhas = grupoIds.map((grupoId) => ({
      grupo_id: grupoId,
      bimestre: bimestreValido,
      liberado_por: professorId,
    }));

    const { error } = await supabaseAdmin
      .from('liberacoes_lider')
      .upsert(linhas, { onConflict: 'grupo_id,bimestre' });

    if (error) {
      throw new AppError(400, `Falha ao liberar a avaliacao do lider: ${error.message}`);
    }
  } else {
    const { error } = await supabaseAdmin
      .from('liberacoes_lider')
      .delete()
      .in('grupo_id', grupoIds)
      .eq('bimestre', bimestreValido);

    if (error) {
      throw new AppError(400, `Falha ao travar a avaliacao do lider: ${error.message}`);
    }
  }

  await registrarAuditoria('liberacoes_lider', turmaId, liberado ? 'INSERT' : 'DELETE', professorId, {
    tipo: liberado ? 'liberar_avaliacao_lider_turma' : 'travar_avaliacao_lider_turma',
    turma_id: turmaId,
    bimestre: bimestreValido,
    total_grupos: grupoIds.length,
  });

  return {
    turma_id: turmaId,
    bimestre: bimestreValido,
    liberado: Boolean(liberado),
    total_grupos: grupoIds.length,
  };
}