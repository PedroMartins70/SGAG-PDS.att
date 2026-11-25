import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../middlewares/error.middleware.js';
import { anoEmFocoId } from './ano.service.js';

/**
 * Lista as turmas (3A, 3B, 3C, 3D) do ano letivo em foco: o ano atual ou, para o
 * professor que abriu um ano arquivado, esse ano.
 *
 * @returns {Promise<Array<Object>>} Lista de turmas.
 */
export async function listarTurmas() {
  const anoId = await anoEmFocoId();

  const { data, error } = await supabaseAdmin
    .from('turmas')
    .select('id, nome, ano_id')
    .eq('ano_id', anoId)
    .order('nome');

  if (error) {
    throw new AppError(500, 'Falha ao listar turmas');
  }

  return data;
}
