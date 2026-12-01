

const elementos = document.querySelectorAll(
    '.nosotros, .objetivo, .tarjeta, .titulo-equipo'
);

const observador = new IntersectionObserver((entradas) => {

    entradas.forEach((entrada) => {

        if (entrada.isIntersecting) {

            entrada.target.classList.add('visible');

            observador.unobserve(entrada.target);
        }

    });

}, {
    threshold: 0.15
});


elementos.forEach((elemento) => {

    elemento.classList.add('animar');

    observador.observe(elemento);

});
