const cards = document.querySelectorAll('.card');

// loop
cards.forEach((card) => {
    const cover = card.querySelector('.card-cover');

    cover.addEventListener('click', () => {
        card.classList.add('revealed');
    });
});