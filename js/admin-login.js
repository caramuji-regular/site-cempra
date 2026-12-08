const form = document.getElementById('admin-login-form');
const notice = document.getElementById('login-notice');
const client = window.cempraSupabase;

function showLoginMessage(message) {
  notice.hidden = false;
  notice.textContent = message;
}

if (!client) {
  showLoginMessage('O painel ainda não está configurado. Conecte o projeto Supabase para habilitar o acesso.');
  form.querySelector('button[type="submit"]').disabled = true;
} else {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    notice.hidden = true;

    const { data, error } = await client.auth.signInWithPassword({
      email: document.getElementById('login-email').value.trim(),
      password: document.getElementById('login-password').value
    });

    if (error) {
      showLoginMessage('Não foi possível entrar. Verifique suas credenciais ou contate a pessoa administradora.');
      button.disabled = false;
      return;
    }

    const { data: profile, error: profileError } = await client
      .from('profiles')
      .select('active')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError) {
      await client.auth.signOut();
      showLoginMessage('Não foi possível confirmar suas permissões. Verifique a conexão e tente novamente.');
      button.disabled = false;
      return;
    }

    if (!profile || !profile.active) {
      await client.auth.signOut();
      showLoginMessage('Este usuário não tem autorização ativa para acessar o painel.');
      button.disabled = false;
      return;
    }

    window.location.replace('index.html');
  });
}
