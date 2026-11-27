import { asyncHandler } from '../middlewares/error.middleware.js';
import { liberacaoLiderSchema } from '../validations/schemas.js';
import * as liberacaoLiderService from '../services/liberacaoLider.service.js';

/**
 * GET /api/turmas/:turmaId/liberacao-lider — Situação da liberação do líder
 * por bimestre na turma (exclusivo do Professor).
 */
export const listarLiberacao = asyncHandler(async (req, res) => {
  const resultado = await liberacaoLiderService.listarLiberacoesLiderTurma(req.params.turmaId);
  res.json(resultado);
});

/**
 * PUT /api/turmas/:turmaId/liberacao-lider — Libera ou trava um bimestre para
 * todos os grupos da turma (exclusivo do Professor).
 */
export const definirLiberacao = asyncHandler(async (req, res) => {
  const { bimestre, liberado } = liberacaoLiderSchema.parse(req.body);
  const resultado = await liberacaoLiderService.definirLiberacaoLiderTurma({
    turmaId: req.params.turmaId,
    bimestre,
    liberado,
    professorId: req.user.id,
  });
  res.json(resultado);
});