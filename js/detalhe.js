/* Página de detalhes: consulta os dados públicos do Supabase e recebe solicitações sem exigir conta. */
const animalId = new URLSearchParams(location.search).get('id');
const area = document.getElementById('detalhe-animal');
const avisoAdocao = document.getElementById('aviso-adocao');

function mapearAnimal(animal) {
  const status = { available: 'disponivel', in_process: 'em_processo', adopted: 'adotado' }[animal.status] || animal.status;
  return {
    id: animal.id,
    nome: animal.name,
    especie: animal.species,
    idade: animal.age,
    sexo: animal.sex,
    vacinado: animal.vaccinated,
    porte: animal.size,
    status,
    descricao: animal.description,
    foto: animal.photo_url
  };
}

function escapar(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

async function obterAnimal() {
  if (!window.cempraSupabase) {
    return ANIMAIS_EXEMPLO.find(item => String(item.id) === animalId);
  }
  const { data, error } = await window.cempraSupabase.from('animals')
    .select('id, name, species, age, sex, size, vaccinated, status, description, photo_url')
    .eq('id', animalId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapearAnimal(data) : null;
}

function mostrarAnimal(animal) {
  if (!animal) {
    area.innerHTML = '<div class="estado-vazio"><div class="emoji">🐾</div><p>Animal não encontrado ou não está mais disponível para adoção.</p><a class="btn" href="animais.html">Ver animais disponíveis</a></div>';
    return;
  }
  document.title = `${animal.nome} | CEMPRA`;
  const [rotuloStatus, classeStatus] = ROTULOS_STATUS[animal.status] || ['Status atualizado', 'chip-cinza'];
  const especie = ROTULOS_ESPECIE[animal.especie] || 'Outro';
  const podeAdotar = animal.status === 'disponivel';
  const imagem = animal.foto ? `style="background-image:url(&quot;${escapar(animal.foto)}&quot;)"` : '';
  area.innerHTML = `
    <div class="galeria" data-reveal="zoom">
      <div class="foto-placeholder principal" role="img" aria-label="Foto principal de ${escapar(animal.nome)}" ${imagem}></div>
      <div class="foto-placeholder" role="img" aria-label="Foto de ${escapar(animal.nome)}" ${imagem}></div>
      <div class="foto-placeholder" role="img" aria-label="Foto de ${escapar(animal.nome)}" ${imagem}></div>
      <div class="foto-placeholder" role="img" aria-label="Foto de ${escapar(animal.nome)}" ${imagem}></div>
    </div>
    <div>
      <span class="chip ${escapar(classeStatus)}">${escapar(rotuloStatus)}</span>
      <h1>${escapar(animal.nome)}</h1>
      <p>${escapar(animal.descricao)}</p>
      <dl class="ficha">
        <div><dt>Espécie</dt><dd>${escapar(especie.replace(/s$/, ''))}</dd></div>
        <div><dt>Idade</dt><dd>${escapar(animal.idade)}</dd></div>
        <div><dt>Sexo</dt><dd>${escapar(animal.sexo)}</dd></div>
        <div><dt>Porte</dt><dd>${escapar(animal.porte)}</dd></div>
        <div><dt>Vacinação</dt><dd>${animal.vacinado ? 'Em dia' : 'Pendente'}</dd></div>
      </dl>
      <h3>Histórico</h3>
      <p class="texto-suave">O histórico de resgate e acolhimento será preenchido pela equipe do CEMPRA.</p>
      <button class="btn btn-bloco" id="abrir-adocao" ${podeAdotar ? '' : 'disabled'}>
        🐾 ${podeAdotar ? 'Quero adotar' : 'Indisponível para novas solicitações'}
      </button>
    </div>`;

  const dialogo = document.getElementById('dialogo-adocao');
  document.getElementById('nome-animal-form').textContent = animal.nome;
  document.getElementById('abrir-adocao').addEventListener('click', () => dialogo.showModal());
  document.getElementById('fechar-adocao').addEventListener('click', () => dialogo.close());
  document.getElementById('form-adocao').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    avisoAdocao.hidden = true;
    const request = {
      animal_id: animal.id,
      applicant_name: document.getElementById('f-nome').value.trim(),
      phone: document.getElementById('f-tel').value.trim(),
      email: document.getElementById('f-email').value.trim(),
      message: document.getElementById('f-msg').value.trim()
    };
    try {
      if (window.cempraSupabase) {
        const { error } = await window.cempraSupabase.from('adoption_requests').insert(request);
        if (error) throw error;
      }
      dialogo.close();
      avisoAdocao.hidden = false;
      avisoAdocao.textContent = window.cempraSupabase
        ? `Solicitação para ${animal.nome} enviada. A equipe do CEMPRA entrará em contato.`
        : `Solicitação para ${animal.nome} registrada em modo de demonstração.`;
      form.reset();
    } catch (error) {
      avisoAdocao.hidden = false;
      avisoAdocao.textContent = 'Não foi possível enviar a solicitação. Confira seus dados e tente novamente.';
      console.error('Falha ao registrar solicitação de adoção:', error.message);
    } finally {
      button.disabled = false;
    }
  });
}

obterAnimal()
  .then(mostrarAnimal)
  .catch((error) => {
    area.innerHTML = '<div class="estado-vazio"><p>Não foi possível carregar os dados deste animal. Tente novamente mais tarde.</p></div>';
    console.error('Falha ao carregar detalhes do animal:', error.message);
  });
