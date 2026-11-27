import { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, Lock } from 'lucide-react';
import Card from './ui/Card.jsx';
import FormularioAvaliacao from './FormularioAvaliacao.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { BLOCOS, ESCALA, TOTAL_MAXIMO, formatarNota } from '../lib/criteriosAvaliacao.js';
import { SITUACOES, textoDoPeriodo } from '../lib/periodoBanca.js';

const BIMESTRES = [1, 2, 3, 4];

/**
 * Áreas usadas na média por área (pedido do professor, para lançar as notas
 * separadas no sistema da escola). Cada área soma os blocos da ficha da banca.
 */
const AREAS = [
  { id: 'escrita', titulo: 'Escrita', blocos: ['topicos', 'abnt_coerencia'], maximo: 2 },
  { id: 'apresentacao', titulo: 'Apresentação', blocos: ['apresentacao_oral'], maximo: 1 },
  { id: 'pitch', titulo: 'Pitch', blocos: ['pitch'], maximo: 1 },
];

/** Formata a data no padrão brasileiro (dd/mm/aaaa). */
function formatarData(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR');
}

/**
 * Avaliação da banca de um grupo, por bimestre.
 * - Avaliador: preenche e salva a própria avaliação (4 blocos + comentário),
 *   mas SÓ dentro do período liberado pelo professor.
 * - Professor: vê todas as avaliações (somente leitura), com o nome real de
 *   cada avaliador e o nome genérico ao lado (ex.: "Maria (Avaliador 2)").
 * - Líder e Vice-Líder: veem as avaliações (somente leitura), com os
 *   avaliadores ANÔNIMOS ("Avaliador 1", "Avaliador 2"...).
 *
 * Para quem só consulta (professor, líder, vice), aparece a média geral da banca
 * e também a média por área (Escrita, Apresentação e Pitch).
 *
 * O servidor decide quem pode editar e quais nomes aparecem; este componente
 * apenas mostra o que recebeu.
 *
 * @param {Object} props
 * @param {string} props.grupoId UUID do grupo.
 * @param {number} [props.bimestre] Se informado, usa o bimestre da tela que o
 *        chamou. Se não, mostra o seletor de bimestre aqui dentro.
 */
export default function AvaliacaoBanca({ grupoId, bimestre: bimestreExterno }) {
  const { session } = useAuth();
  const token = session?.token;

  const [bimestreInterno, setBimestreInterno] = useState(1);
  const bimestre = bimestreExterno ?? bimestreInterno;

  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const resposta = await api(`/grupos/${grupoId}/avaliacoes-banca?bimestre=${bimestre}`, { token });
      setDados(resposta);
    } catch (e) {
      setDados(null);
      setErro(e.message || 'Nao foi possivel carregar a avaliacao da banca.');
    } finally {
      setCarregando(false);
    }
  }, [grupoId, bimestre, token]);

  useEffect(() => {
    setFeedback(null);
    carregar();
  }, [carregar]);

  async function salvar({ itens, comentario }) {
    setSalvando(true);
    setFeedback(null);
    try {
      await api(`/grupos/${grupoId}/avaliacoes-banca`, {
        method: 'PUT',
        token,
        body: { bimestre, itens, comentario },
      });
      await carregar();
      setFeedback({ tipo: 'ok', texto: 'Avaliação salva!' });
    } catch (e) {
      setFeedback({ tipo: 'erro', texto: e.message || 'Falha ao salvar.' });
      carregar(); // se o período fechou enquanto a página estava aberta, o formulário trava
    } finally {
      setSalvando(false);
    }
  }

  const minha = dados?.avaliacoes?.[0];
  const ehAvaliador = dados?.permissao?.ehAvaliador;
  const podeEditar = dados?.permissao?.podeEditar;

  return (
    <section className="space-y-4">
      <h2 className="font-display text-xl font-bold text-text">Avaliação da banca</h2>

      {bimestreExterno === undefined && (
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-text">Bimestre:</span>
          <div className="flex gap-1">
            {BIMESTRES.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBimestreInterno(b)}
                className={`h-9 w-9 rounded-lg text-sm font-bold transition-all ${
                  bimestre === b
                    ? 'bg-primary text-white'
                    : 'border border-border bg-surface text-text-muted hover:border-primary'
                }`}
              >
                {b}º
              </button>
            ))}
          </div>
        </div>
      )}

      {carregando ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : erro ? (
        <Card className="p-6 text-center text-sm text-text-muted">{erro}</Card>
      ) : ehAvaliador ? (
        <>
          <AvisoPeriodo periodo={dados.periodo} destaque />
          {podeEditar && (
            <p className="text-sm text-text-muted">
              Escolha uma nota para cada bloco e, se quiser, deixe suas observações. Você pode
              editar e salvar novamente enquanto o período estiver aberto.
            </p>
          )}
          <FormularioAvaliacao
            valoresIniciais={
              minha ? { notas: minha.notas, itens: minha.itens, comentario: minha.comentario } : undefined
            }
            somenteLeitura={!podeEditar}
            salvando={salvando}
            onSalvar={salvar}
          />
          {feedback && (
            <p
              role="status"
              className={`flex items-center gap-1 text-sm font-medium ${
                feedback.tipo === 'ok' ? 'text-success' : 'text-danger'
              }`}
            >
              {feedback.tipo === 'ok' && <Check className="h-4 w-4" />} {feedback.texto}
            </p>
          )}
        </>
      ) : (
        <>
          <AvisoPeriodo periodo={dados?.periodo} />
          {dados?.avaliacoes?.length ? (
            <>
              {dados.resumo.quantidade > 1 && (
                <p className="text-sm text-text-muted">
                  Média da banca: <strong className="text-text">{formatarNota(dados.resumo.media_total)}</strong> /{' '}
                  {formatarNota(TOTAL_MAXIMO)} ({dados.resumo.quantidade} avaliadores)
                </p>
              )}

              {/* Média por área (Escrita, Apresentação e Pitch) */}
              <MediasPorArea avaliacoes={dados.avaliacoes} />

              {dados.avaliacoes.map((avaliacao) => (
                <CartaoAvaliador key={avaliacao.id} avaliacao={avaliacao} />
              ))}

              {/* Só líder e vice recebem este campo: todos os comentários juntos, sem identificar o avaliador */}
              {typeof dados.comentarios_agrupados === 'string' && (
                <ComentariosJuntos texto={dados.comentarios_agrupados} />
              )}
            </>
          ) : (
            <Card className="p-6 text-center text-sm text-text-muted">
              Nenhum avaliador registrou nota neste bimestre ainda.
            </Card>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Mostra a situação do período de avaliação do bimestre.
 * Para o avaliador (destaque), aparece uma caixa chamativa quando estiver fechado.
 */
function AvisoPeriodo({ periodo, destaque = false }) {
  if (!periodo) return null;
  const situacao = SITUACOES[periodo.situacao] ?? SITUACOES.nao_definido;

  if (destaque && !periodo.aberto) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-warning-soft bg-warning-soft px-3 py-2 text-sm font-medium text-warning">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{textoDoPeriodo(periodo)}</span>
      </div>
    );
  }

  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${situacao.classe}`}>{situacao.texto}</span>
      {textoDoPeriodo(periodo)}
    </p>
  );
}

/** Converte uma nota em centavos inteiros (evita erro de arredondamento ao somar). */
const emCentavos = (valor) => Math.round((Number(valor) || 0) * 100);

/**
 * Média por área da banca: para cada avaliador soma as notas dos blocos da área
 * e depois tira a média entre os avaliadores. A tabela mostra também a nota de
 * cada avaliador em cada área, para conferência.
 *
 * - Escrita = Tópicos obrigatórios + Normas ABNT e coerência (máx. 2,00)
 * - Apresentação = Apresentação oral (máx. 1,00)
 * - Pitch = Apresentação pitch (máx. 1,00)
 *
 * @param {Object} props Propriedades.
 * @param {Object[]} props.avaliacoes Avaliações da banca no bimestre (já sem nomes para líder/vice).
 * @returns {JSX.Element} Tabela com a média por área.
 */
function MediasPorArea({ avaliacoes }) {
  const quantidade = avaliacoes.length;

  const linhas = AREAS.map((area) => {
    const porAvaliador = avaliacoes.map((avaliacao) =>
      area.blocos.reduce((soma, blocoId) => soma + emCentavos(avaliacao.notas?.[blocoId]), 0)
    );
    const total = porAvaliador.reduce((soma, centavos) => soma + centavos, 0);
    const mediaCentavos = Math.round(total / quantidade);
    return { area, porAvaliador, mediaCentavos };
  });

  return (
    <Card className="p-4 sm:p-5">
      <h3 className="font-display text-base font-bold text-text">Média por área</h3>
      <p className="mt-1 text-xs text-text-muted">
        Soma das notas de cada avaliador na área, e a média entre os {quantidade}{' '}
        {quantidade === 1 ? 'avaliador' : 'avaliadores'}.
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-text-muted">
              <th className="py-2 pr-4 font-semibold">Área</th>
              {avaliacoes.map((avaliacao, indice) => {
                const { nome, rotulo } = avaliacao.avaliador ?? {};
                return (
                  <th key={avaliacao.id} className="px-3 py-2 text-right font-semibold">
                    {rotulo ?? nome ?? `Avaliador ${indice + 1}`}
                  </th>
                );
              })}
              <th className="py-2 pl-3 text-right font-bold text-text">Média</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ area, porAvaliador, mediaCentavos }) => (
              <tr key={area.id} className="border-b border-border last:border-0">
                <td className="py-2 pr-4 font-semibold text-text">
                  {area.titulo}{' '}
                  <span className="text-xs font-normal text-text-muted">/ {formatarNota(area.maximo)}</span>
                </td>
                {porAvaliador.map((centavos, indice) => (
                  <td key={avaliacoes[indice].id} className="px-3 py-2 text-right text-text-muted">
                    {formatarNota(centavos / 100)}
                  </td>
                ))}
                <td className="py-2 pl-3 text-right font-display text-base font-extrabold text-primary">
                  {formatarNota(mediaCentavos / 100)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/**
 * Resumo somente leitura da avaliação de um avaliador.
 *
 * O que aparece no título depende do que o servidor enviou:
 * - Professor: nome real + selo com o nome genérico (ex.: "Maria Souza" [Avaliador 2]).
 * - Líder e Vice-Líder: só "Avaliador 2" (o nome real nunca chega aqui).
 */
function CartaoAvaliador({ avaliacao }) {
  const { nome, rotulo } = avaliacao.avaliador ?? {};
  const titulo = nome ?? rotulo ?? 'Avaliador';
  const selo = rotulo && nome && nome !== rotulo ? rotulo : null;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-2 font-semibold text-text">
            {titulo}
            {selo && (
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">{selo}</span>
            )}
          </p>
          <p className="text-xs text-text-muted">Atualizada em {formatarData(avaliacao.updated_at)}</p>
        </div>
        <span className="rounded-full bg-primary-soft px-3 py-1 text-sm font-bold text-primary">
          {formatarNota(avaliacao.nota_total)} / {formatarNota(TOTAL_MAXIMO)}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {BLOCOS.map((bloco) => {
          const nota = avaliacao.notas[bloco.id];
          const notasDosTopicos = avaliacao.itens?.[bloco.id];
          // Avaliações antigas (uma nota por bloco) mostram o rótulo da escala antiga
          const rotuloNota = notasDosTopicos ? null : ESCALA.find((item) => item.valor === nota)?.rotulo;
          return (
            <div key={bloco.id} className="rounded-lg border border-border bg-surface-muted px-3 py-2">
              <p className="text-xs text-text-muted">{bloco.titulo}</p>
              <p className="font-semibold text-text">
                {formatarNota(nota)}{' '}
                <span className="text-xs font-normal text-text-muted">
                  {notasDosTopicos ? `/ ${formatarNota(bloco.maximo)}` : rotuloNota}
                </span>
              </p>

              {notasDosTopicos && (
                <ul className="mt-2 space-y-1 border-t border-border pt-2">
                  {bloco.itens.map((item) => (
                    <li key={item.id} className="flex items-baseline justify-between gap-3 text-xs">
                      <span className="min-w-0 flex-1 text-text-muted">{item.rotulo}</span>
                      <span className="shrink-0 font-semibold text-text">
                        {notasDosTopicos[item.id] === undefined ? '—' : formatarNota(notasDosTopicos[item.id])}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {avaliacao.comentario && (
        <p className="mt-3 whitespace-pre-wrap rounded-lg bg-canvas px-3 py-2 text-sm text-text">
          {avaliacao.comentario}
        </p>
      )}
    </Card>
  );
}

/**
 * Comentários de todos os avaliadores reunidos em um único bloco, para o líder e
 * o vice. Não mostra quem escreveu cada um. O servidor já manda o texto pronto, com
 * 5 quebras de linha entre um comentário e outro; a barra de rolagem evita que o
 * bloco fique gigante.
 *
 * @param {Object} props Propriedades.
 * @param {string} props.texto Comentários juntos (vazio se ninguém comentou).
 * @returns {JSX.Element} Bloco de comentários.
 */
function ComentariosJuntos({ texto }) {
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="font-display text-base font-bold text-text">Comentários da banca</h3>
      <p className="mt-1 text-xs text-text-muted">
        Todos os comentários dos avaliadores, reunidos e sem identificação.
      </p>

      {texto ? (
        <div
          role="region"
          aria-label="Comentários da banca"
          tabIndex={0}
          className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-canvas px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          {texto}
        </div>
      ) : (
        <p className="mt-3 text-sm text-text-muted">Nenhum avaliador deixou comentário neste bimestre.</p>
      )}
    </Card>
  );
}
