import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Check, Loader2, Plus } from 'lucide-react';
import Button from './ui/Button.jsx';
import Card from './ui/Card.jsx';
import Input from './ui/Input.jsx';
import Modal from './ui/Modal.jsx';
import { api, definirAnoEmFoco } from '../services/api.js';
import { useAuth } from '../auth/AuthContext.jsx';

/**
 * Painel do ANO LETIVO (só para o professor), no topo do painel principal.
 * - Seletor de ano: abre um ano arquivado para consulta (turmas, grupos, notas, arquivos,
 *   materiais e relatórios daquele ano). Trocar de ano recarrega a página.
 * - "Novo ano letivo": cria o próximo ano, com as turmas 3A a 3D vazias, e desativa as
 *   contas de líder, vice e avaliador do ano que termina. Nada é apagado.
 *
 * Como é uma ação grande, o professor precisa digitar o número do ano para confirmar.
 *
 * @returns {JSX.Element} Painel do ano letivo.
 */
export default function AnoLetivo() {
  const { session } = useAuth();
  const token = session?.token;

  const [anos, setAnos] = useState([]);
  const [focoId, setFocoId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [aberto, setAberto] = useState(false);
  const [anoNovo, setAnoNovo] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [criando, setCriando] = useState(false);
  const [erroModal, setErroModal] = useState('');
  const [resultado, setResultado] = useState(null);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const dados = await api('/anos', { token });
      setAnos(dados.anos);
      setFocoId(dados.em_foco_id);
    } catch (e) {
      setErro(e.message || 'Nao foi possivel carregar os anos letivos.');
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const atual = anos.find((a) => a.atual);
  const emFoco = anos.find((a) => a.id === focoId);

  /** Abre o ano escolhido e recarrega a página (todas as telas passam a mostrar aquele ano). */
  function trocarAno(evento) {
    const escolhido = anos.find((a) => a.id === evento.target.value);
    if (!escolhido) return;
    definirAnoEmFoco(escolhido.atual ? null : { id: escolhido.id, ano: escolhido.ano });
    window.location.reload();
  }

  function abrirModal() {
    setAnoNovo(atual ? String(atual.ano + 1) : '');
    setConfirmacao('');
    setErroModal('');
    setResultado(null);
    setAberto(true);
  }

  /** Fecha a janela. Se um ano acabou de ser criado, recarrega para mostrar o ano novo. */
  function fechar() {
    if (resultado) {
      definirAnoEmFoco(null);
      window.location.reload();
      return;
    }
    setAberto(false);
  }

  async function criar(evento) {
    evento.preventDefault();
    setCriando(true);
    setErroModal('');
    try {
      const dados = await api('/anos', { method: 'POST', token, body: { ano: Number(anoNovo) } });
      setResultado(dados);
    } catch (e) {
      setErroModal(e.message || 'Nao foi possivel criar o ano letivo.');
    } finally {
      setCriando(false);
    }
  }

  if (carregando) return null;

  // Se o quadro não carregou (por exemplo, a migração ainda não foi executada), não atrapalha o painel
  if (erro) {
    return (
      <Card className="mb-6 p-4 text-sm text-text-muted">
        <span className="font-semibold text-text">Ano letivo:</span> {erro}
      </Card>
    );
  }

  const confirmado = confirmacao.trim() === String(anoNovo).trim() && String(anoNovo).trim() !== '';

  return (
    <>
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <CalendarDays className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-text-muted">Ano letivo</p>
            <select
              value={focoId}
              onChange={trocarAno}
              aria-label="Ano letivo"
              className="mt-0.5 h-10 max-w-full rounded-xl border border-border bg-surface px-3 text-base font-semibold text-text focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
            >
              {anos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.ano} {a.atual ? '(atual)' : '(arquivado)'} · {a.total_grupos}{' '}
                  {a.total_grupos === 1 ? 'grupo' : 'grupos'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Button variant="outline" size="sm" onClick={abrirModal}>
          <Plus className="h-4 w-4" /> Novo ano letivo
        </Button>

        {emFoco && !emFoco.atual && (
          <p className="w-full text-sm font-medium text-warning">
            Você está vendo o ano {emFoco.ano}, que está arquivado. Para voltar, escolha o ano atual acima.
          </p>
        )}
      </Card>

      <Modal open={aberto} onClose={fechar} title="Novo ano letivo">
        {resultado ? (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-success">
              <Check className="h-5 w-5" /> O ano {resultado.ano.ano} foi criado e já é o ano atual.
            </p>
            <p className="text-sm text-text-muted">
              As turmas 3A, 3B, 3C e 3D foram criadas vazias.{' '}
              <strong className="text-text">{resultado.contas_desativadas}</strong>{' '}
              {resultado.contas_desativadas === 1 ? 'conta' : 'contas'} de líder, vice e avaliador do ano anterior{' '}
              {resultado.contas_desativadas === 1 ? 'foi desativada' : 'foram desativadas'}.
            </p>
            {resultado.aviso && (
              <div className="rounded-lg border border-warning-soft bg-warning-soft px-3 py-2 text-sm font-medium text-warning">
                {resultado.aviso}
              </div>
            )}
            <Button className="w-full" onClick={fechar}>
              Concluir
            </Button>
          </div>
        ) : (
          <form onSubmit={criar} className="space-y-4">
            <p className="text-sm text-text-muted">
              Isto encerra o ano <strong className="text-text">{atual?.ano}</strong> e começa um ano novo,{' '}
              <strong className="text-text">limpo</strong>:
            </p>

            <ul className="list-disc space-y-1 pl-5 text-sm text-text-muted">
              <li>O ano atual vai para o <strong className="text-text">arquivo</strong>. Turmas, grupos, notas, arquivos, materiais e relatórios continuam guardados e você pode abri-los pelo seletor.</li>
              <li>O ano novo começa com as turmas 3A a 3D <strong className="text-text">vazias</strong>, sem grupos, materiais, relatórios, modelo do trabalho ou períodos da banca.</li>
              <li>As contas de <strong className="text-text">líder, vice e avaliador</strong> são <strong className="text-text">desativadas</strong> (ninguém do ano anterior consegue mais entrar). Nada é apagado.</li>
              <li>A sua conta de professor continua a mesma.</li>
            </ul>

            <Input
              label="Número do novo ano"
              type="number"
              value={anoNovo}
              onChange={(e) => setAnoNovo(e.target.value)}
              min={atual ? atual.ano + 1 : 2000}
              max="2100"
              required
            />

            <Input
              label={`Para confirmar, digite ${anoNovo || 'o ano'} novamente`}
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              placeholder={anoNovo}
              autoComplete="off"
            />

            {erroModal && <p className="text-sm font-medium text-danger">{erroModal}</p>}

            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
              <Button type="submit" variant="danger" className="flex-1" disabled={criando || !confirmado}>
                {criando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {criando ? 'Criando...' : 'Criar ano letivo'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
