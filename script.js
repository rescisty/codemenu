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
const codeBox       = document.querySelector('.code');
const runBtn        = document.querySelector('.run');
const summary       = document.querySelector('.summary');
const results       = document.querySelector('.results');
const menuDate      =document.querySelector('.menu-date');

let exercises = null;
let currentDifficulty = 'beginner';
let isSwapping = false;
let currentExercise = null;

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
    let exercise = list[Math.floor(Math.random() * list.length)]; 
    while (exercise === currentExercise && list.length > 1) {
        exercise = list[Math.floor(Math.random() * list.length)];
    }

    currentExercise = exercise;

    courseName.textContent  = currentDifficulty;
    dishTopic.textContent   = exercise.topic;
    dishTitle.textContent   = exercise.title;
    dishPrompt.textContent  = exercise.prompt;

    codeBox.value = exercise.starter;
    summary.textContent = '';
    summary.className = 'summary';
    results.innerHTML = '';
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

function deepEqual(a, b) {
    if (a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' ||  a === null || b === null) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;

    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
        if (!keysB.includes(key) || !deepEqual(a[key], b[key])) return false;
    }
    return true;
}

function show(value) { 
    return value === undefined ? 'undefined' : JSON.stringify(value);
}

function addResult(passed, label, detail) {
    const li = document.createElement('li');
    li.className = passed ? 'pass' : 'fail';

    const mark = document.createElement('span');
    mark.className = 'mark';
    mark.textContent = passed ? '✓' : '✗';

    li.append(mark, label);
    if (detail) {
        const extra = document.createElement('span');
        extra.className = 'detail';
        extra.textContent = detail;
        li.append(extra);
    }

    results.append(li);
}

function runTests() { 
    if (!currentExercise) return;

    const code = codeBox.value;
    const name = currentExercise.functionName;
    const tests = currentExercise.tests;

    summary.className = 'summary';
    results.innerHTML = '';

    let userFn;
    try {
        userFn = new Function(code + '\nreturn ' + name + ';')();
    } catch (err) {
        summary.textContent = 'your code has an error';
        summary.classList. add ('has-fail');
        addResult(false, err.message);
        return;
    }

    if (typeof userFn !== 'function') {
        summary.textContent = `couldn't find a function called ${name}`;
        summary.classList.add('has-fail');
        return;
    }

    let passed = 0

    for (const test of tests) {
        const label = `${name}(${test.input.map(show).join(', ')})`;

        let actual;
        try {
            actual = userFn(...structuredClone(test.input));
        } catch  (err) {
            addResult(false, label, `crashed: ${err.message}`);
            continue;
        }

        if (deepEqual(actual, test.expected)) {
            passed++;
            addResult(true, `${label} → ${show(actual)}`);
        } else {
            addResult(false, label, `expected ${show(test.expected)} got ${show(actual)}`);
        }
    }

    summary.textContent = `${passed} / ${tests.length} passed`;
    summary.classList.add(passed === tests.length ? 'all-pass' : 'has-fail');
}

runBtn.addEventListener('click', runTests);
codeBox.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        runTests();
    }

    if (event.key === 'Tab') {
        event.preventDefault();
        const start = codeBox.selectionStart;
        const end = codeBox.selectionEnd;
        codeBox.value = codeBox.value.slice(0, start) + '  ' + codeBox.value.slice(end);
        codeBox.selectionStart = codeBox.selectionEnd = start + 2;
    }
});
movePill(getActiveButton());

menuDate.textContent = new Date()
.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
.toLowerCase();

fetch('data/exercises.json')
    .then((response) => response.json())
    .then((data) => {
        exercises = data;
        showRandomDish();
    });