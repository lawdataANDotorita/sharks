document.addEventListener('DOMContentLoaded', () => {
    const gameArea = document.getElementById('gameArea');
    const levelDisplay = document.getElementById('level');
    const tileSize = 40;
    let level = 1;
    let strikes = 0;
    const SAFE_ROWS = 3; // rows closest to the bottom reserved for the player
    const START_ROW = 1; // player starts one row above the lowest row
    let player;
    let sharks = [];
    // Start the game with a single shark on screen
    const INITIAL_SHARKS = 1;
    const MAX_SHARKS_PER_ROW = 3;
    const MAX_TOTAL_SHARKS = 50;
    let sharksPerRow = {};
    let gameOver = false;
    let animationId;

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioContext();
    let backgroundInterval;

    const strikeDisplay = document.getElementById('strikes');
    const replayButton = document.getElementById('replay');
    const gameOverText = document.getElementById('gameOver');
    const muteButton = document.getElementById('mute');
    let muted = false;
    muteButton.textContent = '🔊';

    function playTone(freq, dur, type="sine", volume=0.5) {
        if (muted) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        gain.gain.setValueAtTime(volume, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + dur);
    }

    function stepSound() {
        playTone(440, 0.1, 'square', 0.2);
    }

    function successSound() {
        playTone(880, 0.3, 'triangle', 0.3);
    }

    function collisionSound() {
        playTone(60, 0.6, 'sawtooth', 0.4);
    }

    function startBackgroundMusic() {
        const pattern = [60, 65, 70, 75, 80, 85];
        let idx = 0;
        backgroundInterval = setInterval(() => {
            if (gameOver) {
                clearInterval(backgroundInterval);
                backgroundInterval = null;
                return;
            }
            playTone(pattern[idx], 0.4, 'sawtooth', 0.05);
            idx = (idx + 1) % pattern.length;
        }, 600);
    }

    function createPlayer(height, width) {
        player = document.createElement('div');
        player.classList.add('player');
        player.style.left = (width / 2 - 15) + 'px';
        player.style.top = (height - tileSize * (START_ROW + 1)) + 'px';
        gameArea.appendChild(player);
    }

    function createShark(row, top, speed) {
        const shark = document.createElement('div');
        shark.classList.add('shark');
        shark.style.top = top + 'px';
        shark.style.left = Math.random() * (gameArea.clientWidth - 50) + 'px';
        shark.dataset.speed = speed;
        shark.dataset.direction = Math.random() > 0.5 ? 1 : -1;
        // Flip the shark image when moving left to right
        if (parseFloat(shark.dataset.direction) > 0) {
            shark.style.transform = 'scaleX(-1)';
        } else {
            shark.style.transform = 'scaleX(1)';
        }
        shark.dataset.row = row;
        gameArea.appendChild(shark);
        sharks.push(shark);
        sharksPerRow[row] = (sharksPerRow[row] || 0) + 1;
    }

    function getAvailableRow(rows) {
        const available = [];
        for (let r = SAFE_ROWS; r < rows; r++) {
            if ((sharksPerRow[r] || 0) < MAX_SHARKS_PER_ROW) {
                available.push(r);
            }
        }
        if (available.length === 0) return null;
        return available[Math.floor(Math.random() * available.length)];
    }

    function startLevel() {
        gameArea.innerHTML = '';
        gameArea.appendChild(gameOverText);
        gameOverText.style.display = 'none';
        sharks = [];
        sharksPerRow = {};
        const width = 400;
        const height = 300 + level * 40;
        gameArea.style.width = width + 'px';
        gameArea.style.height = height + 'px';
        fitGameToScreen();
        levelDisplay.textContent = level;
        createPlayer(height, width);
        const rows = level + SAFE_ROWS + 1;
        for (let i = 0; i < INITIAL_SHARKS; i++) {
            const row = getAvailableRow(rows);
            if (row === null) break;
            const top = height - tileSize * (row + 1);
            createShark(row, top, 1 + level * 0.5);
        }
    }

    // Scale the board so it fits the screen (e.g. on phones).
    // The game logic keeps working in its own 400px-wide coordinates.
    const stage = document.getElementById('stage');
    const controls = document.getElementById('controls');
    function fitGameToScreen() {
        const width = parseFloat(gameArea.style.width) || 400;
        const height = parseFloat(gameArea.style.height) || 340;
        const border = 4;
        const availWidth = document.documentElement.clientWidth - 16;
        const controlsHeight = controls.offsetParent ? controls.offsetHeight + 28 : 16;
        const replayHeight = replayButton.style.display === 'block' ? replayButton.offsetHeight + 30 : 0;
        const availHeight = window.innerHeight - stage.getBoundingClientRect().top - window.scrollY
            - controlsHeight - replayHeight;
        let scale = Math.min(1, availWidth / (width + border), availHeight / (height + border));
        scale = Math.max(scale, 0.5);
        gameArea.style.transform = 'scale(' + scale + ')';
        stage.style.width = (width + border) * scale + 'px';
        stage.style.height = (height + border) * scale + 'px';
    }
    window.addEventListener('resize', fitGameToScreen);
    window.addEventListener('orientationchange', () => setTimeout(fitGameToScreen, 200));

    function updateStrikes() {
        strikeDisplay.textContent = strikes;
    }

    function handleStrike() {
        strikes++;
        updateStrikes();
        if (strikes >= 3) {
            gameOver = true;
            replayButton.style.display = 'block';
            gameOverText.style.display = 'block';
            fitGameToScreen();
        } else {
            player.style.left = (gameArea.clientWidth / 2 - 15) + 'px';
            player.style.top = (gameArea.clientHeight - tileSize * (START_ROW + 1)) + 'px';
        }
    }

    function movePlayer(dx, dy) {
        if (gameOver) return;
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (!backgroundInterval) startBackgroundMusic();
        const curLeft = player.offsetLeft;
        const curTop = player.offsetTop;
        const newLeft = Math.max(0, Math.min(gameArea.clientWidth - 30, player.offsetLeft + dx));
        const newTop = Math.max(0, Math.min(gameArea.clientHeight - 30, player.offsetTop + dy));
        const moved = newLeft !== curLeft || newTop !== curTop;
        player.style.left = newLeft + 'px';
        player.style.top = newTop + 'px';
        if (moved) stepSound();
        if (newTop <= 0) {
            successSound();
            level++;
            levelDisplay.textContent = level;
            if (sharks.length < MAX_TOTAL_SHARKS) {
                const rows = level + SAFE_ROWS + 1;
                const row = getAvailableRow(rows);
                if (row !== null) {
                    const top = gameArea.clientHeight - tileSize * (row + 1);
                    createShark(row, top, 1 + level * 0.5);
                }
            }
            player.style.left = (gameArea.clientWidth / 2 - 15) + 'px';
            player.style.top = (gameArea.clientHeight - tileSize * (START_ROW + 1)) + 'px';
        }
    }

    function isColliding(a, b) {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        return !(ar.right < br.left || ar.left > br.right || ar.bottom < br.top || ar.top > br.bottom);
    }

    function animate() {
        if (gameOver) return;
        sharks.forEach(shark => {
            const speed = parseFloat(shark.dataset.speed);
            let left = shark.offsetLeft + speed * parseFloat(shark.dataset.direction);
            if (left > gameArea.clientWidth) {
                left = -50;
            }
            if (left < -50) {
                left = gameArea.clientWidth;
            }
            shark.style.left = left + 'px';
            if (!gameOver && isColliding(player, shark)) {
                collisionSound();
                handleStrike();
            }
        });
        if (!gameOver) {
            animationId = requestAnimationFrame(animate);
        }
    }

    document.addEventListener('keydown', (e) => {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (!backgroundInterval) startBackgroundMusic();
        if (e.key === 'ArrowUp') movePlayer(0, -tileSize / 2);
        if (e.key === 'ArrowDown') movePlayer(0, tileSize / 2);
        if (e.key === 'ArrowLeft') movePlayer(-tileSize / 2, 0);
        if (e.key === 'ArrowRight') movePlayer(tileSize / 2, 0);
    });

    // --- Touch controls -------------------------------------------------
    const STEP = tileSize / 2;
    const DIRS = {
        up: [0, -STEP],
        down: [0, STEP],
        left: [-STEP, 0],
        right: [STEP, 0]
    };

    // On-screen arrow buttons: tap to move one step, hold to keep moving
    document.querySelectorAll('#controls .ctrl').forEach(btn => {
        let repeatTimer = null;
        let repeatDelay = null;
        const stop = () => {
            clearTimeout(repeatDelay);
            clearInterval(repeatTimer);
            repeatDelay = repeatTimer = null;
            btn.classList.remove('pressed');
        };
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            stop();
            btn.classList.add('pressed');
            const [dx, dy] = DIRS[btn.dataset.dir];
            movePlayer(dx, dy);
            repeatDelay = setTimeout(() => {
                repeatTimer = setInterval(() => movePlayer(dx, dy), 120);
            }, 300);
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => btn.addEventListener(ev, stop));
        btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    // Swipe on the board to move; a quick tap moves up
    let swipeStart = null;
    gameArea.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        swipeStart = { x: e.clientX, y: e.clientY };
    });
    gameArea.addEventListener('pointerup', (e) => {
        if (!swipeStart) return;
        const dx = e.clientX - swipeStart.x;
        const dy = e.clientY - swipeStart.y;
        swipeStart = null;
        const min = 20;
        if (Math.abs(dx) < min && Math.abs(dy) < min) {
            movePlayer(...DIRS.up);
        } else if (Math.abs(dx) > Math.abs(dy)) {
            movePlayer(...(dx > 0 ? DIRS.right : DIRS.left));
        } else {
            movePlayer(...(dy > 0 ? DIRS.down : DIRS.up));
        }
    });
    gameArea.addEventListener('pointercancel', () => { swipeStart = null; });

    // Stop the page from scrolling while playing with arrow keys
    window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    });

    replayButton.addEventListener('click', () => {
        strikes = 0;
        updateStrikes();
        level = 1;
        sharksPerRow = {};
        sharks = [];
        gameOver = false;
        gameOverText.style.display = 'none';
        replayButton.style.display = 'none';
        startLevel();
        if (!backgroundInterval) startBackgroundMusic();
        animationId = requestAnimationFrame(animate);
    });

    muteButton.addEventListener('click', () => {
        muted = !muted;
        muteButton.textContent = muted ? '🔇' : '🔊';
        if (!muted && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    });

    startLevel();
    updateStrikes();
    animationId = requestAnimationFrame(animate);
});
