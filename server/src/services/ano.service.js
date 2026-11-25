import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../middlewares/error.middleware.js';
import { registrarAuditoria } from '../utils/audit.js';
import { obterContextoAno } from '../utils/contextoAno.js';

/** Turmas criadas automaticamente em cada ano novo (a tabela turmas só aceita estes nomes). */
const NOMES_DAS_TURMAS = ['3A', '3B', '3C', '3D'];

/** Perfis que pertencem a um ano e são desativados quando o ano termina. */
const PAPEIS_DO_ANO = ['lider', 'vice_lider', 'avaliador'];

/**
 * Ano letivo ATUAL (o único em andamento).
 *
 * @returns {Promise<{id: string, ano: number, atual: boolean}>} Ano atual.
 * @throws {AppError} 500 se não houver ano atual (a migração de anos letivos não foi executada).
 */
export async function obterAnoAtual() {
  const { data, error } = await supabaseAdmin
    .from('anos_letivos')
    .select('id, ano, atual')
    .eq('atual', true)
    .maybeSingle();

  if (error || !data) {
    console.error('Ano letivo atual nao encontrado:', error);
    throw new AppError(500, 'Ano letivo atual nao encontrado. Execute a migracao de anos letivos.');
  }
  return data;
}

/**
 * Id do ano que a requisição deve consultar.
 * - Professor que abriu um ano arquivado: esse ano.
 * - Todos os outros casos: o ano atual.
 *
 * @returns {Promise<string>} UUID do ano letivo em foco.
 */
export async function anoEmFocoId() {
  const atual = await obterAnoAtual();
  const { anoSolicitado, professor } = obterContextoAno();

  if (!professor || !anoSolicitado || anoSolicitado === atual.id) {
    return atual.id;
  }

  const { data } = await supabaseAdmin.from('anos_letivos').select('id').eq('id', anoSolicitado).maybeSingle();
  return data?.id ?? atual.id;
}

/**
 * Lista os anos letivos (do mais novo para o mais antigo), com a quantidade de
 * grupos de cada um, o id do ano atual e o id do ano em foco nesta requisição.
 *
 * @returns {Promise<{anos: Object[], atual_id: string|null, em_foco_id: string}>} Anos letivos.
 */
export async function listarAnos() {
  const [anos, turmas, grupos] = await Promise.all([
    supabaseAdmin.from('anos_letivos').select('id, ano, atual, created_at').order('ano', { ascending: false }),
    supabaseAdmin.from('turmas').select('id, ano_id'),
    supabaseAdmin.from('grupos').select('turma_id'),
  ]);

  if (anos.error || turmas.error || grupos.error) {
    throw new AppError(500, 'Falha ao listar os anos letivos');
  }

  const anoDaTurma = Object.fromEntries((turmas.data ?? []).map((t) => [t.id, t.ano_id]));
  const totalGrupos = {};
  for (const grupo of grupos.data ?? []) {
    const anoId = anoDaTurma[grupo.turma_id];
    if (anoId) totalGrupos[anoId] = (totalGrupos[anoId] ?? 0) + 1;
  }

  const lista = (anos.data ?? []).map((a) => ({ ...a, total_grupos: totalGrupos[a.id] ?? 0 }));
  return {
    anos: lista,
    atual_id: lista.find((a) => a.atual)?.id ?? null,
    em_foco_id: await anoEmFocoId(),
  };
}

/** Desfaz um ano que acabou de ser criado e não pôde ser concluído. */
async function desfazerAno(anoId) {
  await supabaseAdmin.from('turmas').delete().eq('ano_id', anoId);
  const { error } = await supabaseAdmin.from('anos_letivos').delete().eq('id', anoId);
  if (error) {
    console.error('Falha ao desfazer a criacao do ano letivo', anoId, error.message);
  }
}

/**
 * Cria o ano letivo seguinte e o torna o ATUAL (exclusivo do professor).
 *
 * O que acontece:
 *  1. O ano é criado com as turmas 3A, 3B, 3C e 3D vazias (sem grupos, arquivos, materiais,
 *     relatórios, modelos ou períodos).
 *  2. Ele vira o ano atual; o anterior passa a ser arquivado (continua consultável pelo professor).
 *  3. As contas de líder, vice-líder e avaliador são DESATIVADAS (nada é apagado: os nomes
 *     continuam aparecendo nos grupos do ano arquivado).
 *
 * Se algum dos dois primeiros passos falhar, tudo é desfeito. Se só a desativação das contas
 * falhar, o ano já está criado e a resposta traz um aviso.
 *
 * @param {Object} dados Dados do novo ano.
 * @param {number} dados.ano Número do novo ano (ex.: 2027); precisa ser maior que o atual.
 * @param {string} professorId UUID do professor executor.
 * @returns {Promise<{ano: Object, contas_desativadas: number, aviso: string|null}>} Resultado.
 */
export async function criarNovoAno({ ano }, professorId) {
  const atual = await obterAnoAtual();

  if (ano <= atual.ano) {
    throw new AppError(400, `O novo ano precisa ser maior que o ano atual (${atual.ano})`);
  }

  const { data: existente } = await supabaseAdmin.from('anos_letivos').select('id').eq('ano', ano).maybeSingle();
  if (existente) {
    throw new AppError(409, `O ano ${ano} ja existe`);
  }

  // 1. Cria o ano (ainda NÃO atual) e as turmas dele
  const { data: novo, error: erroAno } = await supabaseAdmin
    .from('anos_letivos')
    .insert({ ano, atual: false })
    .select('id, ano')
    .single();

  if (erroAno) {
    if (erroAno.code === '23505') {
      throw new AppError(409, `O ano ${ano} ja existe`);
    }
    throw new AppError(400, `Falha ao criar o ano letivo: ${erroAno.message}`);
  }

  const { error: erroTurmas } = await supabaseAdmin
    .from('turmas')
    .insert(NOMES_DAS_TURMAS.map((nome) => ({ nome, ano_id: novo.id })));

  if (erroTurmas) {
    await desfazerAno(novo.id);
    throw new AppError(400, `Falha ao criar as turmas do novo ano: ${erroTurmas.message}`);
  }

  // 2. Troca o ano atual (primeiro tira a marca do antigo: só pode existir um atual)
  const { error: erroAntigo } = await supabaseAdmin.from('anos_letivos').update({ atual: false }).eq('id', atual.id);
  if (erroAntigo) {
    await desfazerAno(novo.id);
    throw new AppError(500, 'Falha ao arquivar o ano atual. Nada foi alterado.');
  }

  const { error: erroNovo } = await supabaseAdmin.from('anos_letivos').update({ atual: true }).eq('id', novo.id);
  if (erroNovo) {
    await supabaseAdmin.from('anos_letivos').update({ atual: true }).eq('id', atual.id);
    await desfazerAno(novo.id);
    throw new AppError(500, 'Falha ao ativar o novo ano. Nada foi alterado.');
  }

  // 3. Desativa as contas do ano que terminou
  const { data: desativadas, error: erroContas } = await supabaseAdmin
    .from('profiles')
    .update({ is_active: false })
    .in('role', PAPEIS_DO_ANO)
    .eq('is_active', true)
    .select('id');

  let aviso = null;
  if (erroContas) {
    console.error('Falha ao desativar as contas do ano anterior:', erroContas);
    aviso =
      'O novo ano foi criado, mas nao foi possivel desativar as contas de lider, vice e avaliador do ano anterior. ' +
      'Elas continuam ativas; tente novamente ou desative-as manualmente.';
  }

  const totalDesativadas = (desativadas ?? []).length;

  try {
    await registrarAuditoria('anos_letivos', novo.id, 'INSERT', professorId, {
      tipo: 'criar_novo_ano',
      ano,
      ano_anterior: atual.ano,
      contas_desativadas: totalDesativadas,
    });
  } catch {
    // A auditoria é complementar: não desfaz o novo ano.
  }

  return { ano: { id: novo.id, ano: novo.ano, atual: true }, contas_desativadas: totalDesativadas, aviso };
}
