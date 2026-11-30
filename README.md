# Presença Digital — Frontend Web

HTML + CSS + JavaScript (módulos ES), sem build. Segue o `FRONTEND_DESIGN.md` e consome o backend Spring Boot.

## Como rodar
1. **Backend** (outra pasta, somente leitura): PostgreSQL com o banco `automation` (usuário `postgres`, senha `root`, padrões do `application-dev.yaml`) e `mvn spring-boot:run` — sobe em `http://localhost:8080`.
   No perfil `dev` o backend cria usuários de teste (senha **Senha1234**):
   - professor: `prof.dev@instituicao.edu.br`
   - alunos: `aluno1.dev@instituicao.edu.br`, `aluno2.dev@instituicao.edu.br`
2. **Frontend**: abra esta pasta no VS Code, instale **Live Server** e use *Open with Live Server*.
   A porta/host já estão em `.vscode/settings.json` (`localhost:5173`) porque o CORS do backend só libera
   `http://localhost:3000` e `http://localhost:5173`. Abra **http://localhost:5173** (não `127.0.0.1`).
   Outra origem? Suba o backend com `CORS_ORIGINS=http://localhost:5500` (variável de ambiente, sem alterar código).

## Endpoints usados (todos existem no backend)
| Tela | Endpoint |
|---|---|
| Login / sessão | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /me` |
| Senha temporária | `PATCH /me/senha` |
| Aluno — início | `GET /me/aulas?perfil=ESTUDANTE`, `GET /me/matriculas`, `GET /me/matriculas/{id}/presencas` |
| Aluno — check-in | `POST /aulas/{id}/checkin` `{codigo}` |
| Aluno — disciplina | `GET /me/matriculas/{id}/presencas` |
| Professor — início | `GET /me/aulas?perfil=PROFESSOR`, `POST /aulas/{id}/abrir-chamada`, `POST /aulas/{id}/encerrar-chamada`, `GET /aulas/{id}/chamada` |
| Professor — pauta | `GET /aulas/{id}`, `GET /aulas/{id}/presencas`, `GET /turmas/{id}/matriculas` |

## Comportamentos importantes
- O **código da chamada** é fixo (6 caracteres) e tem prazo; a tela mostra contagem regressiva (não há rotação a cada 30 s).
  Depois de expirado o backend encerra a chamada sozinho e registra falta para quem não marcou.
- **Fechar chamada** gera falta para os alunos sem registro (confirmação na tela).
- O aluno registra presença digitando o código no navegador (BLE é exclusivo do app mobile e não é usado na web).
- Usuário com mais de um perfil (aluno e professor) vê um botão para alternar.
- Usuário somente administrador vê um aviso: não há painel administrativo nesta versão.
- Tokens JWT ficam em `sessionStorage`; o `access token` é renovado automaticamente ao expirar.
- Datas/horas são exibidas como o backend envia (hora de Brasília), com segundos nos registros.

## Estrutura
`css/styles.css` tokens e componentes · `js/config.js` URL da API · `js/http.js` cliente HTTP (JWT + refresh) ·
`js/api.js` endpoints · `js/format.js` formatação · `js/ui/layout.js` · `js/pages/` login, aluno, professor · `js/main.js` rotas por perfil

## Publicação (GitHub Pages + Render)
- `js/config.js` aponta para `https://automacao-presenca-backend.onrender.com`.
- No Render, defina a variável `CORS_ORIGINS=https://SEU-USUARIO.github.io` (somente o domínio, sem repositório e sem barra final) e reinicie o serviço.
- No plano gratuito do Render o serviço "dorme" após inatividade: o primeiro login pode levar ~1 minuto.
- Repositório do frontend na raiz: `index.html`, `css/`, `js/`. Settings → Pages → Deploy from a branch → `main` / `(root)`.
