import { CalendarDays } from 'lucide-react';
import { definirAnoEmFoco, lerAnoEmFoco } from '../services/api.js';
import { useAuth } from '../auth/AuthContext.jsx';

/**
 * Aviso fixo (embaixo, no centro da tela) mostrado ao professor quando ele está vendo um
 * ano letivo ARQUIVADO. Em qualquer tela, um clique em "Voltar ao ano atual" resolve.
 * Não aparece para os outros perfis.
 *
 * @returns {JSX.Element|null} Aviso ou nada, se o professor estiver no ano atual.
 */
export default function AnoBanner() {
  const { session } = useAuth();
  const foco = lerAnoEmFoco();

  if (!foco || session?.user?.role !== 'professor') return null;

  function voltar() {
    definirAnoEmFoco(null);
    window.location.reload();
  }

  return (
    <div
      role="status"
      className="fixed bottom-3 left-1/2 z-50 flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border border-warning-soft bg-warning-soft px-4 py-2 text-sm font-semibold text-warning shadow-lg"
    >
      <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Você está vendo o ano letivo {foco.ano} (arquivado).</span>
      <button type="button" onClick={voltar} className="underline underline-offset-2 hover:opacity-80">
        Voltar ao ano atual
      </button>
    </div>
  );
}
