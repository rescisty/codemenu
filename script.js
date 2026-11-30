const selector      = document.querySelector('.selector');
const pill          = document.querySelector('.pill');
const options       = document.querySelectorAll('.option');
const courseName    = document.querySelector('.course-name');
const dish          = document.querySelector('.dish');
const dishTopic     = document.querySelector('.dish-topic');
const dishTitle     = document.querySelector('.dish-title');
const dishPrompt    = document.querySelector('.dish-prompt');
const dishCover     = document.querySelector('.dish-cover');
const anotherBtn    = document.querySelector('.another');

let exercises = null;
let currentDifficulty = 'beginner';

function movePill(button) {
    pill.style.width = button.offsetWidth + 'px';
pill.style.transform = `translateX(${button.offsetLeft}px)`; 

    options.forEach((option) => {
        option.classList.toggle('lit', option === button);
    });
}

function getActiveButton() {
    return document.querySelector('.option.active');
}

options.forEach((option) => {
    option.addEventListener('mouseenter', () => movePill(option));

    option.addEventListener('click', () => {
        getActiveButton().classList.remove('active');
        option.classList.add('active');
        currentDifficulty = option.dataset.difficulty;
        showRandomDish();
    });
});

selector.addEventListener('mouseleave', () => movePill(getActiveButton()));

function showRandomDish() {
    if (!exercises) return;
    const list = exercises[currentDifficulty];
    const exercise = list[Math.floor(Math.random() * list.length)]; 
    courseName.textContent  = currentDifficulty;
    dishTopic.textContent   = exercise.topic;
    dishTitle.textContent   = exercise.title;
    dishPrompt.textContent  = exercise.prompt;

    dish.classList.remove('revealed');
}

dishCover.addEventListener('click', () => dish.classList.add('revealed'));
anotherBtn.addEventListener('click', showRandomDish);
movePill(getActiveButton());

fetch('data/exercises.json')
    .then((response) => response.json())
    .then((data) => {
        exercises = data;
        showRandomDish();
    });