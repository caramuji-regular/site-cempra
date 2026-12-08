/* Página "Animais disponíveis": abas por espécie + busca. */
const lista = document.getElementById('lista-animais');
const abas = document.getElementById('abas-especie');
const busca = document.getElementById('busca');
let especieAtual = 'todos';
let animaisAtuais = [];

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

function desenharAbas() {
  const contar = (e) => animaisAtuais.filter(a => e === 'todos' || a.especie === e).length;
  const itens = [['todos', 'Todos']].concat(Object.entries(ROTULOS_ESPECIE));
  abas.innerHTML = itens.map(([chave, rotulo]) =>
    `<button class="aba" role="tab" data-especie="${chave}" aria-selected="${chave === especieAtual}">${rotulo} (${contar(chave)})</button>`
  ).join('');
}

function desenharLista() {
  const termo = busca.value.trim().toLowerCase();
  const filtrados = animaisAtuais.filter(a =>
    (especieAtual === 'todos' || a.especie === especieAtual) &&
    (!termo || `${a.nome} ${a.descricao}`.toLowerCase().includes(termo))
  );
  lista.innerHTML = filtrados.length
    ? filtrados.map(cartaoAnimal).join('')
    : '<div class="estado-vazio" style="grid-column:1/-1"><div class="emoji">🔎</div><p>Nenhum animal encontrado com esses filtros.</p></div>';
}

abas.addEventListener('click', (e) => {
  const b = e.target.closest('[data-especie]');
  if (!b) return;
  especieAtual = b.dataset.especie;
  desenharAbas();
  desenharLista();
});
busca.addEventListener('input', desenharLista);
ligarFavoritos(lista);

async function carregarAnimais() {
  if (!window.cempraSupabase) {
    animaisAtuais = ANIMAIS_EXEMPLO;
  } else {
    const { data, error } = await window.cempraSupabase
      .from('animals')
      .select('id, name, species, age, sex, size, vaccinated, status, description, photo_url')
      .in('status', ['available', 'in_process'])
      .order('created_at', { ascending: false });
    if (error) {
      lista.innerHTML = '<div class="estado-vazio" style="grid-column:1/-1"><p>Não foi possível carregar os animais. Tente novamente mais tarde.</p></div>';
      console.error('Falha ao carregar animais públicos do Supabase:', error.message);
      abas.replaceChildren();
      return;
    }
    animaisAtuais = (data || []).map(mapearAnimal);
  }
  desenharAbas();
  desenharLista();
}

carregarAnimais();
