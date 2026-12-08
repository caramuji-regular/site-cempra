const adminClient = window.cempraSupabase;
const adminLayout = document.getElementById('admin-layout');
const adminLoading = document.getElementById('admin-loading');
const adminView = document.getElementById('admin-view');
const adminNotice = document.getElementById('admin-notice');
const adminTitles = {
  dashboard: 'Painel',
  animals: 'Animais',
  adoptions: 'Adoções',
  donations: 'Doações',
  veterinarians: 'Veterinários e atendimentos',
  users: 'Usuários e permissões',
  reports: 'Relatórios',
  settings: 'Configurações'
};
let adminProfile = null;
let cachedAnimals = [];
let cachedVeterinarians = [];
let checkingAdminAccess = false;

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(value));
}

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);
}

function showNotice(message, kind) {
  adminNotice.hidden = false;
  adminNotice.dataset.kind = kind || 'info';
  adminNotice.textContent = message;
  adminNotice.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function hideNotice() {
  adminNotice.hidden = true;
  adminNotice.textContent = '';
  delete adminNotice.dataset.kind;
}

function badge(status, label) {
  return `<span class="admin-badge" data-status="${escapeHtml(status)}">${escapeHtml(label)}</span>`;
}

function statusLabel(status) {
  return ({
    available: 'Disponível',
    in_process: 'Em processo',
    adopted: 'Adotado',
    treatment: 'Em tratamento',
    archived: 'Arquivado',
    received: 'Recebida',
    reviewing: 'Em análise',
    approved: 'Aprovada',
    rejected: 'Recusada',
    scheduled: 'Agendado',
    completed: 'Concluído',
    cancelled: 'Cancelado',
    active: 'Ativo',
    inactive: 'Inativo'
  })[status] || status;
}

async function loadCount(table, filters) {
  let query = adminClient.from(table).select('id', { count: 'exact', head: true });
  if (filters) query = filters(query);
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

function metricCard(label, value, note, icon) {
  return `<article class="admin-metric">
    <span class="admin-metric-icon" aria-hidden="true">${icon}</span>
    <span class="admin-metric-label">${escapeHtml(label)}</span>
    <strong>${escapeHtml(value)}</strong>
    <small>${escapeHtml(note)}</small>
  </article>`;
}

async function renderDashboard() {
  adminView.innerHTML = '<p class="admin-panel">Carregando indicadores…</p>';
  const [animals, available, adopted, treatment, pending, donationCount, donations, visits, visitRows, recentRequests] = await Promise.all([
    loadCount('animals'),
    loadCount('animals', query => query.eq('status', 'available')),
    loadCount('animals', query => query.eq('status', 'adopted')),
    loadCount('animals', query => query.eq('status', 'treatment')),
    loadCount('adoption_requests', query => query.in('status', ['received', 'reviewing'])),
    loadCount('donations'),
    adminClient.from('donations').select('amount, donation_type').limit(5000),
    loadCount('page_visits', query => query.gte('visited_at', new Date(Date.now() - 30 * 86400000).toISOString())),
    adminClient.from('page_visits').select('visited_at').gte('visited_at', new Date(Date.now() - 6 * 86400000).toISOString()).order('visited_at'),
    adminClient.from('adoption_requests').select('id, applicant_name, status, created_at, animals(name)').order('created_at', { ascending: false }).limit(5)
  ]);
  if (donations.error) throw donations.error;
  if (visitRows.error) throw visitRows.error;
  if (recentRequests.error) throw recentRequests.error;

  const donationTotal = (donations.data || []).reduce((total, item) => total + Number(item.amount || 0), 0);
  const visitCounts = new Map();
  for (const visit of visitRows.data || []) {
    const date = new Date(visit.visited_at);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    visitCounts.set(key, (visitCounts.get(key) || 0) + 1);
  }
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    return { label: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(date).replace('.', ''), count: visitCounts.get(key) || 0 };
  });
  const maxVisits = Math.max(1, ...days.map(day => day.count));
  const chart = days.map(day => `<div class="admin-chart-column">
    <strong>${day.count}</strong>
    <span class="admin-chart-bar" style="height:${Math.max(4, Math.round(day.count / maxVisits * 118))}px" role="img" aria-label="${day.count} visitas" title="${day.count} visitas ${escapeHtml(day.label)}"></span>
    <span>${escapeHtml(day.label)}</span>
  </div>`).join('');
  const recent = recentRequests.data || [];

  adminView.innerHTML = `
    <div class="admin-section-head"><div><h2>Visão geral</h2><p>Indicadores atualizados a partir dos registros do CEMPRA.</p></div></div>
    <div class="admin-metrics">
      ${metricCard('Animais cadastrados', animals, 'Registros no sistema', '🐾')}
      ${metricCard('Disponíveis para adoção', available, 'Aguardando uma família', '♡')}
      ${metricCard('Adoções realizadas', adopted, 'Animais com status adotado', '♥')}
      ${metricCard('Em tratamento', treatment, 'Acompanhamento veterinário', '✚')}
      ${metricCard('Solicitações abertas', pending, 'Recebidas ou em análise', '✉')}
      ${metricCard('Doações recebidas', donationCount, `Total financeiro: ${formatCurrency(donationTotal)}`, '＋')}
      ${metricCard('Visitas nos últimos 30 dias', visits, 'Visualizações anônimas de páginas', '↗')}
    </div>
    <div class="admin-grid-two">
      <section class="admin-panel" aria-labelledby="visits-title"><h2 id="visits-title">Visitas ao site</h2><p class="admin-panel-subtitle">Acessos registrados nos últimos 7 dias</p><div class="admin-chart">${chart}</div></section>
      <section class="admin-panel"><h2>Solicitações recentes</h2><p class="admin-panel-subtitle">Acompanhe os novos interessados</p>
        ${recent.length ? `<ul class="admin-summary-list">${recent.map(item => `<li><span><strong>${escapeHtml(item.applicant_name)}</strong><br>${escapeHtml(item.animals && item.animals.name || 'Animal removido')}</span>${badge(item.status, statusLabel(item.status))}</li>`).join('')}</ul>` : '<p class="admin-empty">Ainda não há solicitações de adoção.</p>'}
        <a class="btn btn-pequeno btn-contorno" href="#adoptions">Ver solicitações</a>
      </section>
    </div>`;
}

function tableMarkup(headers, rows, emptyMessage) {
  return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr>${headers.map(header => `<th>${header}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td class="admin-empty" colspan="${headers.length}">${escapeHtml(emptyMessage)}</td></tr>`}</tbody></table></div>`;
}

function showDialog(content) {
  const existing = adminView.querySelector('.admin-dialog');
  if (existing) existing.remove();
  adminView.insertAdjacentHTML('beforeend', `<dialog class="admin-dialog">${content}</dialog>`);
  const dialog = adminView.querySelector('.admin-dialog');
  dialog.showModal();
  return dialog;
}

function field(label, name, value, type) {
  return `<div class="admin-field"><label for="field-${name}">${escapeHtml(label)}</label><input id="field-${name}" name="${name}" type="${type || 'text'}" value="${escapeHtml(value || '')}"></div>`;
}

function selectField(label, name, selected, options) {
  return `<div class="admin-field"><label for="field-${name}">${escapeHtml(label)}</label><select id="field-${name}" name="${name}">${options.map(([value, text]) => `<option value="${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>${escapeHtml(text)}</option>`).join('')}</select></div>`;
}

function formDialog(title, formName, fields, recordId) {
  return showDialog(`<h2>${escapeHtml(title)}</h2>
    <form class="admin-form" data-form="${formName}" data-id="${escapeHtml(recordId || '')}">
      <div class="admin-form-grid">${fields}</div>
      <div class="admin-form-actions"><button class="btn btn-contorno" type="button" data-action="close-dialog">Cancelar</button><button class="btn" type="submit">Salvar</button></div>
    </form>`);
}

async function renderAnimals() {
  const { data, error } = await adminClient.from('animals').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  cachedAnimals = data || [];
  const rows = cachedAnimals.map(animal => `<tr data-row-search="${escapeHtml(`${animal.name} ${animal.species} ${animal.status}`.toLowerCase())}">
    <td><strong>${escapeHtml(animal.name)}</strong></td><td>${escapeHtml(animal.species)}</td><td>${escapeHtml(animal.age || '—')}</td>
    <td>${badge(animal.status, statusLabel(animal.status))}</td>
    <td><div class="admin-table-actions"><button class="btn btn-pequeno btn-contorno" data-action="edit-animal" data-id="${animal.id}">Editar</button><button class="btn btn-pequeno btn-perigo" data-action="delete-animal" data-id="${animal.id}">Excluir</button></div></td>
  </tr>`).join('');
  adminView.innerHTML = `<div class="admin-section-head"><div><h2>Cadastro de animais</h2><p>Atualize fichas e situações; animais disponíveis aparecem no site público.</p></div><button class="btn" data-action="new-animal">+ Cadastrar animal</button></div>
    <div class="admin-toolbar"><input class="admin-search" type="search" placeholder="Pesquisar por nome, espécie ou situação" aria-label="Pesquisar animais"></div>
    ${tableMarkup(['Nome', 'Espécie', 'Idade', 'Situação', 'Ações'], rows, 'Nenhum animal cadastrado.')}`;
}

function openAnimalForm(animal) {
  const item = animal || {};
  const fields = `
    <input type="hidden" name="id" value="${escapeHtml(item.id || '')}">
    <input type="hidden" name="photo_url" value="${escapeHtml(item.photo_url || '')}">
    ${field('Nome', 'name', item.name)}
    ${selectField('Espécie', 'species', item.species || 'cachorro', [['cachorro', 'Cachorro'], ['gato', 'Gato'], ['cavalo', 'Cavalo'], ['outro', 'Outro']])}
    ${field('Idade', 'age', item.age)}
    ${field('Porte', 'size', item.size)}
    ${selectField('Sexo', 'sex', item.sex || 'Não informado', [['Não informado', 'Não informado'], ['Fêmea', 'Fêmea'], ['Macho', 'Macho']])}
    ${selectField('Situação', 'status', item.status || 'available', [['available', 'Disponível'], ['in_process', 'Em processo de adoção'], ['adopted', 'Adotado'], ['treatment', 'Em tratamento'], ['archived', 'Arquivado']])}
    <div class="admin-field"><label for="field-vaccinated">Vacinação em dia</label><select id="field-vaccinated" name="vaccinated"><option value="false" ${!item.vaccinated ? 'selected' : ''}>Não / pendente</option><option value="true" ${item.vaccinated ? 'selected' : ''}>Sim</option></select></div>
    <div class="admin-field admin-field-wide"><label for="field-photo">Foto (JPG, PNG ou WebP; até 8 MB)</label><input id="field-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp"></div>
    <div class="admin-field admin-field-wide"><label for="field-description">Descrição</label><textarea id="field-description" name="description">${escapeHtml(item.description || '')}</textarea></div>`;
  formDialog(item.id ? 'Editar ficha do animal' : 'Cadastrar animal', 'animal', fields, item.id);
}

async function renderAdoptions() {
  const { data, error } = await adminClient.from('adoption_requests').select('id, applicant_name, phone, email, message, status, created_at, animal_id, animals(name)').order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data || []).map(request => `<tr data-row-search="${escapeHtml(`${request.applicant_name} ${request.email} ${request.phone} ${request.animals && request.animals.name || ''}`.toLowerCase())}">
    <td><strong>${escapeHtml(request.applicant_name)}</strong><br><small>${escapeHtml(request.email)}</small></td>
    <td>${escapeHtml(request.animals && request.animals.name || 'Animal removido')}</td><td>${escapeHtml(request.phone)}</td><td>${formatDate(request.created_at)}</td>
    <td><select class="admin-inline-select" aria-label="Situação de ${escapeHtml(request.applicant_name)}" data-status-for="${request.id}">${[['received','Recebida'],['reviewing','Em análise'],['approved','Aprovada'],['rejected','Recusada']].map(([value,label]) => `<option value="${value}" ${request.status === value ? 'selected' : ''}>${label}</option>`).join('')}</select></td>
    <td><button class="btn btn-pequeno btn-contorno" data-action="save-adoption-status" data-id="${request.id}" data-animal="${escapeHtml(request.animal_id || '')}">Atualizar</button>
      <button class="btn btn-pequeno btn-contorno" data-action="view-adoption-message" data-id="${request.id}">Mensagem</button></td>
  </tr>`).join('');
  adminView.innerHTML = `<div class="admin-section-head"><div><h2>Solicitações de adoção</h2><p>Dados pessoais visíveis apenas para a equipe autorizada.</p></div></div>
    <div class="admin-toolbar"><input class="admin-search" type="search" placeholder="Pesquisar interessado, e-mail ou animal" aria-label="Pesquisar solicitações"></div>
    ${tableMarkup(['Interessado', 'Animal', 'Telefone', 'Data', 'Andamento', 'Ações'], rows, 'Nenhuma solicitação recebida.')}`;
  adminView.dataset.requests = JSON.stringify((data || []).map(({ id, message }) => ({ id, message })));
}

async function renderDonations() {
  const { data, error } = await adminClient.from('donations').select('*').order('received_at', { ascending: false });
  if (error) throw error;
  const rows = (data || []).map(donation => `<tr data-row-search="${escapeHtml(`${donation.donor_name} ${donation.item_description} ${donation.donation_type}`.toLowerCase())}">
    <td>${formatDate(donation.received_at)}</td><td>${donation.donation_type === 'financial' ? 'Financeira' : 'Material'}</td>
    <td>${escapeHtml(donation.donor_name || 'Não identificado')}</td><td>${donation.donation_type === 'financial' ? formatCurrency(donation.amount) : escapeHtml(donation.item_description)}</td>
    <td><button class="btn btn-pequeno btn-perigo" data-action="delete-donation" data-id="${donation.id}">Excluir</button></td></tr>`).join('');
  adminView.innerHTML = `<div class="admin-section-head"><div><h2>Registro de doações</h2><p>Controle interno de contribuições financeiras e materiais.</p></div><button class="btn" data-action="new-donation">+ Registrar doação</button></div>
    <div class="admin-toolbar"><input class="admin-search" type="search" placeholder="Pesquisar doações" aria-label="Pesquisar doações"></div>
    ${tableMarkup(['Recebida em', 'Tipo', 'Doador', 'Descrição / valor', 'Ações'], rows, 'Nenhuma doação registrada.')}`;
}

async function renderVeterinarians() {
  const [vetsResult, appointmentsResult] = await Promise.all([
    adminClient.from('veterinarians').select('*').order('name'),
    adminClient.from('appointments').select('id, title, details, scheduled_at, status, veterinarians(name), animals(name)').order('scheduled_at', { ascending: false }).limit(100)
  ]);
  if (vetsResult.error) throw vetsResult.error;
  if (appointmentsResult.error) throw appointmentsResult.error;
  cachedVeterinarians = vetsResult.data || [];
  const vetRows = cachedVeterinarians.map(vet => `<tr data-row-search="${escapeHtml(`${vet.name} ${vet.specialty} ${vet.category}`.toLowerCase())}">
    <td><strong>${escapeHtml(vet.name)}</strong></td><td>${escapeHtml(vet.specialty || '—')}</td><td>${escapeHtml(vet.category || '—')}</td>
    <td>${badge(vet.active ? 'active' : 'inactive', vet.active ? 'Ativo' : 'Inativo')}</td>
    <td><div class="admin-table-actions"><button class="btn btn-pequeno btn-contorno" data-action="edit-veterinarian" data-id="${vet.id}">Editar</button><button class="btn btn-pequeno btn-perigo" data-action="delete-veterinarian" data-id="${vet.id}">Excluir</button></div></td></tr>`).join('');
  const appointmentRows = (appointmentsResult.data || []).map(item => `<tr>
    <td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.veterinarians && item.veterinarians.name || 'Sem profissional')}</td><td>${escapeHtml(item.animals && item.animals.name || '—')}</td>
    <td>${formatDate(item.scheduled_at)}</td><td>${badge(item.status, statusLabel(item.status))}</td>
    <td><button class="btn btn-pequeno btn-contorno" data-action="cycle-appointment" data-id="${item.id}" data-status="${item.status}">Atualizar situação</button></td></tr>`).join('');
  adminView.innerHTML = `<div class="admin-section-head"><div><h2>Equipe veterinária</h2><p>Profissionais e agenda de atendimentos.</p></div><button class="btn" data-action="new-veterinarian">+ Novo profissional</button></div>
    ${tableMarkup(['Nome', 'Especialidade', 'Categoria', 'Status', 'Ações'], vetRows, 'Nenhum profissional cadastrado.')}
    <div class="admin-section-head"><div><h2>Atendimentos</h2><p>Organize consultas, tratamentos e retornos.</p></div><button class="btn btn-contorno" data-action="new-appointment">+ Agendar atendimento</button></div>
    ${tableMarkup(['Atendimento', 'Veterinário', 'Animal', 'Data', 'Status', 'Ações'], appointmentRows, 'Nenhum atendimento agendado.')}`;
}

function openVetForm(vet) {
  const item = vet || {};
  formDialog(item.id ? 'Editar profissional' : 'Cadastrar veterinário', 'veterinarian',
    `<input type="hidden" name="id" value="${escapeHtml(item.id || '')}">
    ${field('Nome', 'name', item.name)}
    ${field('Especialidade', 'specialty', item.specialty)}
    ${field('Categoria', 'category', item.category)}
    ${field('URL da foto (opcional)', 'photo_url', item.photo_url, 'url')}
    ${field('Telefone', 'phone', item.phone, 'tel')}
    ${field('E-mail', 'email', item.email, 'email')}
    ${selectField('Situação', 'active', item.active === false ? 'false' : 'true', [['true','Ativo'],['false','Inativo']])}`);
}

async function openAppointmentForm() {
  const animalsResult = await adminClient.from('animals').select('id,name').neq('status', 'archived').order('name');
  if (animalsResult.error) throw animalsResult.error;
  const veterinarians = cachedVeterinarians.filter(vet => vet.active);
  if (!veterinarians.length) throw new Error('Cadastre ao menos um veterinário ativo antes de agendar.');
  const vetOptions = veterinarians.map(vet => `<option value="${vet.id}">${escapeHtml(vet.name)}</option>`).join('');
  const animalOptions = (animalsResult.data || []).map(animal => `<option value="${animal.id}">${escapeHtml(animal.name)}</option>`).join('');
  formDialog('Agendar atendimento', 'appointment',
    `<div class="admin-field admin-field-wide"><label for="field-title">Atendimento</label><input id="field-title" name="title" required></div>
    <div class="admin-field"><label for="field-veterinarian_id">Veterinário</label><select id="field-veterinarian_id" name="veterinarian_id" required>${vetOptions}</select></div>
    <div class="admin-field"><label for="field-animal_id">Animal</label><select id="field-animal_id" name="animal_id"><option value="">Não vinculado</option>${animalOptions}</select></div>
    <div class="admin-field admin-field-wide"><label for="field-scheduled_at">Data e hora</label><input id="field-scheduled_at" name="scheduled_at" type="datetime-local" required></div>
    <div class="admin-field admin-field-wide"><label for="field-details">Observações</label><textarea id="field-details" name="details"></textarea></div>`);
}

async function renderUsers() {
  const { data, error } = await adminClient.from('profiles').select('id, email, full_name, role, active, created_at').order('created_at');
  if (error) throw error;
  const rows = (data || []).map(user => `<tr data-row-search="${escapeHtml(`${user.full_name} ${user.email} ${user.role}`.toLowerCase())}">
    <td><strong>${escapeHtml(user.full_name || 'Sem nome')}</strong></td><td>${escapeHtml(user.email)}</td><td>${formatDate(user.created_at)}</td>
    <td><select class="admin-inline-select" id="role-${user.id}" aria-label="Permissão de ${escapeHtml(user.email)}" ${user.id === adminProfile.id ? 'disabled' : ''}>
      <option value="staff" ${user.role === 'staff' ? 'selected' : ''}>Equipe</option><option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Administrador</option></select>
    </td><td><select class="admin-inline-select" id="active-${user.id}" aria-label="Acesso de ${escapeHtml(user.email)}" ${user.id === adminProfile.id ? 'disabled' : ''}>
      <option value="true" ${user.active ? 'selected' : ''}>Ativo</option><option value="false" ${!user.active ? 'selected' : ''}>Suspenso</option></select></td>
    <td><button class="btn btn-pequeno btn-contorno" data-action="save-user" data-id="${user.id}" ${user.id === adminProfile.id ? 'disabled' : ''}>Salvar</button></td></tr>`).join('');
  adminView.innerHTML = `<div class="admin-section-head"><div><h2>Usuários e permissões</h2><p>Somente administradores podem alterar acessos e papéis.</p></div></div>
    <p class="admin-notice">Para adicionar uma pessoa, convide-a em Supabase → Authentication → Users. O perfil é criado automaticamente como Equipe; depois, ajuste a permissão nesta lista.</p>
    <div class="admin-toolbar"><input class="admin-search" type="search" placeholder="Pesquisar nome ou e-mail" aria-label="Pesquisar usuários"></div>
    ${tableMarkup(['Nome', 'E-mail', 'Criado em', 'Papel', 'Acesso', 'Ações'], rows, 'Nenhum usuário autorizado.')}`;
}

function renderReports() {
  adminView.innerHTML = `<div class="admin-section-head"><div><h2>Exportar relatórios</h2><p>Baixe os registros autorizados em CSV para análise administrativa.</p></div></div>
    <section class="admin-panel">
      <form class="admin-form" data-form="report">
        <div class="admin-form-grid">
          ${selectField('Conjunto de dados', 'dataset', 'animals', [['animals','Animais'],['adoption_requests','Solicitações de adoção'],['donations','Doações'],['veterinarians','Veterinários']])}
          <div class="admin-field"><label for="report-from">A partir de (opcional)</label><input id="report-from" name="from" type="date"></div>
          <div class="admin-field"><label for="report-to">Até (opcional)</label><input id="report-to" name="to" type="date"></div>
        </div>
        <div class="admin-form-actions"><button class="btn" type="submit">Gerar e baixar CSV</button></div>
      </form>
    </section>
    <p class="texto-suave">Os arquivos são gerados no navegador; dados de interessados não são compartilhados com terceiros.</p>`;
}

async function renderSettings() {
  const { data, error } = await adminClient.from('site_settings').select('key, value, updated_at').order('key');
  if (error) throw error;
  const settings = new Map((data || []).map(item => [item.key, item.value]));
  const settingField = (key, label) => `<div class="admin-field admin-field-wide"><label for="setting-${key}">${label}</label><input id="setting-${key}" name="${key}" value="${escapeHtml(settings.get(key) || '')}"></div>`;
  adminView.innerHTML = `<div class="admin-section-head"><div><h2>Configurações públicas</h2><p>Contato e aviso exibidos no site público.</p></div></div>
    <section class="admin-panel"><form class="admin-form" data-form="settings"><div class="admin-form-grid">
      ${settingField('public_phone', 'Telefone público')}
      ${settingField('public_email', 'E-mail público')}
      ${settingField('public_announcement', 'Aviso no site')}
    </div><div class="admin-form-actions"><button class="btn" type="submit">Salvar configurações</button></div></form></section>`;
}

async function renderCurrentView() {
  hideNotice();
  const view = location.hash.slice(1) || 'dashboard';
  const name = Object.prototype.hasOwnProperty.call(adminTitles, view) ? view : 'dashboard';
  document.getElementById('admin-page-title').textContent = adminTitles[name];
  document.querySelectorAll('.admin-nav [data-view]').forEach(link => {
    if (link.dataset.view === name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (['users', 'settings'].includes(name) && adminProfile.role !== 'admin') {
    adminView.innerHTML = '<div class="admin-error"><strong>Acesso restrito.</strong><br>Somente administradores podem gerenciar usuários e configurações.</div>';
    return;
  }
  try {
    if (name === 'dashboard') await renderDashboard();
    else if (name === 'animals') await renderAnimals();
    else if (name === 'adoptions') await renderAdoptions();
    else if (name === 'donations') await renderDonations();
    else if (name === 'veterinarians') await renderVeterinarians();
    else if (name === 'users') await renderUsers();
    else if (name === 'reports') renderReports();
    else await renderSettings();
  } catch (error) {
    adminView.innerHTML = `<div class="admin-error"><strong>Não foi possível carregar esta área.</strong><br>${escapeHtml(error.message || 'Verifique sua conexão e tente novamente.')}</div>`;
  }
}

function formDataObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function submitAnimal(form) {
  const values = formDataObject(form);
  const file = form.elements.photo.files[0];
  const id = values.id || crypto.randomUUID();
  const row = {
    name: values.name.trim(),
    species: values.species,
    age: values.age.trim(),
    sex: values.sex,
    size: values.size.trim(),
    status: values.status,
    vaccinated: values.vaccinated === 'true',
    description: values.description.trim(),
    photo_url: values.photo_url || ''
  };
  if (!row.name) throw new Error('Informe o nome do animal.');
  if (file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      throw new Error('A foto deve ser JPG, PNG ou WebP e ter no máximo 8 MB.');
    }
    const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${id}/${Date.now()}.${extension}`;
    const { error: uploadError } = await adminClient.storage.from('animal-photos').upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) throw uploadError;
    row.photo_url = adminClient.storage.from('animal-photos').getPublicUrl(path).data.publicUrl;
  }
  const result = values.id
    ? await adminClient.from('animals').update(row).eq('id', id)
    : await adminClient.from('animals').insert({ id, ...row });
  if (result.error) throw result.error;
}

async function exportReport(form) {
  const values = formDataObject(form);
  const allowed = {
    animals: 'id,name,species,age,sex,size,status,vaccinated,created_at',
    adoption_requests: 'id,applicant_name,phone,email,status,created_at',
    donations: 'id,donation_type,donor_name,amount,item_description,received_at',
    veterinarians: 'id,name,specialty,category,phone,email,active,created_at'
  };
  let query = adminClient.from(values.dataset).select(allowed[values.dataset]).order('created_at', { ascending: false });
  if (values.from && ['animals', 'adoption_requests', 'donations', 'veterinarians'].includes(values.dataset)) {
    query = query.gte(values.dataset === 'donations' ? 'received_at' : 'created_at', values.from);
  }
  if (values.to && values.dataset !== 'donations') query = query.lte('created_at', `${values.to}T23:59:59`);
  else if (values.to) query = query.lte('received_at', values.to);
  const { data, error } = await query.limit(5000);
  if (error) throw error;
  if (!data || !data.length) throw new Error('Não há registros nesse período para exportar.');
  const headers = Object.keys(data[0]);
  const csv = [headers.join(';'), ...data.map(row => headers.map(key => `"${String(row[key] == null ? '' : row[key]).replace(/"/g, '""')}"`).join(';'))].join('\r\n');
  const link = document.createElement('a');
  const fileUrl = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  link.href = fileUrl;
  link.download = `cempra-${values.dataset}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
}

async function handleSubmit(event) {
  const form = event.target.closest('.admin-form');
  if (!form) return;
  event.preventDefault();
  hideNotice();
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const values = formDataObject(form);
    if (form.dataset.form === 'animal') {
      await submitAnimal(form);
      form.closest('dialog').close();
      await renderAnimals();
      showNotice('Ficha do animal salva. A página pública será atualizada automaticamente.', 'success');
    } else if (form.dataset.form === 'donation') {
      const donation = {
        donation_type: values.donation_type,
        donor_name: values.donor_name.trim(),
        amount: values.donation_type === 'financial' ? Number(values.amount) : null,
        item_description: values.donation_type === 'material' ? values.item_description.trim() : '',
        received_at: values.received_at,
        notes: values.notes.trim(),
        created_by: adminProfile.id
      };
      if (donation.donation_type === 'financial' && (!values.amount || !Number.isFinite(donation.amount) || donation.amount <= 0)) throw new Error('Informe um valor maior que zero para a doação financeira.');
      if (donation.donation_type === 'material' && !donation.item_description) throw new Error('Descreva os itens recebidos.');
      const { error } = await adminClient.from('donations').insert(donation);
      if (error) throw error;
      form.closest('dialog').close();
      await renderDonations();
      showNotice('Doação registrada.', 'success');
    } else if (form.dataset.form === 'veterinarian') {
      const photoUrl = values.photo_url.trim();
      if (photoUrl && new URL(photoUrl).protocol !== 'https:') throw new Error('A foto deve usar um endereço HTTPS.');
      const record = { name: values.name.trim(), specialty: values.specialty.trim(), category: values.category.trim(), photo_url: photoUrl, phone: values.phone.trim(), email: values.email.trim(), active: values.active === 'true' };
      const result = values.id ? await adminClient.from('veterinarians').update(record).eq('id', values.id) : await adminClient.from('veterinarians').insert(record);
      if (result.error) throw result.error;
      form.closest('dialog').close();
      await renderVeterinarians();
      showNotice('Cadastro veterinário salvo.', 'success');
    } else if (form.dataset.form === 'appointment') {
      const record = { title: values.title.trim(), details: values.details.trim(), veterinarian_id: values.veterinarian_id, animal_id: values.animal_id || null, scheduled_at: new Date(values.scheduled_at).toISOString() };
      const { error } = await adminClient.from('appointments').insert(record);
      if (error) throw error;
      form.closest('dialog').close();
      await renderVeterinarians();
      showNotice('Atendimento agendado.', 'success');
    } else if (form.dataset.form === 'report') {
      await exportReport(form);
      showNotice('Relatório exportado em CSV.', 'success');
    } else if (form.dataset.form === 'settings') {
      const entries = ['public_phone', 'public_email', 'public_announcement'].map(key => ({ key, value: values[key] || '' }));
      const { error } = await adminClient.from('site_settings').upsert(entries, { onConflict: 'key' });
      if (error) throw error;
      showNotice('Configurações salvas.', 'success');
    }
  } catch (error) {
    showNotice(error.message || 'Não foi possível salvar. Tente novamente.', 'error');
  } finally {
    submitButton.disabled = false;
  }
}

async function handleAction(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  try {
    if (action === 'close-dialog') button.closest('dialog').close();
    if (action === 'new-animal') openAnimalForm();
    if (action === 'edit-animal') openAnimalForm(cachedAnimals.find(item => item.id === id));
    if (action === 'delete-animal' && window.confirm('Excluir esta ficha permanentemente? Esta ação não pode ser desfeita.')) {
      const { error } = await adminClient.from('animals').delete().eq('id', id);
      if (error) throw error;
      await renderAnimals();
      showNotice('Ficha excluída.', 'success');
    }
    if (action === 'new-donation') {
      formDialog('Registrar doação', 'donation',
        `${selectField('Tipo', 'donation_type', 'financial', [['financial','Financeira'],['material','Material']])}
        ${field('Nome do doador (opcional)', 'donor_name')}
        <div class="admin-field"><label for="field-amount">Valor em reais</label><input id="field-amount" name="amount" type="number" step="0.01" min="0"></div>
        <div class="admin-field"><label for="field-received_at">Data de recebimento</label><input id="field-received_at" name="received_at" type="date" value="${new Date().toISOString().slice(0,10)}" required></div>
        <div class="admin-field admin-field-wide"><label for="field-item_description">Descrição do material</label><input id="field-item_description" name="item_description"></div>
        <div class="admin-field admin-field-wide"><label for="field-notes">Observações</label><textarea id="field-notes" name="notes"></textarea></div>`);
    }
    if (action === 'delete-donation' && window.confirm('Excluir este registro de doação?')) {
      const { error } = await adminClient.from('donations').delete().eq('id', id);
      if (error) throw error;
      await renderDonations();
      showNotice('Registro de doação excluído.', 'success');
    }
    if (action === 'new-veterinarian') openVetForm();
    if (action === 'edit-veterinarian') openVetForm(cachedVeterinarians.find(item => item.id === id));
    if (action === 'delete-veterinarian' && window.confirm('Excluir este profissional? Os atendimentos relacionados serão mantidos sem vínculo.')) {
      const { error } = await adminClient.from('veterinarians').delete().eq('id', id);
      if (error) throw error;
      await renderVeterinarians();
      showNotice('Profissional excluído.', 'success');
    }
    if (action === 'new-appointment') await openAppointmentForm();
    if (action === 'cycle-appointment') {
      const next = { scheduled: 'completed', completed: 'cancelled', cancelled: 'scheduled' }[button.dataset.status] || 'scheduled';
      const { error } = await adminClient.from('appointments').update({ status: next }).eq('id', id);
      if (error) throw error;
      await renderVeterinarians();
      showNotice(`Atendimento atualizado: ${statusLabel(next)}.`, 'success');
    }
    if (action === 'save-adoption-status') {
      const select = adminView.querySelector(`[data-status-for="${CSS.escape(id)}"]`);
      const { error } = await adminClient.rpc('set_adoption_status', { p_request_id: id, p_status: select.value });
      if (error) throw error;
      await renderAdoptions();
      showNotice('Andamento da solicitação atualizado.', 'success');
    }
    if (action === 'view-adoption-message') {
      const request = JSON.parse(adminView.dataset.requests || '[]').find(item => item.id === id);
      if (request) showDialog(`<h2>Mensagem do interessado</h2><p>${escapeHtml(request.message)}</p><div class="admin-form-actions"><button class="btn btn-contorno" data-action="close-dialog" type="button">Fechar</button></div>`);
    }
    if (action === 'save-user') {
      const role = adminView.querySelector(`#role-${CSS.escape(id)}`).value;
      const active = adminView.querySelector(`#active-${CSS.escape(id)}`).value === 'true';
      const { error } = await adminClient.from('profiles').update({ role, active }).eq('id', id);
      if (error) throw error;
      showNotice('Permissões atualizadas.', 'success');
    }
  } catch (error) {
    showNotice(error.message || 'Não foi possível concluir a ação.', 'error');
  }
}

async function startAdmin() {
  if (!adminClient) {
    adminLoading.textContent = 'O painel precisa ser configurado com um projeto Supabase antes do primeiro acesso.';
    return;
  }
  const { data: sessionData, error: sessionError } = await adminClient.auth.getSession();
  if (sessionError) {
    adminLoading.textContent = 'Não foi possível validar a sessão. Atualize a página ou tente novamente.';
    return;
  }
  if (!sessionData.session) {
    window.location.replace('login.html');
    return;
  }
  const { data: profile, error: profileError } = await adminClient.from('profiles').select('id, email, full_name, role, active').eq('id', sessionData.session.user.id).maybeSingle();
  if (profileError) {
    adminLoading.textContent = 'Não foi possível confirmar suas permissões. Verifique a conexão e tente novamente.';
    console.error('Falha ao validar perfil administrativo:', profileError.message);
    return;
  }
  if (!profile || !profile.active) {
    await adminClient.auth.signOut();
    window.location.replace('login.html');
    return;
  }
  adminProfile = profile;
  document.getElementById('admin-user-name').textContent = profile.full_name || profile.email;
  document.getElementById('admin-user-role').textContent = profile.role === 'admin' ? 'Administrador' : 'Equipe CEMPRA';
  if (profile.role !== 'admin') {
    document.querySelectorAll('.admin-nav [data-view="users"], .admin-nav [data-view="settings"]').forEach(link => { link.hidden = true; });
  }
  adminLoading.hidden = true;
  adminLayout.hidden = false;
  document.getElementById('admin-signout').addEventListener('click', async () => {
    const { error } = await adminClient.auth.signOut();
    if (error) showNotice('Não foi possível encerrar a sessão. Tente novamente.', 'error');
    else window.location.replace('login.html');
  });
  adminView.addEventListener('click', handleAction);
  adminView.addEventListener('submit', handleSubmit);
  adminView.addEventListener('input', (event) => {
    if (!event.target.matches('.admin-search')) return;
    const term = event.target.value.trim().toLowerCase();
    adminView.querySelectorAll('[data-row-search]').forEach(row => {
      row.hidden = !row.dataset.rowSearch.includes(term);
    });
  });
  window.addEventListener('hashchange', renderCurrentView);
  await renderCurrentView();
  document.addEventListener('visibilitychange', revalidateAdminAccess);
}

async function revalidateAdminAccess() {
  if (document.hidden || checkingAdminAccess || !adminProfile) return;
  checkingAdminAccess = true;
  adminLayout.hidden = true;
  adminLoading.hidden = false;
  adminLoading.textContent = 'Verificando novamente as permissões…';
  try {
    const { data: sessionData, error: sessionError } = await adminClient.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      window.location.replace('login.html');
      return;
    }
    const { data: profile, error: profileError } = await adminClient.from('profiles')
      .select('id, email, full_name, role, active')
      .eq('id', sessionData.session.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || !profile.active) {
      await adminClient.auth.signOut();
      window.location.replace('login.html');
      return;
    }
    adminProfile = profile;
    document.getElementById('admin-user-name').textContent = profile.full_name || profile.email;
    document.getElementById('admin-user-role').textContent = profile.role === 'admin' ? 'Administrador' : 'Equipe CEMPRA';
    document.querySelectorAll('.admin-nav [data-view="users"], .admin-nav [data-view="settings"]').forEach(link => { link.hidden = profile.role !== 'admin'; });
    if (profile.role !== 'admin' && ['users', 'settings'].includes(location.hash.slice(1))) location.hash = 'dashboard';
    adminLoading.hidden = true;
    adminLayout.hidden = false;
  } catch (error) {
    adminLoading.textContent = 'Não foi possível confirmar as permissões. Recarregue a página para tentar novamente.';
    console.error('Falha ao revalidar acesso ao painel:', error.message);
  } finally {
    checkingAdminAccess = false;
  }
}

startAdmin().catch((error) => {
  adminLoading.textContent = 'Não foi possível iniciar o painel. Atualize a página ou tente novamente.';
  console.error('Falha ao iniciar o painel administrativo:', error.message);
});
