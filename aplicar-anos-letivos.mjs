#!/usr/bin/env node
/**
 * SGAG-PDS — aplica as mudanças de ANO LETIVO em 4 arquivos que já existem no projeto:
 *   server/src/services/materiais.service.js
 *   server/src/services/grupo.service.js
 *   server/src/services/auth.service.js
 *   client/src/screens/Dashboard.jsx
 *
 * Como usar (na RAIZ do projeto, a pasta que tem "server" e "client"):
 *   node aplicar-anos-letivos.mjs
 *
 * Segurança:
 *  - Antes de mexer, salva uma cópia do arquivo ao lado dele (nome-do-arquivo.bak-anos).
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
    arquivo: 'server/src/services/materiais.service.js',
    jaAplicado: "from './ano.service.js'",
    trocas: [
      {
        nome: 'import do ano letivo',
        de: L("import { registrarAuditoria } from '../utils/audit.js';"),
        para: L("import { registrarAuditoria } from '../utils/audit.js';", "import { anoEmFocoId } from './ano.service.js';"),
      },
      {
        nome: 'listar materiais de aula (professor: só o ano em foco)',
        de: L(
          "  if (usuario.role === 'professor') {",
          "    if (turmaId) consulta = consulta.eq('turma_id', turmaId);",
          "  } else if (usuario.role === 'lider' || usuario.role === 'vice_lider') {"
        ),
        para: L(
          "  if (usuario.role === 'professor') {",
          '    // Só os materiais das turmas do ano letivo em foco (o atual, ou o arquivado que o professor abriu)',
          '    const anoId = await anoEmFocoId();',
          '    const { data: turmasDoAno, error: erroTurmasDoAno } = await supabaseAdmin',
          "      .from('turmas')",
          "      .select('id')",
          "      .eq('ano_id', anoId);",
          '    if (erroTurmasDoAno) {',
          "      throw new AppError(500, 'Falha ao listar os materiais');",
          '    }',
          '    const idsDoAno = (turmasDoAno ?? []).map((t) => t.id);',
          '    if (idsDoAno.length === 0) return [];',
          "    consulta = consulta.in('turma_id', idsDoAno);",
          "    if (turmaId) consulta = consulta.eq('turma_id', turmaId);",
          "  } else if (usuario.role === 'lider' || usuario.role === 'vice_lider') {"
        ),
      },
      {
        nome: 'listar modelos do trabalho',
        de: L(
          '  const { data, error } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('bimestre, nome_original, mime, tamanho, observacao, updated_at');",
          '  if (error) {',
          "    throw new AppError(500, 'Falha ao listar os modelos');",
          '  }'
        ),
        para: L(
          '  const anoId = await anoEmFocoId();',
          '  const { data, error } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('bimestre, nome_original, mime, tamanho, observacao, updated_at')",
          "    .eq('ano_id', anoId);",
          '  if (error) {',
          "    throw new AppError(500, 'Falha ao listar os modelos');",
          '  }'
        ),
      },
      {
        nome: 'salvar modelo: buscar o modelo anterior do ano',
        de: L(
          '  const { data: anterior } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('*')",
          "    .eq('bimestre', bimestre)",
          '    .maybeSingle();'
        ),
        para: L(
          '  const anoId = await anoEmFocoId();',
          '  const { data: anterior } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('*')",
          "    .eq('bimestre', bimestre)",
          "    .eq('ano_id', anoId)",
          '    .maybeSingle();'
        ),
      },
      {
        nome: 'salvar modelo: gravar o ano',
        de: L('  const linha = {', '    bimestre,', '    caminho: anterior?.caminho,'),
        para: L('  const linha = {', '    ano_id: anoId,', '    bimestre,', '    caminho: anterior?.caminho,'),
      },
      {
        nome: 'salvar modelo: único por ano e bimestre',
        de: ".upsert(linha, { onConflict: 'bimestre' })",
        para: ".upsert(linha, { onConflict: 'ano_id,bimestre' })",
      },
      {
        nome: 'link do modelo',
        de: L(
          '  const { data: modelo } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('caminho, nome_original')",
          "    .eq('bimestre', bimestre)",
          '    .maybeSingle();'
        ),
        para: L(
          '  const anoId = await anoEmFocoId();',
          '  const { data: modelo } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('caminho, nome_original')",
          "    .eq('bimestre', bimestre)",
          "    .eq('ano_id', anoId)",
          '    .maybeSingle();'
        ),
      },
      {
        nome: 'excluir modelo',
        de: L(
          '  const { data: modelo } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('*')",
          "    .eq('bimestre', bimestre)",
          '    .maybeSingle();',
          '  if (!modelo) {',
          "    throw new AppError(404, 'Nao ha modelo enviado para este bimestre');",
          '  }',
          '',
          "  const { error } = await supabaseAdmin.from('modelos_trabalho').delete().eq('bimestre', bimestre);"
        ),
        para: L(
          '  const anoId = await anoEmFocoId();',
          '  const { data: modelo } = await supabaseAdmin',
          "    .from('modelos_trabalho')",
          "    .select('*')",
          "    .eq('bimestre', bimestre)",
          "    .eq('ano_id', anoId)",
          '    .maybeSingle();',
          '  if (!modelo) {',
          "    throw new AppError(404, 'Nao ha modelo enviado para este bimestre');",
          '  }',
          '',
          "  const { error } = await supabaseAdmin.from('modelos_trabalho').delete().eq('id', modelo.id);"
        ),
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    arquivo: 'server/src/services/grupo.service.js',
    jaAplicado: "from './ano.service.js'",
    trocas: [
      {
        nome: 'import do ano letivo',
        de: "import { urlsDasLogos } from './arquivo.service.js';",
        para: L("import { urlsDasLogos } from './arquivo.service.js';", "import { obterAnoAtual } from './ano.service.js';"),
      },
      {
        nome: 'perfil livre em outro grupo: só vale dentro do mesmo ano',
        de: L(
          '  const { data, error } = await supabaseAdmin',
          "    .from('grupos')",
          "    .select('id, nome')",
          "    .or(`lider_id.eq.${perfilId},vice_lider_id.eq.${perfilId}`)",
          "    .neq('id', grupoId);"
        ),
        para: L(
          '  // Só conta como "já é líder de outro grupo" dentro do MESMO ano letivo (em anos diferentes pode: quem repete de ano)',
          '  const { data: grupoAlvo } = await supabaseAdmin',
          "    .from('grupos')",
          "    .select('turmas(ano_id)')",
          "    .eq('id', grupoId)",
          '    .maybeSingle();',
          '  const anoDoGrupo = grupoAlvo?.turmas?.ano_id;',
          '',
          '  let consulta = supabaseAdmin',
          "    .from('grupos')",
          "    .select('id, nome, turmas!inner(ano_id)')",
          "    .or(`lider_id.eq.${perfilId},vice_lider_id.eq.${perfilId}`)",
          "    .neq('id', grupoId);",
          "  if (anoDoGrupo) consulta = consulta.eq('turmas.ano_id', anoDoGrupo);",
          '  const { data, error } = await consulta;'
        ),
      },
      {
        nome: 'meu grupo: só o do ano atual',
        de: L(
          '  const { data: grupo, error } = await supabaseAdmin',
          "    .from('grupos')",
          "    .select('id, turma_id, nome, lider_id, vice_lider_id')",
          "    .or(`lider_id.eq.${userId},vice_lider_id.eq.${userId}`)",
          '    .maybeSingle();'
        ),
        para: L(
          '  // Só o grupo do ano letivo ATUAL (os grupos de anos anteriores ficam só para consulta do professor)',
          '  const anoAtual = await obterAnoAtual();',
          '  const { data: grupo, error } = await supabaseAdmin',
          "    .from('grupos')",
          "    .select('id, turma_id, nome, lider_id, vice_lider_id, turmas!inner(ano_id)')",
          "    .or(`lider_id.eq.${userId},vice_lider_id.eq.${userId}`)",
          "    .eq('turmas.ano_id', anoAtual.id)",
          '    .maybeSingle();'
        ),
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    arquivo: 'server/src/services/auth.service.js',
    jaAplicado: ".eq('is_active', true)\n    .order('nome', { ascending: true });",
    trocas: [
      {
        nome: 'contas e senhas: só contas ativas (as do ano arquivado ficam fora da lista)',
        de: L("    .in('role', PERFIS_REDEFINIVEIS)", "    .order('nome', { ascending: true });"),
        para: L("    .in('role', PERFIS_REDEFINIVEIS)", "    .eq('is_active', true)", "    .order('nome', { ascending: true });"),
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    arquivo: 'client/src/screens/Dashboard.jsx',
    jaAplicado: "from '../components/AnoLetivo.jsx'",
    trocas: [
      {
        nome: 'import do painel do ano letivo',
        de: "import Avaliacao from './Avaliacao.jsx';",
        para: L("import AnoLetivo from '../components/AnoLetivo.jsx';", "import Avaliacao from './Avaliacao.jsx';"),
      },
      {
        nome: 'painel do ano letivo no topo (só professor)',
        de: '      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{conteudo()}</main>',
        para: L(
          '      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">',
          '        {professor && <AnoLetivo />}',
          '        {conteudo()}',
          '      </main>'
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

  fs.writeFileSync(`${caminho}.bak-anos`, original, 'utf8');
  fs.writeFileSync(caminho, usaCRLF ? novo.replace(/\n/g, '\r\n') : novo, 'utf8');
  alterados += 1;
  console.log(`OK               ${rotulo}   (${alteracao.trocas.length} alteracoes; copia em ${path.basename(caminho)}.bak-anos)\n`);
}

if (falhas > 0) {
  console.log(`Terminou com ${falhas} problema(s). Mande esta tela para ajustarmos os trechos que nao bateram.`);
  process.exit(1);
}
console.log(alterados > 0 ? 'Tudo certo: mudancas aplicadas.' : 'Nada a fazer: tudo ja estava aplicado.');
