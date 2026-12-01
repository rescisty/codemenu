const selector      = document.querySelector('.selector');
const pill          = document.querySelector('.pill');
const options       = document.querySelectorAll('.option');
const courseName    = document.querySelector('.course-name');
const dish          = document.querySelector('.dish');
const dishTopic     = document.querySelector('.dish-topic');
const dishTitle     = document.querySelector('.dish-title');
const dishPrompt    = document.querySelector('.dish-prompt');
const dishCover     = document.querySelector('.dish-cover');
const dishContent   = document.querySelector('.dish-content');
const anotherBtn    = document.querySelector('.another');

let exercises = null;
let currentDifficulty = 'beginner';
let isSwapping = false;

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

    option.addEventListener('click', () => {
        getActiveButton().classList.remove('active');
        option.classList.add('active');
        movePill(option);
        currentDifficulty = option.dataset.difficulty;
        dish.classList.remove('revealed');   // new course → cover it again
        showRandomDish();
    });
});


function showRandomDish() {
    if (!exercises) return;
    const list = exercises[currentDifficulty];
    const exercise = list[Math.floor(Math.random() * list.length)]; 
    courseName.textContent  = currentDifficulty;
    dishTopic.textContent   = exercise.topic;
    dishTitle.textContent   = exercise.title;
    dishPrompt.textContent  = exercise.prompt;
}

function swapDish() {
    if (isSwapping) return;
    isSwapping = true;

    dishContent.classList.add('swipe-out');
    dishContent.addEventListener('animationend', () => {
        showRandomDish();
        dishContent.classList.remove('swipe-out');
        dishContent.classList.add('swipe-in');
        
        dishContent.addEventListener('animationend', () => { 
            dishContent.classList.remove('swipe-in');
            isSwapping = false;
        }, { once: true });
    }, { once: true });
}

dishCover.addEventListener('click', () => dish.classList.add('revealed'));
anotherBtn.addEventListener('click', swapDish);
movePill(getActiveButton());

fetch('data/exercises.json')
    .then((response) => response.json())
    .then((data) => {
        exercises = data;
        showRandomDish();
    });