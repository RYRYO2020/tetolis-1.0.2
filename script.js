// --- ゲーム設定 ---
const CANVAS = document.getElementById('tetris-canvas');
const CTX = CANVAS.getContext('2d');

const SCORE_ELEMENT = document.getElementById('score');
const LEVEL_ELEMENT = document.getElementById('level');
const LINES_ELEMENT = document.getElementById('lines');
const COMBO_DISPLAY_ELEMENT = document.getElementById('combo-display');
const SCORE_POPUP_CONTAINER = document.getElementById('score-popup-container'); // 追加
const LEVEL_UP_FLASH = document.getElementById('level-up-flash'); // 追加

const NEXT_SLOTS = [
    document.getElementById('next-1'),
    document.getElementById('next-2'),
    document.getElementById('next-3')
];
const NEXT_COUNT = 3;

const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 20;
const START_X = Math.floor(COLS / 2) - 1;
const START_Y = 0;

// --- グリッド（盤面）の初期化 ---
let board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
let score = 0;
let level = 1;
let totalLines = 0; 
let combo = 0; 
let nextPieceQueue = []; 

// ラインクリア時のスコア（ベーススコア）
const BASE_SCORE_POINTS = [0, 100, 300, 500, 800]; 
const COMBO_BONUS = 50; 
const LINES_PER_LEVEL = 10; 

// --- アニメーションとゲーム状態 ---
let isAnimating = false;
let animationStartTime = 0;
const ANIMATION_DURATION = 200; 

// --- テトリミノの定義 (形状と色) ---
const TETROMINOES = [
    { shape: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], color: '#00FFFF', code: 1 }, // I (Cyan)
    { shape: [[2, 0, 0], [2, 2, 2], [0, 0, 0]], color: '#0000FF', code: 2 }, // J (Blue)
    { shape: [[0, 0, 3], [3, 3, 3], [0, 0, 0]], color: '#FF7F00', code: 3 }, // L (Orange)
    { shape: [[4, 4], [4, 4]], color: '#FFFF00', code: 4 }, // O (Yellow)
    { shape: [[0, 5, 5], [5, 5, 0], [0, 0, 0]], color: '#00FF00', code: 5 }, // S (Green)
    { shape: [[7, 7, 0], [0, 7, 7], [0, 0, 0]], color: '#FF0000', code: 7 }, // Z (Red)
    { shape: [[0, 6, 0], [6, 6, 6], [0, 0, 0]], color: '#800080', code: 6 }, // T (Purple)
];
const SHAPE_COUNT = TETROMINOES.length;

// --- 現在操作中のブロック ---
let currentPiece = null;
let currentX = 0;
let currentY = 0;
let currentCode = 0;

// ===================================
// --- ユーティリティ関数 ---
// ===================================

function getPieceData(code) {
    return TETROMINOES.find(p => p.code === code);
}

function checkCollision(dx, dy, piece) {
    for (let y = 0; y < piece.length; y++) {
        for (let x = 0; x < piece[y].length; x++) {
            if (piece[y][x] !== 0) {
                const newX = currentX + x + dx;
                const newY = currentY + y + dy;
                if (newX < 0 || newX >= COLS || newY >= ROWS || (newY >= 0 && board[newY][newX] !== 0)) {
                    return true;
                }
            }
        }
    }
    return false;
}

function rotatePiece() {
    if (currentCode === 4) return;
    const N = currentPiece.length;
    let newPiece = Array.from({ length: N }, () => Array(N).fill(0));
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            newPiece[x][N - 1 - y] = currentPiece[y][x];
        }
    }
    if (!checkCollision(0, 0, newPiece)) {
        currentPiece = newPiece;
    }
}

// ===================================
// --- ゲームロジック ---
// ===================================

function getRandomPieceCode() {
    return TETROMINOES[Math.floor(Math.random() * SHAPE_COUNT)].code;
}

function initializeNextQueue() {
    nextPieceQueue = [];
    for (let i = 0; i < NEXT_COUNT; i++) {
        nextPieceQueue.push(getRandomPieceCode());
    }
}

function newPiece() {
    if (nextPieceQueue.length === 0) {
        initializeNextQueue();
    }
    currentCode = nextPieceQueue.shift();
    
    nextPieceQueue.push(getRandomPieceCode());

    const pieceData = getPieceData(currentCode);
    currentPiece = pieceData.shape.map(row => [...row]);
    currentX = START_X;
    currentY = START_Y;

    if (checkCollision(0, 0, currentPiece)) {
        alert('ゲームオーバー！ スコア: ' + score);
        resetGame();
        return false;
    }
    drawSideInfo(); 
    return true;
}

function movePiece(dx, dy) {
    if (!checkCollision(dx, dy, currentPiece)) {
        currentX += dx;
        currentY += dy;
        return true;
    }
    return false;
}

function hardDrop() {
    let dropY = 0;
    while (!checkCollision(0, dropY + 1, currentPiece)) {
        dropY++;
    }
    const dropScore = dropY * 2;
    score += dropScore; 
    currentY += dropY;
    
    // ハードドロップのスコアをポップアップ
    if (dropScore > 0) {
        showScorePopup(currentX * BLOCK_SIZE + (COLS / 2 * BLOCK_SIZE), currentY * BLOCK_SIZE, `+${dropScore}`, '#FFA500'); // オレンジ色で表示
    }

    lockPiece();
    updateScore(); 
}

function lockPiece() {
    for (let y = 0; y < currentPiece.length; y++) {
        for (let x = 0; x < currentPiece[y].length; x++) {
            if (currentPiece[y][x] !== 0) {
                if (currentY + y >= 0) {
                    board[currentY + y][currentX + x] = currentCode;
                }
            }
        }
    }
    
    const clearedRows = getFullRows();
    if (clearedRows.length > 0) {
        startLineClearAnimation(clearedRows);
        
        if (combo >= 1) {
            showComboDisplay(combo + 1);
        }
    } else {
        combo = 0; 
        newPiece();
    }
}

function getFullRows() {
    const fullRows = [];
    for (let y = ROWS - 1; y >= 0; y--) {
        if (board[y].every(cell => cell !== 0)) {
            fullRows.push(y);
        }
    }
    return fullRows;
}

function applyLineClear(linesCleared) {
    if (linesCleared.length === 0) return;

    const numLines = linesCleared.length;
    let baseScore = BASE_SCORE_POINTS[numLines];
    let popupText = `+${baseScore}`;

    if (combo > 0) {
        const comboScore = combo * COMBO_BONUS;
        baseScore += comboScore;
        popupText += ` +${comboScore}`;
    }
    score += baseScore;
    combo++; 
    totalLines += numLines; 

    // スコアポップアップを中央に表示
    showScorePopup(CANVAS.width / 2, CANVAS.height / 2, popupText, '#FFD700'); 

    // レベルアップ判定
    const newLevel = 1 + Math.floor(totalLines / LINES_PER_LEVEL);
    if (newLevel > level) {
        level = newLevel;
        startLevelUpFlash(); // レベルアップ演出
    }

    linesCleared.sort((a, b) => b - a);
    for (const rowIndex of linesCleared) {
        board.splice(rowIndex, 1);
        board.unshift(Array(COLS).fill(0));
    }
}


// ===================================
// --- 描画とアニメーション ---
// ===================================

// ヘックスカラーから明るいシェードと暗いシェードを計算
function getShades(hex) {
    const c = parseInt(hex.substring(1), 16);
    const r = (c >> 16) & 0xFF;
    const g = (c >> 8) & 0xFF;
    const b = c & 0xFF;

    const darken = (val) => Math.max(0, val - 40);
    const lighten = (val) => Math.min(255, val + 40);

    const darkR = darken(r), darkG = darken(g), darkB = darken(b);
    const lightR = lighten(r), lightG = lighten(g), lightB = lighten(b);

    const toHex = (val) => val.toString(16).padStart(2, '0');

    return {
        main: hex,
        light: `#${toHex(lightR)}${toHex(lightG)}${toHex(lightB)}`,
        dark: `#${toHex(darkR)}${toHex(darkG)}${toHex(darkB)}`
    };
}

// --- メインキャンバス用ブロック描画 (立体描画に変更) ---
function drawBlock(x, y, colorCode, alpha = 1.0) {
    if (y < 0) return; 
    
    const pieceData = getPieceData(colorCode);
    if (!pieceData) return;

    const shades = getShades(pieceData.color);
    const px = x * BLOCK_SIZE;
    const py = y * BLOCK_SIZE;

    CTX.globalAlpha = alpha;
    
    // 1. メインの面
    CTX.fillStyle = shades.main;
    CTX.fillRect(px, py, BLOCK_SIZE, BLOCK_SIZE);
    
    // 2. ハイライト (左上)
    CTX.fillStyle = shades.light;
    CTX.beginPath();
    CTX.moveTo(px, py);
    CTX.lineTo(px + BLOCK_SIZE, py);
    CTX.lineTo(px + BLOCK_SIZE - 2, py + 2);
    CTX.lineTo(px + 2, py + 2);
    CTX.lineTo(px + 2, py + BLOCK_SIZE - 2);
    CTX.lineTo(px, py + BLOCK_SIZE);
    CTX.closePath();
    CTX.fill();

    // 3. シャドウ (右下)
    CTX.fillStyle = shades.dark;
    CTX.beginPath();
    CTX.moveTo(px + BLOCK_SIZE, py + BLOCK_SIZE);
    CTX.lineTo(px, py + BLOCK_SIZE);
    CTX.lineTo(px + 2, py + BLOCK_SIZE - 2);
    CTX.lineTo(px + BLOCK_SIZE - 2, py + BLOCK_SIZE - 2);
    CTX.lineTo(px + BLOCK_SIZE - 2, py + 2);
    CTX.lineTo(px + BLOCK_SIZE, py);
    CTX.closePath();
    CTX.fill();

    // 4. 中央の面
    CTX.fillStyle = shades.main;
    CTX.fillRect(px + 2, py + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);

    CTX.globalAlpha = 1.0;
}


// --- NEXTピース描画 (変更なし) ---
function drawMiniPiece(element, pieceCode) {
    element.innerHTML = '';
    if (pieceCode === 0) return;

    const pieceData = getPieceData(pieceCode);
    const piece = pieceData.shape;
    const color = pieceData.color;
    
    const miniCanvas = document.createElement('canvas');
    const MINI_BLOCK_SIZE = 10;
    const maxDim = Math.max(piece.length, 3);
    miniCanvas.width = maxDim * MINI_BLOCK_SIZE;
    miniCanvas.height = maxDim * MINI_BLOCK_SIZE;
    
    const miniCtx = miniCanvas.getContext('2d');
    
    let offsetX = 0;
    let offsetY = 0;
    if (piece.length === 4) { 
         offsetY = MINI_BLOCK_SIZE; 
    } else if (piece.length === 2) { 
         offsetX = MINI_BLOCK_SIZE / 2;
         offsetY = MINI_BLOCK_SIZE / 2;
    }

    // 簡易的なミニブロック描画 (立体感は省略)
    for (let y = 0; y < piece.length; y++) {
        for (let x = 0; x < piece[y].length; x++) {
            if (piece[y][x] !== 0) {
                miniCtx.fillStyle = color;
                miniCtx.fillRect(
                    x * MINI_BLOCK_SIZE + offsetX, 
                    y * MINI_BLOCK_SIZE + offsetY, 
                    MINI_BLOCK_SIZE, 
                    MINI_BLOCK_SIZE
                );
                miniCtx.strokeStyle = '#000';
                miniCtx.strokeRect(
                    x * MINI_BLOCK_SIZE + offsetX, 
                    y * MINI_BLOCK_SIZE + offsetY, 
                    MINI_BLOCK_SIZE, 
                    MINI_BLOCK_SIZE
                );
            }
        }
    }

    element.appendChild(miniCanvas);
}

function drawSideInfo() {
    for (let i = 0; i < NEXT_COUNT; i++) {
        drawMiniPiece(NEXT_SLOTS[i], nextPieceQueue[i] || 0);
    }
}

function calculateGhostY() {
    let dropY = 0;
    while (!checkCollision(0, dropY + 1, currentPiece)) {
        dropY++;
    }
    return currentY + dropY;
}

function draw() {
    CTX.clearRect(0, 0, CANVAS.width, CANVAS.height);

    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (board[y][x] !== 0) {
                drawBlock(x, y, board[y][x]);
            }
        }
    }

    if (currentPiece) {
        const ghostY = calculateGhostY();
        for (let y = 0; y < currentPiece.length; y++) {
            for (let x = 0; x < currentPiece[y].length; x++) {
                if (currentPiece[y][x] !== 0) {
                    // ゴーストピースは簡易描画
                    const px = currentX + x;
                    const py = ghostY + y;
                    CTX.globalAlpha = 0.3;
                    CTX.fillStyle = getPieceData(currentCode).color;
                    CTX.fillRect(px * BLOCK_SIZE, py * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
                    CTX.globalAlpha = 1.0;
                }
            }
        }
        
        for (let y = 0; y < currentPiece.length; y++) {
            for (let x = 0; x < currentPiece[y].length; x++) {
                if (currentPiece[y][x] !== 0) {
                    drawBlock(currentX + x, currentY + y, currentCode);
                }
            }
        }
    }
}

let clearedLines = [];
function startLineClearAnimation(lines) {
    isAnimating = true;
    animationStartTime = performance.now();
    clearedLines = lines;
}

function drawLineClearAnimation(timestamp) {
    const elapsed = timestamp - animationStartTime;
    const progress = elapsed / ANIMATION_DURATION;

    if (progress >= 1) {
        isAnimating = false;
        applyLineClear(clearedLines); 
        clearedLines = [];
        newPiece(); 
        updateScore(); 
        return;
    }

    CTX.clearRect(0, 0, CANVAS.width, CANVAS.height);
    // 固定ブロック再描画
    for (let y = 0; y < ROWS; y++) {
        if (clearedLines.includes(y)) continue;
        for (let x = 0; x < COLS; x++) {
            if (board[y][x] !== 0) {
                drawBlock(x, y, board[y][x]);
            }
        }
    }

    // ライン消去エフェクト（中央から外側へ）
    CTX.fillStyle = '#FFD700'; // ゴールドっぽい色
    for (const y of clearedLines) {
        const halfWidth = Math.floor((COLS / 2) * progress); 
        CTX.fillRect(0, y * BLOCK_SIZE, halfWidth * BLOCK_SIZE, BLOCK_SIZE);
        CTX.fillRect((COLS - halfWidth) * BLOCK_SIZE, y * BLOCK_SIZE, halfWidth * BLOCK_SIZE, BLOCK_SIZE);
    }
}

// --- スコアポップアップ表示 ---
function showScorePopup(x, y, text, color) {
    const popup = document.createElement('div');
    popup.classList.add('score-popup');
    popup.textContent = text;
    popup.style.color = color;
    
    // スコアボード上の相対位置
    popup.style.left = `${x}px`;
    popup.style.top = `${y}px`;
    
    // 中央揃えのために微調整
    popup.style.transform = `translate(-50%, -100%)`; 
    
    SCORE_POPUP_CONTAINER.appendChild(popup);

    // アニメーション終了後に要素を削除
    popup.addEventListener('animationend', () => {
        popup.remove();
    });
}

// --- レベルアップ時のフラッシュ演出 ---
function startLevelUpFlash() {
    LEVEL_UP_FLASH.classList.remove('flash-effect'); // アニメーションをリセット
    // 描画サイクルに合わせて再追加
    requestAnimationFrame(() => {
        LEVEL_UP_FLASH.classList.add('flash-effect');
    });
}


function updateScore() {
    SCORE_ELEMENT.textContent = `SCORE: ${score}`;
    LEVEL_ELEMENT.textContent = `LEVEL: ${level}`;
    LINES_ELEMENT.textContent = `LINES: ${totalLines}`;
}

function resetGame() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    score = 0;
    level = 1;
    totalLines = 0;
    combo = 0;
    isAnimating = false;
    nextPieceQueue = [];
    updateScore();
    drawSideInfo();
}

let lastTime = 0;
let dropInterval = 1000; 
let dropCounter = 0;

function getDropInterval() {
    return 1000 * Math.pow(0.8, level - 1); 
}

function gameLoop(time = 0) {
    if (isAnimating) {
        drawLineClearAnimation(time);
        requestAnimationFrame(gameLoop);
        return;
    }
    
    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;
    
    dropInterval = getDropInterval();

    if (dropCounter > dropInterval) {
        if (!movePiece(0, 1)) {
            lockPiece();
        }
        dropCounter = 0;
    }

    draw();
    requestAnimationFrame(gameLoop);
}


// ===================================
// --- タッチ/ボタン/キーボード操作 ---
// ===================================

// --- 1. ボタンイベントリスナーの追加 ---
document.getElementById('btn-left').addEventListener('click', () => {
    if (isAnimating) return;
    movePiece(-1, 0); 
    draw();
});

document.getElementById('btn-right').addEventListener('click', () => {
    if (isAnimating) return;
    movePiece(1, 0); 
    draw();
});

document.getElementById('btn-down').addEventListener('click', () => {
    if (isAnimating) return;
    if (movePiece(0, 1)) { 
         // ソフトドロップのスコア加算は少なめ
         score += 1; 
         updateScore();
    }
    draw();
});

document.getElementById('btn-rotate').addEventListener('click', () => {
    if (isAnimating) return;
    rotatePiece(); 
    draw();
});

document.getElementById('btn-hard-drop').addEventListener('click', () => {
    if (isAnimating) return;
    hardDrop();
});


// --- 2. スワイプ操作 (キャンバスエリアでのタッチイベント) ---
let touchStartX = 0;
let touchStartY = 0;
const SWIPE_THRESHOLD = 30;

CANVAS.addEventListener('touchstart', e => {
    if (isAnimating || e.touches.length !== 1) return;
    e.preventDefault();
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
}, { passive: false });

CANVAS.addEventListener('touchend', e => {
    if (isAnimating) return;
    
    if (touchStartX === 0 && touchStartY === 0) return;

    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;

    const dx = touchEndX - touchStartX;
    const dy = touchEndY - touchStartY;
    
    touchStartX = 0;
    touchStartY = 0;

    // 水平スワイプ
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0) {
            movePiece(1, 0); 
        } else {
            movePiece(-1, 0); 
        }
    } 
    // 垂直スワイプ (下スワイプはハードドロップ)
    else if (dy > SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        hardDrop();
    } 
    // タップ (短すぎる移動は回転として処理)
    else if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) {
         rotatePiece();
    }

    draw();
});


// --- 3. キーボードイベントリスナー ---
document.addEventListener('keydown', event => {
    if (isAnimating) return; 
    
    switch (event.key) {
        case 'ArrowLeft':
            movePiece(-1, 0); 
            break;
        case 'ArrowRight':
            movePiece(1, 0); 
            break;
        case 'ArrowDown':
            if (movePiece(0, 1)) { 
                 score += 1; 
                 updateScore();
            }
            break;
        case 'ArrowUp': 
            rotatePiece(); 
            break;
        case ' ': // スペースキー
            hardDrop();
            break;
    }
    draw(); 
});

// --- ゲーム開始 ---
resetGame(); 
initializeNextQueue();
newPiece();
gameLoop();