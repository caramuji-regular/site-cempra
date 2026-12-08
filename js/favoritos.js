/* Página "Favoritos": favoritos permanecem neste navegador; fichas vêm do Supabase quando configurado. */
const grade = document.getElementById('lista-favoritos');
function desenhar(favs) {
  grade.innerHTML = favs.length
    ? favs.map(cartaoAnimal).join('')
    : '<div class="estado-vazio" style="grid-column:1/-1"><div class="emoji">♡</div><p>Você ainda não favoritou nenhum animal.</p><a class="btn" href="animais.html">Conhecer os animais</a></div>';
}
async function carregarFavoritos() {
  const ids = Favoritos.listar();
  if (!window.cempraSupabase) {
    desenhar(ANIMAIS_EXEMPLO.filter(a => Favoritos.tem(a.id)));
    return;
  }
  if (!ids.length) {
    desenhar([]);
  } else {
    const { data, error } = await window.cempraSupabase.from('animals')
      .select('id, name, species, age, sex, size, vaccinated, status, description, photo_url')
      .in('id', ids)
      .in('status', ['available', 'in_process']);
    if (error) {
      grade.innerHTML = '<div class="estado-vazio" style="grid-column:1/-1"><p>Não foi possível carregar seus favoritos. Tente novamente.</p></div>';
      console.error('Falha ao carregar favoritos:', error.message);
      return;
    }
    const statusMap = { available: 'disponivel', in_process: 'em_processo' };
    desenhar((data || []).map(animal => ({
      id: animal.id,
      nome: animal.name,
      especie: animal.species,
      idade: animal.age,
      sexo: animal.sex,
      vacinado: animal.vaccinated,
      porte: animal.size,
      status: statusMap[animal.status] || animal.status,
      descricao: animal.description,
      foto: animal.photo_url
    })));
  }
}
ligarFavoritos(grade, carregarFavoritos);
carregarFavoritos();
