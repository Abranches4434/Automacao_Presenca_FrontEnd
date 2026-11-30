# AGENTS.md — Presença Digital (frontend web)

## O projeto
Frontend web estático (HTML + CSS + JS com módulos ES, **sem build, sem framework**) do sistema Presença Digital,
para os perfis **aluno** e **professor**. Consome um backend Spring Boot já existente.

## Regras inegociáveis
- **Design:** seguir `FRONTEND_DESIGN.md` à risca (cores só as do guia, raios, sombra, ícone de marcador — nunca Bluetooth,
  todo registro de presença mostra dia + hora com segundos, vocabulário fixo: Presença, Chamada, Pauta, Frequência, Falta, Disciplina, Aula, Matriculados).
- **Backend é somente leitura.** Não alterar, não commitar, não abrir PR. Se faltar algo na API, documentar e perguntar ao dono.
- **Não inventar endpoints ou dados.** Usar só o que existe no código do backend (lista abaixo). Sem mocks.
- Preservar o que já funciona; mudanças pequenas e localizadas. Código e textos de interface em pt-BR.

## Estrutura
- `index.html` · `css/styles.css` (tokens + componentes do design system)
- `js/config.js` (`API_BASE`) · `js/http.js` (fetch + JWT + refresh automático em 401) · `js/api.js` (endpoints)
- `js/session.js` (tokens em sessionStorage) · `js/format.js` (datas/etiquetas, funções puras) · `js/utils.js` (estado, helpers)
- `js/ui/layout.js` (menu por perfil, abas no mobile, alternância aluno/professor/admin) · `js/ui/kit.js` (formModal, tabela, paginação, filtros, rótulos de enums, exportação)
- `js/pages/`: `login.js` (+ esqueci/redefinir senha), `perfil.js` (perfil + grade), `aluno.js`, `professor.js`, `turma.js` e `aula.js` (compartilhadas professor/admin, `admin` liga ações extras), `admin.js` (config `R` por recurso + detalhes)
- `js/main.js` (rotas por hash `#`, controle de acesso por perfil)

## Rodar localmente
Abrir com Live Server em **http://localhost:5173** (não 127.0.0.1): o CORS do backend (dev) libera só `localhost:3000` e `localhost:5173`.
Para backend local, trocar `API_BASE` para `http://localhost:8080`. Backend publicado: `https://automacao-presenca-backend.onrender.com`
(Render gratuito: primeira requisição pode demorar ~1 min). Em produção definir `CORS_ORIGINS` no Render com a origem do site (ex.: `https://USUARIO.github.io`).
Perfil `dev` do backend cria usuários de teste (senha `Senha1234`): `prof.dev@instituicao.edu.br`, `aluno1.dev@instituicao.edu.br`.

## Contratos do backend (lidos do código)
- Auth: `POST /auth/login {email,senha}` → `{accessToken, refreshToken, expiresIn, tokenType, senhaTemporaria}`; `POST /auth/refresh {refreshToken}`; `POST /auth/logout`.
  Com `senhaTemporaria`, só `/me`, `/me/senha` e `/auth/*` funcionam até `PATCH /me/senha {senhaAntiga, novaSenha}`.
  `PATCH /me/senha` **revoga todos os refresh tokens**: depois dele é preciso novo `POST /auth/login` (o refresh falha e o
  access token antigo mantém a flag `senhaTemporaria`, gerando 403 em todas as rotas). O admin inicial nasce com senha temporária.
- `GET /me` → `{usuario, perfis[ADMIN|PROFESSOR|ESTUDANTE], estudante, professor}`
- Aluno: `GET /me/aulas?perfil=ESTUDANTE` (aulas de hoje, com `minhaPresenca`), `GET /me/matriculas?size=100` (Page),
  `GET /me/matriculas/{id}/presencas` (`resumo` + `aulas[]`), `POST /aulas/{id}/checkin {codigo}`.
- Professor: `GET /me/aulas?perfil=PROFESSOR`, `POST /aulas/{id}/abrir-chamada {duracaoMinutos?}`, `POST /aulas/{id}/encerrar-chamada`,
  `GET /aulas/{id}/chamada` → `{codigo, expiraEm}`, `GET /aulas/{id}`, `GET /aulas/{id}/presencas`, `GET /turmas/{id}/matriculas?size=300`.
- Lista completa em `js/api.js`; todos os endpoints do backend estão no front, exceto BLE (só mobile) e `limpar-dados` (header `X-Confirmacao` bloqueado pelo CORS).
- Listagens são `Page`: aceitar `{content, totalPages, number}` e `{content, page:{...}}` (`pg()` em `kit.js`). `max-page-size` = 100 (selects carregam no máximo 100 itens).
- Exportações (PDF/CSV) via `download()` em `http.js`; o nome do arquivo é gerado no front (CORS não expõe `Content-Disposition`).
- Código da chamada é **fixo** (não rotativo) e expira; encerrar chamada gera falta para quem não registrou.
- Datas vêm como hora de parede (LocalDate/LocalTime/LocalDateTime, sem fuso); `LocalDateTime` pode vir sem segundos quando `:00` (ver `format.js`).
- Erros: JSON `{status, message, fields?}`.

## Estado atual e pendências
- Todas as telas renderizadas sem erros num DOM simulado (jsdom) com respostas no formato dos DTOs. **Ainda não testado contra o backend real no navegador.**
- Selects de cadastro (estudantes, turmas, usuários) carregam até 100 itens (limite do backend); com mais registros será preciso busca.
- Ícones de marcador em `js/icons.js` são aproximações; trocar pelos paths oficiais `mdiMapMarkerOutline/Radius/Check` de `@mdi/js` para fidelidade ao mobile.
- Ideias: testes automatizados no repositório.
