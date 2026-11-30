import { ico } from '../icons.js';
import { api } from '../api.js';
import { $app, emit, go } from '../utils.js';
import { setTokens } from '../session.js';

export function renderLogin(msg = '') {
  $app.innerHTML = `<div class="login"><form class="card" id="f" novalidate>
    <div class="pin ok" style="background:var(--primary-soft);border:0">${ico('chk')}</div>
    <h1>Presença Digital</h1><p class="muted"><i>Chamada automática por proximidade</i></p>
    <label for="e">E-mail</label><input id="e" type="email" autocomplete="username" required>
    <label for="s">Senha</label><input id="s" type="password" autocomplete="current-password" required>
    <div class="err" id="err" role="alert">${msg}</div>
    <button class="btn" style="width:100%;margin-top:18px">Entrar</button>
    <p style="text-align:center;margin-top:14px"><a href="#esqueci" class="link">Esqueci minha senha</a></p>
  </form></div>`;
  $app.querySelector('#f').onsubmit = async ev => {
    ev.preventDefault();
    const e = $app.querySelector('#e').value, s = $app.querySelector('#s').value;
    const err = $app.querySelector('#err'), btn = ev.target.querySelector('.btn');
    if (!e || !s) { err.textContent = 'Informe e-mail e senha.'; return; }
    btn.disabled = true; err.textContent = '';
    try {
      const t = await api.login(e, s);
      sessionStorage.setItem('pd_temp', t.senhaTemporaria ? '1' : '');
      go(''); emit('pd:nav');
    } catch (x) { setTokens(null); err.textContent = x.message; btn.disabled = false; }
  };
}

// Senha temporária: o backend só libera /me, /me/senha e /auth/* até a troca.
export function renderTrocaSenha(msg = '') {
  $app.innerHTML = `<div class="login"><form class="card" id="f" novalidate>
    <h1 style="font-size:24px">Troca de senha obrigatória</h1><p class="muted">Sua senha é temporária. Defina uma nova para continuar.</p>
    <label for="a">Senha atual</label><input id="a" type="password" autocomplete="current-password">
    <label for="n">Nova senha</label><input id="n" type="password" autocomplete="new-password">
    <p class="muted" style="margin-top:6px">8 a 72 caracteres, com pelo menos uma letra e um número.</p>
    <div class="err" id="err" role="alert">${msg}</div>
    <button class="btn" style="width:100%;margin-top:18px">Salvar nova senha</button></form></div>`;
  $app.querySelector('#f').onsubmit = async ev => {
    ev.preventDefault();
    const err = $app.querySelector('#err'); err.textContent = '';
    const nova = $app.querySelector('#n').value;
    let usuario;
    try {
      ({ usuario } = await api.me());      // /me é liberado com senha temporária; precisamos do e-mail para o novo login
      await api.trocarSenha($app.querySelector('#a').value, nova);
    } catch (x) { err.textContent = (x.fields && x.fields.map(f => f.message).join(' ')) || x.message; return; }
    // PATCH /me/senha revoga todos os refresh tokens do usuário, então /auth/refresh falharia e o access token
    // antigo (com a flag senhaTemporaria) continuaria sendo usado, gerando 403 em tudo. Entramos de novo com a nova senha.
    try {
      const t = await api.login(usuario.email, nova);
      sessionStorage.setItem('pd_temp', t.senhaTemporaria ? '1' : ''); emit('pd:nav');
    } catch {
      setTokens(null); sessionStorage.setItem('pd_temp', '');
      renderLogin('Senha alterada. Entre novamente com a nova senha.');
    }
  };
}

// POST /auth/esqueci-senha: o backend sempre responde 204 (não revela se o e-mail existe) e envia o link por e-mail.
export function renderEsqueci() {
  $app.innerHTML = `<div class="login"><form class="card" id="f" novalidate>
    <h1 style="font-size:24px">Esqueci minha senha</h1><p class="muted">Informe seu e-mail. Se ele estiver cadastrado, você receberá um link para criar uma nova senha.</p>
    <label for="e">E-mail</label><input id="e" type="email" autocomplete="username">
    <div class="err" id="err" role="alert"></div><p class="muted" id="ok" role="status"></p>
    <button class="btn" style="width:100%;margin-top:18px">Enviar link</button>
    <p style="text-align:center;margin-top:14px"><a href="#" class="link">Voltar ao login</a></p></form></div>`;
  $app.querySelector('#f').onsubmit = async ev => {
    ev.preventDefault();
    const err = $app.querySelector('#err'), ok = $app.querySelector('#ok'), btn = ev.target.querySelector('.btn');
    const email = $app.querySelector('#e').value;
    err.textContent = ''; ok.textContent = '';
    if (!email) { err.textContent = 'Informe o e-mail.'; return; }
    btn.disabled = true;
    try { await api.esqueciSenha(email); ok.textContent = 'Pronto! Se o e-mail estiver cadastrado, o link chegará em instantes. Ele vale por 30 minutos.'; }
    catch (x) { err.textContent = (x.fields && x.fields.map(f => f.message).join(' ')) || x.message; }
    finally { btn.disabled = false; }
  };
}

// Link do e-mail: redefinir-senha/?token=... redireciona para #redefinir/<token>
export function renderRedefinir(token = '') {
  token = decodeURIComponent(token || '');
  $app.innerHTML = `<div class="login"><form class="card" id="f" novalidate>
    <h1 style="font-size:24px">Nova senha</h1><p class="muted">Defina sua nova senha de acesso.</p>
    ${token ? '' : '<label for="t">Código do link</label><input id="t" autocomplete="off">'}
    <label for="n">Nova senha</label><input id="n" type="password" autocomplete="new-password">
    <label for="c">Confirme a nova senha</label><input id="c" type="password" autocomplete="new-password">
    <p class="muted" style="margin-top:6px">8 a 72 caracteres, com pelo menos uma letra e um número.</p>
    <div class="err" id="err" role="alert"></div>
    <button class="btn" style="width:100%;margin-top:18px">Salvar nova senha</button>
    <p style="text-align:center;margin-top:14px"><a href="#" class="link">Voltar ao login</a></p></form></div>`;
  $app.querySelector('#f').onsubmit = async ev => {
    ev.preventDefault();
    const err = $app.querySelector('#err'), btn = ev.target.querySelector('.btn');
    const t = token || $app.querySelector('#t').value.trim();
    const n = $app.querySelector('#n').value, c = $app.querySelector('#c').value;
    err.textContent = '';
    if (!t) { err.textContent = 'Link inválido: abra novamente o link recebido por e-mail.'; return; }
    if (n !== c) { err.textContent = 'As senhas não conferem.'; return; }
    btn.disabled = true;
    try {
      await api.redefinirSenha(t, n);
      setTokens(null); sessionStorage.setItem('pd_temp', '');
      history.replaceState(null, '', location.pathname);
      renderLogin('Senha redefinida. Entre com a nova senha.');
    } catch (x) { err.textContent = (x.fields && x.fields.map(f => f.message).join(' ')) || x.message; btn.disabled = false; }
  };
}
