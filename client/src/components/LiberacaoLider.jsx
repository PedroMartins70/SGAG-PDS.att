import { useCallback, useEffect, useState } from 'react';
import { Loader2, Lock, Unlock } from 'lucide-react';
import Button from './ui/Button.jsx';
import Card from './ui/Card.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../auth/AuthContext.jsx';

/**
 * Painel do professor: libera ou trava, por turma e bimestre, a avaliação do
 * Líder. Um clique vale para todos os grupos da turma.
 *
 * @param {Object} props Propriedades.
 * @param {Array<{id: string, nome: string}>} props.turmas Turmas carregadas no painel.
 * @returns {JSX.Element} Quadro de liberação.
 */
export default function LiberacaoLider({ turmas }) {
  const { session } = useAuth();
  const token = session?.token;
  const [estado, setEstado] = useState({}); // turmaId -> dados da API
  const [salvando, setSalvando] = useState(null); // `${turmaId}-${bimestre}`
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try {
      const pares = await Promise.all(
        turmas.map(async (t) => [t.id, await api(`/turmas/${t.id}/liberacao-lider`, { token })])
      );
      setEstado(Object.fromEntries(pares));
    } catch (e) {
      setErro(e.message || 'Falha ao carregar as liberações.');
    }
  }, [turmas, token]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function alternar(turmaId, bimestre, liberadoAtual) {
    setSalvando(`${turmaId}-${bimestre}`);
    setErro('');
    try {
      await api(`/turmas/${turmaId}/liberacao-lider`, {
        method: 'PUT',
        token,
        body: { bimestre, liberado: !liberadoAtual },
      });
      await carregar();
    } catch (e) {
      setErro(e.message || 'Falha ao alterar a liberação.');
    } finally {
      setSalvando(null);
    }
  }

  return (
    <div>
      <h2 className="mb-1 font-display text-2xl font-bold text-text">Liberação da avaliação do Líder</h2>
      <p className="mb-6 text-text-muted">
        Libere cada bimestre por turma. Um clique vale para todos os grupos da turma; clique de novo para travar.
      </p>

      {erro && (
        <div className="mb-4 rounded-lg border border-danger-soft bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {erro}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {turmas.map((turma) => {
          const dados = estado[turma.id];
          return (
            <Card key={turma.id} className="min-w-0 p-5">
              <h3 className="mb-3 font-display text-lg font-bold text-primary">Turma {turma.nome}</h3>
              {!dados ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              ) : dados.total_grupos === 0 ? (
                <p className="text-sm text-text-muted">Nenhum grupo criado ainda.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {dados.bimestres.map((b) => {
                    const parcial = !b.liberado && b.liberados > 0;
                    const ocupado = salvando === `${turma.id}-${b.bimestre}`;
                    return (
                      <Button
                        key={b.bimestre}
                        size="sm"
                        variant={b.liberado ? 'success' : 'outline'}
                        disabled={ocupado}
                        onClick={() => alternar(turma.id, b.bimestre, b.liberado)}
                      >
                        {ocupado ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : b.liberado ? (
                          <Unlock className="h-4 w-4" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                        {b.bimestre}º{' '}
                        {b.liberado ? 'Liberado' : parcial ? `Parcial ${b.liberados}/${b.total}` : 'Travado'}
                      </Button>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
