const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const config = {
    width: canvas.width,
    height: canvas.height,
    maxTime: 180000,
    oxygenDecay: 0.35,
    energyDecay: 0.24,
    reactorDecay: 0.22,
    taskReward: 120,
    hazardInterval: 8000,
    dangerVolume: 0.35
};

const state = {
    running: true,
    timeLeft: config.maxTime,
    oxygen: 100,
    energy: 100,
    reactorHealth: 100,
    score: 0,
    tasks: [],
    activePuzzle: null,
    lastHazardTime: 0,
    alertActive: false,
    stars: []
};

const puzzleTypes = [
    {
        id: 'tapFast',
        title: 'הזרמת כוח',
        description: 'שמר את הזרימה! הקש על הכפתור עד שמתח יתייצב.',
        goal: 16,
        success() {
            state.oxygen = Math.min(100, state.oxygen + 18);
            state.energy = Math.min(100, state.energy + 24);
            state.score += 180;
            addTaskMessage('הזרמה יציבה. המשך כך.');
        },
        fail() {
            state.oxygen -= 22;
            state.energy -= 16;
            addTaskMessage('חוסר יציבות! תחנת הכוח נפגעה.');
        }
    },
    {
        id: 'alignGrid',
        title: 'חיבור לוחית',
        description: 'לחץ על הלוחיות לפי הסדר המדויק כדי לאפס את הרשת.',
        sequence: [1, 3, 0, 2],
        success() {
            state.energy = Math.min(100, state.energy + 28);
            state.reactorHealth = Math.min(100, state.reactorHealth + 20);
            state.score += 220;
            addTaskMessage('הרשת יושבה על ידי. נכנס חזרה לפעולה.');
        },
        fail() {
            state.energy -= 24;
            state.reactorHealth -= 18;
            addTaskMessage('חיבור שגוי! נזק לריאקטור.');
        }
    },
    {
        id: 'memoryPulse',
        title: 'סריקת מגן',
        description: 'אפס את רצף האורות כדי לטעון את המגן.',
        sequence: [0, 2, 1, 2, 0],
        success() {
            state.oxygen = Math.min(100, state.oxygen + 16);
            state.reactorHealth = Math.min(100, state.reactorHealth + 24);
            state.score += 240;
            addTaskMessage('המגן חזר לפעולה מלאה.');
        },
        fail() {
            state.reactorHealth -= 24;
            state.oxygen -= 14;
            addTaskMessage('המגן קרס! יש לחזור למערכת.');
        }
    }
];

function addTaskMessage(text) {
    showAlert(text);
}

function createTasks() {
    state.tasks = [
        { id: 0, title: 'אתחול ליבת כוח', desc: 'הפעל את הליבה מחדש לפני שתחנת הכוח תקרוס.', completed: false, urgent: true },
        { id: 1, title: 'מערכת קירור', desc: 'תקן את קירור הליבה לפני שהטמפרטורה תעבור גבול.', completed: false, urgent: false },
        { id: 2, title: 'קונסולת ניווט', desc: 'שחזר את מערך הנווטים כדי לשפר יציבות מערכת.', completed: false, urgent: false }
    ];
    redrawTaskList();
}

function redrawTaskList() {
    const list = document.getElementById('tasksList');
    list.innerHTML = '';
    state.tasks.forEach(task => {
        const div = document.createElement('div');
        div.className = 'task-item' + (task.completed ? ' done' : '') + (task.urgent ? ' urgent' : '');
        div.innerHTML = `
            <strong>${task.title}</strong><br>
            <span>${task.desc}</span><br>
            <span>${task.completed ? '💠 הושלם' : task.urgent ? '⚠️ דחוף' : '⏳ ממתין'}</span>
        `;
        list.appendChild(div);
    });
}

function showAlert(text) {
    const box = document.getElementById('alertBox');
    box.innerText = text;
    box.classList.add('show');
    playScream();
    clearTimeout(box._timeout);
    box._timeout = setTimeout(() => box.classList.remove('show'), 2200);
}

function playTone(frequency, duration, volume = 0.2, type = 'sine') {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.value = volume;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
}

function playScream() {
    if (!state.alertActive && state.oxygen > 28 && state.energy > 30 && state.reactorHealth > 32) return;
    playTone(240, 0.08, config.dangerVolume, 'sawtooth');
    setTimeout(() => playTone(180, 0.08, config.dangerVolume, 'sawtooth'), 90);
}

function playAmbient() {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const gain = audioCtx.createGain();
    gain.gain.value = 0.06;
    gain.connect(audioCtx.destination);

    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 80;
    osc.connect(gain);
    osc.start();

    const lfo = audioCtx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = audioCtx.createGain();
    lfoGain.gain.value = 5;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start();
}

function playHeartbeat() {
    if (state.oxygen > 40 && state.energy > 45 && state.reactorHealth > 40) return;
    playTone(120, 0.14, 0.08, 'sawtooth');
    setTimeout(() => playTone(100, 0.14, 0.07, 'sawtooth'), 190);
}

function createStars() {
    state.stars = [];
    for (let i = 0; i < 140; i++) {
        state.stars.push({
            x: Math.random() * config.width,
            y: Math.random() * config.height,
            z: Math.random() * 1.4 + 0.4,
            size: Math.random() * 2 + 0.4
        });
    }
}

function init() {
    createTasks();
    createStars();
    updateHud();
    document.addEventListener('keydown', e => {
        if (e.key.toLowerCase() === 'e') {
            interact();
        }
    });
    playAmbient();
    state.lastHazardTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function interact() {
    if (state.activePuzzle) return;
    const nextTask = state.tasks.find(task => task.urgent && !task.completed) || state.tasks.find(task => !task.completed);
    if (!nextTask) {
        showAlert('כל המשימות הושלמו!');
        return;
    }
    openPuzzle(nextTask);
}

function openPuzzle(task) {
    state.activePuzzle = {
        taskId: task.id,
        progress: 0,
        goal: 12 + Math.floor(Math.random() * 8),
        timer: 11000,
        mode: puzzleTypes[Math.floor(Math.random() * puzzleTypes.length)]
    };
    state.alertActive = true;
    document.getElementById('puzzlePanel').classList.add('show');
    renderPuzzle();
    showAlert('חירום נפתח: ' + state.activePuzzle.mode.title);
}

function renderPuzzle() {
    const title = document.getElementById('puzzleTitle');
    const desc = document.getElementById('puzzleDescription');
    const area = document.getElementById('puzzleArea');
    const timer = document.getElementById('puzzleTimer');
    title.textContent = state.activePuzzle.mode.title;
    desc.textContent = state.activePuzzle.mode.description;
    area.innerHTML = '';

    const btn = document.createElement('button');
    btn.className = 'btn-primary';
    btn.style.width = '100%';
    btn.style.fontSize = '16px';
    btn.style.padding = '18px';
    btn.textContent = 'לחץ לתיקון: ' + state.activePuzzle.progress + '/' + state.activePuzzle.goal;
    btn.onclick = () => {
        state.activePuzzle.progress += 1;
        btn.textContent = 'לחץ לתיקון: ' + state.activePuzzle.progress + '/' + state.activePuzzle.goal;
        playTone(520 + state.activePuzzle.progress * 5, 0.04, 0.16, 'square');
        if (state.activePuzzle.progress >= state.activePuzzle.goal) {
            finishPuzzle(true);
        }
    };
    area.appendChild(btn);
    timer.textContent = 'זמן נותר: ' + Math.max(0, Math.ceil(state.activePuzzle.timer / 1000)) + ' שניות';
}

function finishPuzzle(success) {
    const task = state.tasks.find(t => t.id === state.activePuzzle.taskId);
    const mode = state.activePuzzle.mode;
    document.getElementById('puzzlePanel').classList.remove('show');
    state.activePuzzle = null;
    state.alertActive = false;

    if (!task) return;
    if (success) {
        task.completed = true;
        mode.success();
        state.score += config.taskReward;
    } else {
        mode.fail();
    }
    state.tasks.forEach(t => {
        if (!t.completed && Math.random() < 0.3) t.urgent = true;
    });
    redrawTaskList();
    updateHud();
}

function updateHud() {
    document.getElementById('oxygenBar').style.width = state.oxygen + '%';
    document.getElementById('oxygenBar').textContent = Math.ceil(state.oxygen) + '%';
    document.getElementById('energyBar').style.width = state.energy + '%';
    document.getElementById('energyBar').textContent = Math.ceil(state.energy) + '%';
    document.getElementById('reactorBar').style.width = state.reactorHealth + '%';
    document.getElementById('reactorBar').textContent = Math.ceil(state.reactorHealth) + '%';
    document.getElementById('scoreText').textContent = state.score;
    const seconds = Math.max(0, Math.ceil(state.timeLeft / 1000));
    const minutes = Math.floor(seconds / 60);
    const sec = seconds % 60;
    document.getElementById('timeText').textContent = `${minutes}:${sec.toString().padStart(2, '0')}`;
}

function updateStars(dt) {
    state.stars.forEach(star => {
        star.y += star.z * 120 * dt;
        star.x += (star.z - 1) * 20 * dt;
        if (star.y > config.height) {
            star.y = 0;
            star.x = Math.random() * config.width;
            star.z = Math.random() * 1.4 + 0.4;
            star.size = Math.random() * 2 + 0.4;
        }
    });
}

function spawnHazard(timestamp) {
    if (timestamp - state.lastHazardTime > config.hazardInterval && !state.activePuzzle) {
        const pending = state.tasks.filter(task => !task.completed);
        if (pending.length > 0) {
            const next = pending[Math.floor(Math.random() * pending.length)];
            next.urgent = true;
            showAlert('חרום בתחנה: ' + next.title + ' - לחץ E לתיקון');
            playTone(340, 0.08, 0.22, 'sawtooth');
            state.lastHazardTime = timestamp;
        }
    }
}

function updateGame(dt, timestamp) {
    if (!state.running) return;
    state.timeLeft -= dt * 1000;
    state.oxygen -= config.oxygenDecay * dt * 60;
    state.energy -= config.energyDecay * dt * 60;
    state.reactorHealth -= config.reactorDecay * dt * 60;
    state.oxygen = Math.max(0, state.oxygen);
    state.energy = Math.max(0, state.energy);
    state.reactorHealth = Math.max(0, state.reactorHealth);

    if (state.activePuzzle) {
        state.activePuzzle.timer -= dt * 1000;
        if (state.activePuzzle.timer <= 0) {
            finishPuzzle(false);
        } else {
            renderPuzzle();
        }
    }

    if (state.timeLeft <= 0 || state.oxygen <= 0 || state.energy <= 0 || state.reactorHealth <= 0) {
        endGame();
        return;
    }

    spawnHazard(timestamp);
    updateStars(dt);
    playHeartbeat();
    updateHud();
}

function endGame() {
    state.running = false;
    const over = document.getElementById('gameOverScreen');
    const reason = state.oxygen <= 0 ? 'חמצן אזל' : state.energy <= 0 ? 'חשמל אזל' : state.reactorHealth <= 0 ? 'ריאקטור קרס' : 'גמר הזמן';
    document.getElementById('gameOverText').textContent = 'סיבה: ' + reason;
    document.getElementById('finalScore').textContent = state.score;
    over.classList.add('show');
    playTone(110, 0.6, 0.28, 'sawtooth');
    setTimeout(() => playTone(90, 0.6, 0.28, 'sawtooth'), 250);
}

function renderGame() {
    ctx.clearRect(0, 0, config.width, config.height);
    ctx.fillStyle = '#020814';
    ctx.fillRect(0, 0, config.width, config.height);

    state.stars.forEach(star => {
        ctx.fillStyle = `rgba(255,255,255,${0.2 + star.z * 0.4})`;
        ctx.fillRect(star.x, star.y, star.size, star.size);
    });

    const tunnel = ctx.createLinearGradient(0, 0, config.width, config.height);
    tunnel.addColorStop(0, 'rgba(0,255,136,0.08)');
    tunnel.addColorStop(0.5, 'rgba(0,255,136,0.02)');
    tunnel.addColorStop(1, 'rgba(0,255,136,0.08)');
    ctx.fillStyle = tunnel;
    ctx.fillRect(0, 0, config.width, config.height);

    ctx.fillStyle = 'rgba(10, 24, 44, 0.95)';
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 3;
    ctx.fillRect(180, 120, 640, 360);
    ctx.strokeRect(180, 120, 640, 360);

    ctx.fillStyle = '#00ff88';
    ctx.font = '28px Courier New';
    ctx.fillText('תחנת כוח מרכזית', 310, 165);

    ctx.fillStyle = '#00ff88';
    ctx.font = '16px Courier New';
    ctx.fillText('E - לפתיחת תיקון', 24, config.height - 24);
    ctx.fillText('אווירת חללית: מנוע רקע, נתונים וסכנה בהתהוות', 24, config.height - 48);

    if (state.oxygen < 30 || state.energy < 30 || state.reactorHealth < 30 || state.alertActive) {
        const pulse = 0.25 + 0.15 * Math.sin(performance.now() / 120);
        ctx.strokeStyle = `rgba(255,68,68,${pulse})`;
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, config.width - 20, config.height - 20);
    }
}

let lastTime = null;
function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    updateGame(dt, timestamp);
    renderGame();
    if (state.running) requestAnimationFrame(gameLoop);
}

window.addEventListener('load', init);

document.getElementById('restartBtn').addEventListener('click', () => location.reload());
document.getElementById('newGameBtn').addEventListener('click', () => location.reload());
