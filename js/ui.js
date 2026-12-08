/* Funções compartilhadas: favoritos (por enquanto no navegador) e cartão de animal. */
const Favoritos = {
  chave: 'cempra_favoritos',
  listar() {
    try { return (JSON.parse(localStorage.getItem(this.chave)) || []).map(String); } catch { return []; }
  },
  tem(id) { return this.listar().includes(String(id)); },
  alternar(id) {
    id = String(id);
    const lista = this.listar();
    const nova = lista.includes(id) ? lista.filter(i => i !== id) : [...lista, id];
    try { localStorage.setItem(this.chave, JSON.stringify(nova)); } catch {}
    return nova.includes(id);
  }
};

function cartaoAnimal(a) {
  const [rotuloStatus, classeStatus] = ROTULOS_STATUS[a.status] || ['Status atualizado', 'chip-cinza'];
  const fav = Favoritos.tem(a.id);
  const safe = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const imagem = a.foto ? `style="background-image:url(&quot;${safe(a.foto)}&quot;)"` : '';
  return `
    <article class="card animal-card">
      <a href="animal.html?id=${encodeURIComponent(a.id)}" aria-label="Ver detalhes de ${safe(a.nome)}">
        <div class="foto-placeholder" role="img" aria-label="Foto de ${safe(a.nome)}" ${imagem}></div>
      </a>
      <button class="btn-favorito" data-fav="${safe(a.id)}" aria-pressed="${fav}" aria-label="Favoritar ${safe(a.nome)}">${fav ? '♥' : '♡'}</button>
      <div class="card-corpo">
        <h3>${safe(a.nome)}</h3>
        <p class="animal-meta">${safe(a.idade)} · ${safe(a.sexo)} · Porte ${safe(a.porte)}</p>
        <p>
          ${a.vacinado ? '<span class="chip chip-verde">✔ Vacinado</span>' : '<span class="chip chip-cinza">Vacinação pendente</span>'}
          <span class="chip ${safe(classeStatus)}">${safe(rotuloStatus)}</span>
        </p>
        <a class="btn btn-pequeno btn-bloco" href="animal.html?id=${encodeURIComponent(a.id)}">Ver detalhes</a>
      </div>
    </article>`;
}

function ligarFavoritos(container, aoMudar) {
  container.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-fav]');
    if (!botao) return;
    const ativo = Favoritos.alternar(botao.dataset.fav);
    botao.setAttribute('aria-pressed', ativo);
    botao.textContent = ativo ? '♥' : '♡';
    if (aoMudar) aoMudar();
  });
}
