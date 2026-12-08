(() => {
  const elementos = document.querySelectorAll('[data-reveal]');
  const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (movimentoReduzido || !('IntersectionObserver' in window)) {
    elementos.forEach((elemento) => elemento.classList.add('is-visible'));
    return;
  }

  const observador = new IntersectionObserver((entradas, observer) => {
    entradas.forEach((entrada) => {
      if (!entrada.isIntersecting) return;
      entrada.target.classList.add('is-visible');
      observer.unobserve(entrada.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });

  elementos.forEach((elemento) => {
    elemento.classList.add('reveal');
    observador.observe(elemento);
  });
})();
