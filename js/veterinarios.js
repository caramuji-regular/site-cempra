const listaVeterinarios = document.getElementById('lista-veterinarios');

function escaparTexto(valor) {
  return String(valor == null ? '' : valor).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function desenharVeterinarios(veterinarios) {
  listaVeterinarios.innerHTML = veterinarios.length
    ? veterinarios.map(vet => `<article class="card vet-card">
        <div class="vet-foto">${vet.photo_url
          ? `<img src="${escaparTexto(vet.photo_url)}" alt="Foto de ${escaparTexto(vet.name)}" loading="lazy">`
          : '<span aria-hidden="true">🩺</span>'}</div>
        <div><h3>${escaparTexto(vet.name)}</h3><p class="especialidade">${escaparTexto(vet.specialty || 'Equipe veterinária')}</p>
        <p class="texto-suave">${escaparTexto(vet.category || 'Atendimento veterinário')}</p>
        <span class="chip">${escaparTexto(vet.category || 'CEMPRA')}</span></div>
      </article>`).join('')
    : '<p class="estado-vazio">Nenhum veterinário está listado no momento.</p>';
}

async function carregarVeterinarios() {
  if (!window.cempraSupabase) {
    desenharVeterinarios([
      { name: 'Dr. Augusto Ferraz', specialty: 'Medicina Equina e reprodução', category: 'Equinos', photo_url: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=400&q=85' },
      { name: 'Dr. Miguel Andrade', specialty: 'Medicina Equina e reprodução', category: 'Equinos', photo_url: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=85' },
      { name: 'Dra. Isadora Valente', specialty: 'Cirurgia de Pequenos e Felinos', category: 'Pequenos', photo_url: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=400&q=85' }
    ]);
    return;
  }
  const { data, error } = await window.cempraSupabase.from('veterinarians')
    .select('name, specialty, category, photo_url')
    .eq('active', true)
    .order('name');
  if (error) {
    listaVeterinarios.innerHTML = '<p class="estado-vazio">Não foi possível carregar os veterinários.</p>';
    console.error('Falha ao carregar veterinários públicos:', error.message);
    return;
  }
  desenharVeterinarios(data || []);
}

carregarVeterinarios();
