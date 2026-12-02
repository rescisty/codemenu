// ===== Grab elements once, reuse them =====
const difficultySelector = document.querySelector('.selector.difficulty');
const languageSelector   = document.querySelector('.selector.language');
const difficultyOptions  = difficultySelector.querySelectorAll('.option');
const languageOptions    = languageSelector.querySelectorAll('.option');
const menuDate      = document.querySelector('.menu-date');
const courseName    = document.querySelector('.course-name');
const dish          = document.querySelector('.dish');
const dishContent   = document.querySelector('.dish-content');
const dishTopic     = document.querySelector('.dish-topic');
const dishTitle     = document.querySelector('.dish-title');
const dishPrompt    = document.querySelector('.dish-prompt');
const dishCover     = document.querySelector('.dish-cover');
const anotherBtn    = document.querySelector('.another');
const codeBox       = document.querySelector('.code');
const runBtn        = document.querySelector('.run');
const summary       = document.querySelector('.summary');
const results       = document.querySelector('.results');
const solution      = document.querySelector('.solution');
const solutionText  = document.querySelector('.solution-explanation');
const solutionCode  = document.querySelector('.solution-code code');
const solutionCover = document.querySelector('.solution-cover');

// ===== State: what the app remembers =====
let exercises = null;           // filled in once the JSON loads
let currentDifficulty = 'beginner';
let currentLanguage = 'python';
let currentExercise = null;     // the dish on the table right now
let isSwapping = false;         // true while the swipe animation plays
let pyodideReady = null;        // the Python engine (loads once, on first use)


// ===== Bubble selectors =====
// Works for BOTH selectors: each button finds its own selector, pill and options.
function movePill(button) {
    const selector = button.closest('.selector');   // the nearest parent with class "selector"
    const pill = selector.querySelector('.pill');

    pill.style.width = button.offsetWidth + 'px';
    pill.style.transform = `translateX(${button.offsetLeft}px)`;

    selector.querySelectorAll('.option').forEach((option) => {
        option.classList.toggle('lit', option === button);
    });
}

// Marks one button as active inside its own selector
function setActive(button) {
    button.closest('.selector').querySelector('.option.active').classList.remove('active');
    button.classList.add('active');
    movePill(button);
}

difficultyOptions.forEach((option) => {
    option.addEventListener('click', () => {
        setActive(option);
        currentDifficulty = option.dataset.difficulty;
        dish.classList.remove('revealed');   // new course -> cover it again
        showRandomDish();
    });
});

languageOptions.forEach((option) => {
    option.addEventListener('click', () => {
        setActive(option);
        currentLanguage = option.dataset.language;
        if (currentLanguage === 'python') getPyodide();   // start downloading Python early
        renderDish();   // same dish, redrawn in the new language
    });
});


// ===== Dishes =====

// The JSON stores Python versions under exercise.python, using the SAME field
// names (prompt, starter, solution, explanation, functionName). So this one
// helper lets the rest of the code ignore which language is selected.
function currentVersion() {
    return currentLanguage === 'python' ? currentExercise.python : currentExercise;
}

function showRandomDish() {
    if (!exercises) return;
    const list = exercises[currentDifficulty];

    // NO REPEATS: keep re-picking while we got the dish that's already showing
    let exercise = list[Math.floor(Math.random() * list.length)];
    while (exercise === currentExercise && list.length > 1) {
        exercise = list[Math.floor(Math.random() * list.length)];
    }

    currentExercise = exercise;
    renderDish();
}

// Draws the current dish on the page, in the current language
function renderDish() {
    if (!currentExercise) return;
    const version = currentVersion();

    courseName.textContent = currentDifficulty;
    dishTopic.textContent  = currentExercise.topic;
    dishTitle.textContent  = currentExercise.title;
    dishPrompt.textContent = version.prompt;

    codeBox.value = version.starter;
    summary.textContent = '';
    summary.className = 'summary';
    results.innerHTML = '';

    solutionText.textContent = version.explanation;
    solutionCode.textContent = version.solution;
    solution.classList.remove('revealed');
}

// Three beats: swipe old dish out -> swap the text -> swipe new dish in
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
solutionCover.addEventListener('click', () => solution.classList.add('revealed'));


// ===== The grader =====

// [1,2] vs [1,2] -> true, even though [1,2] === [1,2] is false
function deepEqual(a, b) {
    if (a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;

    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
        if (!keysB.includes(key) || !deepEqual(a[key], b[key])) return false;
    }
    return true;
}

// Turns any value into readable text for the results list
function show(value) {
    return value === undefined ? 'undefined' : JSON.stringify(value);
}

// Builds one <li> in the results list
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

// --- JavaScript runner ---
// Returns one outcome per test: { value } if it returned, { error } if it crashed.
// Throws if the code itself is broken, so runTests can show the error.
function runJavaScript(code, name, tests) {
    const userFn = new Function(code + '\nreturn ' + name + ';')();
    if (typeof userFn !== 'function') throw new Error(`couldn't find a function called ${name}`);

    return tests.map((test) => {
        try {
            // structuredClone = a fresh copy, so their code can't change our test data
            return { value: userFn(...structuredClone(test.input)) };
        } catch (err) {
            return { error: err.message };
        }
    });
}

// --- Python runner ---

// Downloads Pyodide the first time it's needed, then reuses it.
// The Promise is stored, so calling this twice doesn't download twice.
function getPyodide() {
    if (!pyodideReady) {
        if (typeof loadPyodide === 'undefined') {
            return Promise.reject(new Error('the Python engine failed to load (check your internet)'));
        }
        pyodideReady = loadPyodide();
        pyodideReady.catch(() => { pyodideReady = null; });   // allow a retry if it failed
    }
    return pyodideReady;
}

// This Python code runs inside Pyodide. It runs the user's code, finds their
// function, calls it with every test's inputs, and hands back the results as JSON.
const PY_HARNESS = `
import json
namespace = {}
exec(user_code, namespace)
fn = namespace.get(fn_name)
if not callable(fn):
    raise NameError(f"couldn't find a function called {fn_name}")

outcomes = []
for args in json.loads(inputs_json):
    try:
        value = fn(*args)
        json.dumps(value)                      # make sure it can be sent back
        outcomes.append({"value": value})
    except Exception as e:
        outcomes.append({"error": f"{type(e).__name__}: {e}"})

json.dumps(outcomes)
`;

async function runPython(code, name, tests) {
    const py = await getPyodide();

    // Hand the data to Python as global variables
    py.globals.set('user_code', code);
    py.globals.set('fn_name', name);
    py.globals.set('inputs_json', JSON.stringify(tests.map((test) => test.input)));

    // The harness's last line is json.dumps(...), so runPython returns that text
    return JSON.parse(py.runPython(PY_HARNESS));
}

// Python errors come with a long traceback. The last line is the useful part.
function shortError(err) {
    return err.message.trim().split('\n').pop();
}

// --- The shared part: runs either language, then shows the results ---
async function runTests() {
    if (!currentExercise) return;

    const version = currentVersion();
    const name = version.functionName;
    const tests = currentExercise.tests;

    summary.className = 'summary';
    results.innerHTML = '';

    let outcomes;
    try {
        if (currentLanguage === 'python') {
            summary.textContent = pyodideReady ? 'cooking...' : 'warming up the python kitchen (first run only)...';
            outcomes = await runPython(codeBox.value, name, tests);
        } else {
            outcomes = runJavaScript(codeBox.value, name, tests);
        }
    } catch (err) {
        summary.textContent = 'your code has an error';
        summary.classList.add('has-fail');
        addResult(false, shortError(err));
        return;
    }

    let passed = 0;

    tests.forEach((test, i) => {
        const outcome = outcomes[i];
        const label = `${name}(${test.input.map(show).join(', ')})`;

        if ('error' in outcome) {
            addResult(false, label, `crashed: ${outcome.error}`);
        } else if (deepEqual(outcome.value, test.expected)) {
            passed++;
            addResult(true, `${label} → ${show(outcome.value)}`);
        } else {
            addResult(false, label, `expected ${show(test.expected)}, got ${show(outcome.value)}`);
        }
    });

    summary.textContent = `${passed} / ${tests.length} passed`;
    summary.classList.add(passed === tests.length ? 'all-pass' : 'has-fail');
}

runBtn.addEventListener('click', runTests);

// Keyboard niceties inside the code box
codeBox.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        runTests();
    }

    // tab inserts (4 spaces in Python) (2 for java)
    if (event.key === 'Tab') {
        event.preventDefault();
        const indent = currentLanguage === 'python' ? '    ' : '  ';
        const start = codeBox.selectionStart;
        const end = codeBox.selectionEnd;
        codeBox.value = codeBox.value.slice(0, start) + indent + codeBox.value.slice(end);
        codeBox.selectionStart = codeBox.selectionEnd = start + indent.length;
    }
});


// start-up

if (typeof Lenis !== 'undefined') {
    new Lenis({ autoRaf: true });
}

movePill(difficultySelector.querySelector('.option.active'));
movePill(languageSelector.querySelector('.option.active'));

// e.g. "tuesday, december 1", like a menu printed for today
menuDate.textContent = new Date()
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    .toLowerCase();

getPyodide().catch(() => {});

fetch('data/exercises.json')
    .then((response) => response.json())
    .then((data) => {
        exercises = data;
        showRandomDish();
    });
