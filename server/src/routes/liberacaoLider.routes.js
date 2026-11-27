import { Router } from 'express';
import { requireAuth, requireRoles } from '../middlewares/auth.middleware.js';
import { definirLiberacao, listarLiberacao } from '../controllers/liberacaoLider.controller.js';

const router = Router();

router.get('/turmas/:turmaId/liberacao-lider', requireAuth, requireRoles('professor'), listarLiberacao);
router.put('/turmas/:turmaId/liberacao-lider', requireAuth, requireRoles('professor'), definirLiberacao);

export default router;