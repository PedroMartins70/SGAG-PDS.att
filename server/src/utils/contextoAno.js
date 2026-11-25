import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Contexto do ANO LETIVO de cada requisição.
 *
 * O professor pode abrir um ano antigo no painel; o navegador avisa isso com o
 * parâmetro ?ano_id=... em todas as chamadas. Aqui guardamos esse pedido durante a
 * requisição inteira, para os serviços saberem qual ano consultar sem precisar
 * receber o ano em cada função.
 *
 * Só o professor tem o pedido respeitado (o requireAuth chama marcarProfessor).
 * Para todos os outros perfis vale sempre o ano atual.
 */
const armazenamento = new AsyncLocalStorage();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Middleware: guarda o ano pedido (se for um UUID válido) durante a requisição.
 *
 * @param {import('express').Request} req Requisição.
 * @param {import('express').Response} res Resposta.
 * @param {Function} next Próximo passo.
 */
export function iniciarContextoAno(req, res, next) {
  const bruto = String(req.query?.ano_id ?? '').trim();
  armazenamento.run({ anoSolicitado: UUID.test(bruto) ? bruto : null, professor: false }, next);
}

/**
 * Chamado pelo requireAuth: informa se quem está na requisição é professor.
 *
 * @param {boolean} ehProfessor true se o perfil for professor.
 */
export function marcarProfessor(ehProfessor) {
  const contexto = armazenamento.getStore();
  if (contexto) contexto.professor = ehProfessor === true;
}

/**
 * Lê o contexto da requisição atual.
 *
 * @returns {{anoSolicitado: string|null, professor: boolean}} Contexto (sem pedido de ano se não houver).
 */
export function obterContextoAno() {
  return armazenamento.getStore() ?? { anoSolicitado: null, professor: false };
}
