# Guia: anos letivos no SGAG-PDS

## O que isso faz

- O sistema passa a ter **anos letivos**. Sempre existe um **ano atual**, e os anteriores ficam **arquivados** (guardados e consultáveis).
- No painel do professor aparece o quadro **Ano letivo**, com:
  - um **seletor** para abrir um ano arquivado e ver turmas, grupos, notas, arquivos, materiais e relatórios daquele ano;
  - o botão **Novo ano letivo**.
- **Novo ano letivo** cria o ano seguinte **limpo**:
  - turmas 3A, 3B, 3C e 3D vazias (sem grupos, materiais, relatórios, modelo do trabalho ou períodos da banca);
  - o ano anterior vai para o arquivo;
  - as contas de **líder, vice e avaliador** são **desativadas** (ninguém do ano anterior entra mais). **Nada é apagado**: os nomes continuam nos grupos do ano arquivado.
  - a conta do professor continua a mesma.
- Para confirmar, o professor precisa **digitar o número do ano**.
- Quando o professor está num ano arquivado, uma faixa amarela no rodapé da tela avisa e tem o botão **Voltar ao ano atual**.
- Líder, vice e avaliador **sempre** veem só o ano atual.

---

## Arquivos

Extraia o `.zip` por cima da raiz do projeto (a pasta que tem `server` e `client`).

| Arquivo | Pasta | |
|---|---|---|
| `migracao_anos_letivos.sql` | `server/sql/` | **Novo** |
| `contextoAno.js` | `server/src/utils/` | **Novo** |
| `ano.service.js` | `server/src/services/` | **Novo** |
| `ano.controller.js` | `server/src/controllers/` | **Novo** |
| `ano.routes.js` | `server/src/routes/` | **Novo** |
| `turma.service.js` | `server/src/services/` | Substitui |
| `periodoBanca.service.js` | `server/src/services/` | Substitui |
| `relatorios.service.js` | `server/src/services/` | Substitui |
| `avaliacaoBanca.service.js` | `server/src/services/` | Substitui |
| `auth.middleware.js` | `server/src/middlewares/` | Substitui |
| `index.js` | `server/src/routes/` | Substitui |
| `api.js` | `client/src/services/` | Substitui |
| `AnoLetivo.jsx`, `AnoBanner.jsx` | `client/src/components/` | **Novos** |
| `App.jsx` | `client/src/` | Substitui |
| `aplicar-anos-letivos.mjs` | raiz do projeto | Script (passo 4) |

`relatorios.service.js` e `avaliacaoBanca.service.js` já trazem as mudanças anteriores (comentários juntos, anonimato, nota por tópico).

Quatro arquivos **seus** são alterados pelo script do passo 4, e não por cópia: `materiais.service.js`, `grupo.service.js`, `auth.service.js` e `Dashboard.jsx`.

---

## Passo a passo

### 1. Confira o ano

Abra `migracao_anos_letivos.sql` e veja a linha `SELECT 2026, TRUE`. **2026 é o ano em andamento**, e tudo o que existe hoje será colocado nele. Se o seu ano letivo atual for outro, troque o número.

### 2. Rode o SQL

No **SQL Editor do Supabase**, cole o conteúdo do arquivo inteiro e clique em **Run**. Em seguida, **faça os passos 3 a 5 sem demora**: o código antigo não conhece as regras novas (por exemplo, ele grava o modelo do trabalho de um jeito que o banco novo não aceita mais).

Para conferir, rode a consulta comentada no fim do arquivo. Tudo deve aparecer dentro do ano atual.

### 3. Copie os arquivos

Extraia o zip por cima do projeto, aceitando substituir.

### 4. Aplique as mudanças nos 4 arquivos seus

No terminal, na **raiz do projeto**:

```powershell
node aplicar-anos-letivos.mjs
```

Deve aparecer `OK` para os quatro arquivos. O script:
- salva uma cópia de cada arquivo (`nome.bak-anos`) antes de mexer;
- só altera um arquivo se **todos** os trechos forem encontrados;
- pode ser rodado de novo sem problema ("JA APLICADO").

Se aparecer `NAO APLICADO`, **o arquivo não foi alterado**. Copie a tela e me mande.

### 5. Reinicie e teste

```powershell
npm run dev
```

Teste nesta ordem:
1. Entre como **professor**. No topo do painel aparece **Ano letivo: 2026 (atual)**.
2. Confira que turmas, grupos, materiais, relatórios e períodos estão todos lá, como antes.
3. Clique em **Novo ano letivo**, confirme e veja o ano novo vazio.
4. No seletor, escolha **2026 (arquivado)**. Tudo do ano antigo aparece, com a faixa amarela no rodapé.
5. Tente entrar com uma conta de **líder** do ano antigo: deve ser recusada (conta desativada).

> Dica: antes do passo 3 do teste, se quiser ensaiar sem risco, tire uma **cópia de segurança do banco** (Supabase > Database > Backups). A criação do ano não apaga nada, mas desativa as contas.

---

## Perguntas frequentes

**Quem repete de ano (um líder que continua)?**
A conta foi desativada, não apagada. Para reativar, rode no SQL Editor:

```sql
UPDATE public.profiles SET is_active = TRUE WHERE email = 'pessoa@gmail.com';
```

Depois, no ano novo, designe a pessoa como líder do novo grupo normalmente. O sistema permite liderar um grupo por ano. Se for um **avaliador**, vincule as turmas do ano novo no quadro "Avaliadores e turmas".

**O professor pode editar um ano arquivado?**
Pode. Nesta versão os anos arquivados são para consulta, mas **a edição não é bloqueada**. A faixa amarela avisa em qual ano você está.

**E se eu criar o ano errado?**
Os anos não podem ser apagados pela tela. Se criou um ano por engano, me avise antes de mexer no banco.

**As contas desativadas somem do sistema?**
Somem das listas ("Contas e senhas", escolha de líder/vice e "Avaliadores e turmas"). Continuam existindo no banco, e os nomes continuam nos grupos do ano arquivado.

---

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| "Ano letivo atual nao encontrado" | O SQL não foi executado | Refaça o passo 2 |
| Erro ao salvar modelo do trabalho ou período da banca logo após o SQL | O código antigo ainda está no ar | Conclua os passos 3 a 5 e reinicie o servidor |
| O quadro "Ano letivo" mostra uma mensagem de erro no painel | O servidor não foi reiniciado, ou o SQL não foi rodado | Reinicie o servidor e confira o passo 2 |
| `NAO APLICADO` no script | O arquivo seu é diferente do que eu vi | Mande a tela do script |
| Líder logado vê "Nenhum grupo encontrado" | O líder é do ano antigo ou ainda não foi designado a um grupo do ano atual | Designe-o em "Cadastro de Grupos" |
| Erro `ano_id` ao filtrar algo | Alguma rota rejeita parâmetros que não conhece | Mande a mensagem do terminal do servidor |
