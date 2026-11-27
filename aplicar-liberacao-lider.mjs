#!/usr/bin/env node
/**
 * SGAG-PDS — aplica a LIBERAÇÃO BIMESTRAL DO LÍDER em 4 arquivos que já existem no projeto:
 *   server/src/routes/index.js
 *   client/src/screens/Avaliacao.jsx
 *   client/src/screens/DetalheGrupo.jsx
 *   client/src/screens/Dashboard.jsx
 *
 * Como usar (na RAIZ do projeto, a pasta que tem "server" e "client"):
 *   node aplicar-liberacao-lider.mjs
 *
 * Segurança:
 *  - Antes de mexer, salva uma cópia do arquivo ao lado dele (nome-do-arquivo.bak-lider).
 *  - Cada trecho a trocar precisa existir EXATAMENTE uma vez. Se algum não for encontrado,
 *    o arquivo inteiro fica como está (nada é escrito) e o motivo é mostrado na tela.
 *  - Pode ser executado de novo sem problema: arquivo já alterado é reconhecido e pulado.
 *  - Funciona com quebra de linha do Windows (CRLF) e do Linux/Mac (LF); mantém a do arquivo.
 */
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(process.argv[2] ?? process.cwd());

/** Junta linhas com quebra de linha (evita escrever \n no meio dos textos). */
const L = (...linhas) => linhas.join('\n');

const ALTERACOES = [
  // ---------------------------------------------------------------------------
  {
    arquivo: 'server/src/routes/index.js',
    jaAplicado: 'liberacaoLider.routes.js',
    trocas: [
      {
        nome: 'import das rotas de liberação do líder',
        de: "import relatoriosRoutes from './relatorios.routes.js';",
        para: L(
          "import relatoriosRoutes from './relatorios.routes.js';",
          "import liberacaoLiderRoutes from './liberacaoLider.routes.js';"
        ),
      },
      {
        nome: 'montar as rotas ANTES das rotas de avaliação (o guarda precisa vir primeiro)',
        de: 'router.use(avaliacaoRoutes);',
        para: L(
          '// Liberação bimestral do líder. O guarda que barra o líder bloqueado precisa vir ANTES das rotas de avaliação',
          'router.use(liberacaoLiderRoutes);',
          'router.use(avaliacaoRoutes);'
        ),
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    arquivo: 'client/src/screens/Avaliacao.jsx',
    jaAplicado: 'lider_liberado',
    trocas: [
      {
        nome: 'carregar: líder só edita no bimestre liberado',
        de: L(
          '      const data = await api(`/grupos/${meuGrupo.id}/avaliacoes?bimestre=${bimestre}`, { token });',
          '      setGrupo(meuGrupo);',
          '      setIntegrantes(data.integrantes);',
          '      setPermissao(data.permissao);'
        ),
        para: L(
          '      const data = await api(`/grupos/${meuGrupo.id}/avaliacoes?bimestre=${bimestre}`, { token });',
          '',
          '      // O professor precisa liberar, por bimestre, a avaliação dos integrantes pelo LÍDER.',
          '      // (A liberação do vice é separada e já vem em data.permissao.)',
          '      let permissaoFinal = data.permissao;',
          "      if (session?.user?.role === 'lider') {",
          '        const { lider_liberado: liberado } = await api(`/grupos/${meuGrupo.id}/liberacoes?bimestre=${bimestre}`, {',
          '          token,',
          '        });',
          '        if (!liberado) {',
          '          permissaoFinal = {',
          '            ...data.permissao,',
          '            podeEditar: false,',
          '            motivo: `O professor ainda não liberou a avaliação dos integrantes no ${bimestre}º bimestre. O formulário fica em modo leitura até a liberação.`,',
          '          };',
          '        }',
          '      }',
          '',
          '      setGrupo(meuGrupo);',
          '      setIntegrantes(data.integrantes);',
          '      setPermissao(permissaoFinal);'
        ),
      },
      {
        nome: 'carregar: recarregar quando o papel mudar',
        de: '  }, [token, bimestre]);',
        para: '  }, [token, bimestre, session?.user?.role]);',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    arquivo: 'client/src/screens/DetalheGrupo.jsx',
    jaAplicado: 'alternarLiberacaoLider',
    trocas: [
      {
        nome: 'estados da liberação do líder',
        de: '  const [salvandoLiberacao, setSalvandoLiberacao] = useState(false);',
        para: L(
          '  const [salvandoLiberacao, setSalvandoLiberacao] = useState(false);',
          '  const [liderLiberado, setLiderLiberado] = useState(null); // null = ainda não carregou (ou indisponível)',
          '  const [salvandoLider, setSalvandoLider] = useState(false);'
        ),
      },
      {
        nome: 'carregar a liberação do líder junto com o grupo',
        de: L(
          '      setGrupo(grupo);',
          '    } catch (e) {',
          "      setErro(e.message || 'Falha ao carregar o grupo.');"
        ),
        para: L(
          '      setGrupo(grupo);',
          '      // Liberação da avaliação dos integrantes pelo líder (separada da liberação do vice)',
          '      try {',
          '        const liberacoes = await api(`/grupos/${grupoId}/liberacoes?bimestre=${bimestre}`, { token });',
          '        setLiderLiberado(liberacoes.lider_liberado);',
          '      } catch {',
          '        setLiderLiberado(null);',
          '      }',
          '    } catch (e) {',
          "      setErro(e.message || 'Falha ao carregar o grupo.');"
        ),
      },
      {
        nome: 'função que libera/retira a liberação do líder',
        de: '  if (carregando && !grupo) {',
        para: L(
          '  /** Libera ou retira a liberação da avaliação dos integrantes pelo LÍDER no bimestre selecionado. */',
          '  async function alternarLiberacaoLider() {',
          '    setSalvandoLider(true);',
          "    setErro('');",
          '    try {',
          '      await api(`/grupos/${grupoId}/liberacao-lider`, {',
          "        method: 'PUT',",
          '        token,',
          '        body: { bimestre, liberado: !liderLiberado },',
          '      });',
          '      setLiderLiberado(!liderLiberado);',
          '    } catch (e) {',
          "      setErro(e.message || 'Falha ao alterar a liberação do líder.');",
          '    } finally {',
          '      setSalvandoLider(false);',
          '    }',
          '  }',
          '',
          '  if (carregando && !grupo) {'
        ),
      },
      {
        nome: 'cartão do líder (separado do cartão do vice)',
        de: '        {/* Liberação da avaliação para o Vice-Líder (por bimestre) */}',
        para: L(
          '        {/* Liberação da avaliação dos integrantes pelo LÍDER (por bimestre; separada da liberação do vice) */}',
          '        {liderLiberado !== null && (',
          '          <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4">',
          '            <div className="min-w-0 flex-1">',
          '              <p className="flex items-center gap-2 font-semibold text-text">',
          '                {liderLiberado ? (',
          '                  <Unlock className="h-4 w-4 text-success" />',
          '                ) : (',
          '                  <Lock className="h-4 w-4 text-warning" />',
          '                )}',
          '                Avaliação dos integrantes pelo Líder no {bimestre}º bimestre',
          '              </p>',
          '              <p className="text-sm text-text-muted">',
          '                {!grupo.lider',
          "                  ? 'Este grupo ainda não tem líder definido.'",
          '                  : liderLiberado',
          "                    ? 'Liberada: o líder pode avaliar os integrantes.'",
          "                    : 'Bloqueada: o líder está em modo somente leitura.'}",
          '              </p>',
          '            </div>',
          '            <Button',
          '              size="sm"',
          "              variant={liderLiberado ? 'outline' : 'success'}",
          '              onClick={alternarLiberacaoLider}',
          '              disabled={salvandoLider || !grupo.lider}',
          '            >',
          '              {salvandoLider ? (',
          '                <Loader2 className="h-4 w-4 animate-spin" />',
          '              ) : liderLiberado ? (',
          '                <Lock className="h-4 w-4" />',
          '              ) : (',
          '                <Unlock className="h-4 w-4" />',
          '              )}',
          "              {liderLiberado ? 'Retirar liberação' : 'Liberar para o líder'}",
          '            </Button>',
          '          </Card>',
          '        )}',
          '',
          '        {/* Liberação da avaliação para o Vice-Líder (por bimestre) */}'
        ),
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    arquivo: 'client/src/screens/Dashboard.jsx',
    jaAplicado: "from '../components/LiberacaoLideres.jsx'",
    trocas: [
      {
        nome: 'import do painel de liberação dos líderes',
        de: "import PeriodosAvaliacao from '../components/PeriodosAvaliacao.jsx';",
        para: L(
          "import PeriodosAvaliacao from '../components/PeriodosAvaliacao.jsx';",
          "import LiberacaoLideres from '../components/LiberacaoLideres.jsx';"
        ),
      },
      {
        nome: 'painel de liberação dos líderes (só professor)',
        de: L('          <div className="mt-12">', '            <PeriodosAvaliacao />', '          </div>', '        )}'),
        para: L(
          '          <div className="mt-12">',
          '            <PeriodosAvaliacao />',
          '          </div>',
          '        )}',
          '',
          '        {/* Liberação, por bimestre, da avaliação dos integrantes pelos líderes (só o professor define) */}',
          "        {role === 'professor' && (",
          '          <div className="mt-12">',
          '            <LiberacaoLideres turmas={dados?.turmas ?? []} />',
          '          </div>',
          '        )}'
        ),
      },
    ],
  },
];

/** Quantas vezes um texto aparece dentro de outro. */
function contar(texto, trecho) {
  return texto.split(trecho).length - 1;
}

let falhas = 0;
let alterados = 0;

console.log(`\nProjeto: ${raiz}\n`);

for (const alteracao of ALTERACOES) {
  const caminho = path.join(raiz, alteracao.arquivo);
  const rotulo = alteracao.arquivo;

  if (!fs.existsSync(caminho)) {
    console.log(`NAO ENCONTRADO   ${rotulo}\n                 (rode o script na raiz do projeto, a pasta que tem "server" e "client")\n`);
    falhas += 1;
    continue;
  }

  const original = fs.readFileSync(caminho, 'utf8');
  const usaCRLF = original.includes('\r\n');
  const texto = original.replace(/\r\n/g, '\n');

  if (texto.includes(alteracao.jaAplicado)) {
    console.log(`JA APLICADO      ${rotulo}\n`);
    continue;
  }

  let novo = texto;
  const problemas = [];

  for (const troca of alteracao.trocas) {
    const vezes = contar(novo, troca.de);
    if (vezes !== 1) {
      problemas.push(`${troca.nome}: trecho encontrado ${vezes}x (esperado 1x)`);
      continue;
    }
    novo = novo.replace(troca.de, () => troca.para);
  }

  if (problemas.length > 0) {
    falhas += 1;
    console.log(`NAO APLICADO     ${rotulo}   (o arquivo NAO foi alterado)`);
    for (const problema of problemas) console.log(`                 - ${problema}`);
    console.log('');
    continue;
  }

  fs.writeFileSync(`${caminho}.bak-lider`, original, 'utf8');
  fs.writeFileSync(caminho, usaCRLF ? novo.replace(/\n/g, '\r\n') : novo, 'utf8');
  alterados += 1;
  console.log(`OK               ${rotulo}   (${alteracao.trocas.length} alteracoes; copia em ${path.basename(caminho)}.bak-lider)\n`);
}

if (falhas > 0) {
  console.log(`Terminou com ${falhas} problema(s). Mande esta tela para ajustarmos os trechos que nao bateram.`);
  process.exit(1);
}
console.log(alterados > 0 ? 'Tudo certo: mudancas aplicadas.' : 'Nada a fazer: tudo ja estava aplicado.');
