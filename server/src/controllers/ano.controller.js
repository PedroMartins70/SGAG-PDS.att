import { z } from 'zod';
import { asyncHandler } from '../middlewares/error.middleware.js';
import * as anoService from '../services/ano.service.js';

/** Corpo do POST /api/anos */
const criarAnoSchema = z.object({
  ano: z.coerce
    .number({ invalid_type_error: 'Informe o ano com 4 digitos' })
    .int('Informe o ano com 4 digitos')
    .min(2000, 'Ano invalido')
    .max(2100, 'Ano invalido'),
});

/**
 * GET /api/anos — Lista os anos letivos (professor), com o ano atual e o ano em foco.
 */
export const listarAnos = asyncHandler(async (req, res) => {
  res.json(await anoService.listarAnos());
});

/**
 * POST /api/anos — Cria o próximo ano letivo e o torna o atual (professor).
 * Desativa as contas de líder, vice-líder e avaliador do ano que termina.
 */
export const criarAno = asyncHandler(async (req, res) => {
  const { ano } = criarAnoSchema.parse(req.body);
  const resultado = await anoService.criarNovoAno({ ano }, req.user.id);
  res.status(201).json(resultado);
});
