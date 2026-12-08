(async function carregarConfiguracoesPublicas() {
  if (!window.cempraSupabase) return;
  const { data, error } = await window.cempraSupabase.from('site_settings')
    .select('key, value')
    .in('key', ['public_phone', 'public_email', 'public_announcement']);

  if (error) {
    console.warn('Não foi possível carregar as configurações públicas:', error.message);
  } else {
    const settings = Object.fromEntries((data || []).map(item => [item.key, item.value]));
    const phone = typeof settings.public_phone === 'string' ? settings.public_phone.trim() : '';
    const email = typeof settings.public_email === 'string' ? settings.public_email.trim() : '';
    const announcement = typeof settings.public_announcement === 'string' ? settings.public_announcement.trim() : '';

    if (phone) {
      document.querySelectorAll('[data-public-phone]').forEach(link => {
        link.textContent = link.dataset.publicPhone === 'plain' ? phone : `📞 ${phone}`;
        link.href = `tel:${phone.replace(/[^\d+]/g, '')}`;
      });
    }
    if (email) {
      document.querySelectorAll('[data-public-email]').forEach(link => {
        link.textContent = link.dataset.publicEmail === 'plain' ? email : `✉️ ${email}`;
        link.href = `mailto:${email}`;
      });
    }
    const announcementNode = document.getElementById('site-announcement');
    if (announcementNode && announcement) {
      announcementNode.textContent = announcement;
      announcementNode.hidden = false;
    }
  }
})();
