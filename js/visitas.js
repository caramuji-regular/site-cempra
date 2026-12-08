if (window.cempraSupabase) {
  const visitKey = 'cempra_visit_token';
  let visitToken = '';
  try {
    visitToken = sessionStorage.getItem(visitKey) || '';
    if (!visitToken) {
      visitToken = crypto.randomUUID();
      sessionStorage.setItem(visitKey, visitToken);
    }
  } catch (error) {
    visitToken = crypto.randomUUID();
    console.warn('A sessão do navegador não está disponível para consolidar visitas:', error.message);
  }
  const pagePath = `${location.pathname}${location.hash ? location.hash.split('?')[0] : ''}`.slice(0, 200);
  window.cempraSupabase.from('page_visits')
    .insert({ page_path: pagePath, visit_token: visitToken })
    .then(({ error }) => {
      if (error) console.warn('Não foi possível registrar esta visita:', error.message);
    });
}
