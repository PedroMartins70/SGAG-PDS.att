import { Router } from 'express';
import { requireAuth, requireRoles } from '../middlewares/auth.middleware.js';
import { criarAno, listarAnos } from '../controllers/ano.controller.js';

const router = Router();

// Anos letivos (montado em /api/anos): só o professor lista e cria
router.get('/', requireAuth, requireRoles('professor'), listarAnos);
router.post('/', requireAuth, requireRoles('professor'), criarAno);

export default router;
