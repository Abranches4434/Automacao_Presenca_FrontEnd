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

## Telas e endpoints
Todos os endpoints do backend são usados, **exceto** (por decisão): BLE (`POST /me/token-ble`, `POST /aulas/{id}/detectar-presenca` — exclusivo do app mobile)
e `POST /admin/manutencao/limpar-dados` (exige o cabeçalho `X-Confirmacao`, que o CORS do backend não libera).

| Perfil | Telas |
|---|---|
| Público | Login, Esqueci minha senha (`/auth/esqueci-senha`), Nova senha pelo link do e-mail (`/auth/redefinir-senha`) |
| Todos | Perfil: nome/e-mail (`PATCH /me`), trocar senha, sair de todos os dispositivos (`/auth/logout-todos`) · alternar entre perfis (aluno, professor, administrador) |
| Aluno | Início (presença de hoje + check-in), Disciplina (frequência, notas e avaliações), Aulas (agenda `GET /aulas`), Boletim (+ exportar PDF/CSV), Histórico, Grade semanal |
| Professor | Aulas do dia (com seletor de data), Minhas turmas, Turma (aulas, matriculados, frequência, avaliações e notas, diário de classe, horários, encerrar turma, exportar diário/notas), Pauta da aula (chamada, conteúdo, cancelamento, lançamento manual de presenças), Matrícula do aluno, Grade semanal |
| Administrador | Usuários (criar, editar, desativar/reativar, trocar/resetar senha, desbloquear), Estudantes (situação, matrículas, boletim, histórico, grade), Professores (turmas, grade), Cursos (matriz curricular), Disciplinas (pré-requisitos), Períodos letivos (iniciar/encerrar), Dias não letivos, Turmas (tudo do professor + criar, editar, iniciar, gerar aulas, reabrir, cancelar, horários, matricular), Matrículas (trancar/destrancar/cancelar), Aulas (criar reposição/extra, reabrir chamada), Auditoria (filtros + antes/depois), Diagnóstico |

### Link de redefinição de senha
O backend envia `RESET_PASSWORD_URL + token` (padrão `http://localhost:5173/redefinir-senha?token=`). A página `redefinir-senha/index.html`
repassa o token para a tela `#redefinir/<token>`. No GitHub Pages, defina no Render `RESET_PASSWORD_URL=https://SEU-USUARIO.github.io/REPOSITORIO/redefinir-senha?token=`.

## Estrutura
`css/styles.css` tokens e componentes · `js/config.js` URL da API · `js/http.js` cliente HTTP (JWT + refresh) ·
`js/api.js` endpoints · `js/format.js` formatação · `js/ui/layout.js` menu por perfil · `js/ui/kit.js` componentes (modal de formulário, tabela, paginação, filtros, rótulos dos enums) ·
`js/pages/` login, perfil, aluno, professor, turma (compartilhada), aula (compartilhada), admin · `js/main.js` rotas por perfil · `redefinir-senha/` destino do link do e-mail

## Publicação (GitHub Pages + Render)
- `js/config.js` aponta para `https://automacao-presenca-backend.onrender.com`.
- No Render, defina a variável `CORS_ORIGINS=https://SEU-USUARIO.github.io` (somente o domínio, sem repositório e sem barra final) e reinicie o serviço.
- No plano gratuito do Render o serviço "dorme" após inatividade: o primeiro login pode levar ~1 minuto.
- Repositório do frontend na raiz: `index.html`, `css/`, `js/`. Settings → Pages → Deploy from a branch → `main` / `(root)`.
