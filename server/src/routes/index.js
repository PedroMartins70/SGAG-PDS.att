import { Router } from 'express';
import { iniciarContextoAno } from '../utils/contextoAno.js';
import authRoutes from './auth.routes.js';
import profileRoutes from './profile.routes.js';
import turmaRoutes from './turma.routes.js';
import grupoRoutes from './grupo.routes.js';
import avaliacaoRoutes from './avaliacao.routes.js';
import liberacaoLiderRoutes from './liberacaoLider.routes.js';
import arquivoRoutes from './arquivo.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import auditRoutes from './audit.routes.js';
import avaliacaoBancaRoutes from './avaliacaoBanca.routes.js';
import materiaisRoutes from './materiais.routes.js';
import relatoriosRoutes from './relatorios.routes.js';
import anoRoutes from './ano.routes.js';

const router = Router();

// Guarda o ano letivo pedido (?ano_id=...) durante cada requisição; só vale para o professor
router.use(iniciarContextoAno);

router.use('/auth', authRoutes);
router.use('/profiles', profileRoutes);
// Liberação da avaliação do líder por turma (registrada antes de /turmas)
router.use(liberacaoLiderRoutes);
router.use('/turmas', turmaRoutes);
router.use(grupoRoutes);
router.use(avaliacaoRoutes);
router.use(arquivoRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/audit-logs', auditRoutes);
router.use(avaliacaoBancaRoutes);
router.use(materiaisRoutes);
router.use(relatoriosRoutes);
// Anos letivos (listar e criar o próximo ano)
router.use('/anos', anoRoutes);

export default router;