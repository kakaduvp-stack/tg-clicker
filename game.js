// Звуковой контекст для генерации звуков
class SoundManager {
    constructor() {
        this.audioContext = null;
        this.initialized = false;
    }

    init() {
        if (!this.initialized) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        }
    }

    playTone(frequency, duration, type = 'sine', volume = 0.3) {
        if (!this.initialized) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        
        gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    playPlaceSound() {
        this.playTone(400, 0.1, 'sine', 0.2);
    }

    playClearSound() {
        this.playTone(600, 0.15, 'sine', 0.3);
        setTimeout(() => this.playTone(800, 0.2, 'sine', 0.3), 100);
    }

    playComboSound(combo) {
        const baseFreq = 500;
        for (let i = 0; i < Math.min(combo, 5); i++) {
            setTimeout(() => {
                this.playTone(baseFreq + (i * 100), 0.15, 'sine', 0.3);
            }, i * 100);
        }
    }

    playGameOverSound() {
        this.playTone(400, 0.3, 'sawtooth', 0.2);
        setTimeout(() => this.playTone(300, 0.3, 'sawtooth', 0.2), 300);
        setTimeout(() => this.playTone(200, 0.5, 'sawtooth', 0.2), 600);
    }
}

// Основные формы фигур
const SHAPES = [
    [[1]], // Точка
    [[1, 1]], // Линия 2
    [[1, 1, 1]], // Линия 3
    [[1, 1, 1, 1]], // Линия 4
    [[1], [1]], // Вертикальная линия 2
    [[1], [1], [1]], // Вертикальная линия 3
    [[1], [1], [1], [1]], // Вертикальная линия 4
    [[1, 1], [1, 1]], // Квадрат 2x2
    [[1, 1, 1], [1, 1, 1], [1, 1, 1]], // Квадрат 3x3
    [[1, 0], [1, 0], [1, 1]], // L форма
    [[0, 1], [0, 1], [1, 1]], // J форма
    [[1, 1, 1], [0, 1, 0]], // T форма
    [[1, 1, 0], [0, 1, 1]], // Z форма
    [[0, 1, 1], [1, 1, 0]], // S форма
    [[1, 1, 1], [1, 0, 0]], // Уголок
    [[1, 1], [1, 0]], // Маленький уголок
    [[1, 1, 1], [0, 0, 1]], // Другой уголок
];

class Game {
    constructor() {
        this.boardSize = 8;
        this.board = [];
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('blockBlastHighScore')) || 0;
        this.combo = 0;
        this.currentShapes = [];
        this.draggedShape = null;
        this.draggedShapeIndex = -1;
        this.soundManager = new SoundManager();
        
        this.init();
    }

    init() {
        this.createBoard();
        this.generateShapes();
        this.updateScoreDisplay();
        this.setupEventListeners();
        this.hideGameOver();
    }

    createBoard() {
        const boardElement = document.getElementById('game-board');
        boardElement.innerHTML = '';
        this.board = Array(this.boardSize).fill(null).map(() => Array(this.boardSize).fill(null));
        
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = row;
                cell.dataset.col = col;
                boardElement.appendChild(cell);
            }
        }
    }

    generateShapes() {
        this.currentShapes = [];
        const container = document.getElementById('shapes-container');
        container.innerHTML = '';
        
        for (let i = 0; i < 3; i++) {
            const shapeIndex = Math.floor(Math.random() * SHAPES.length);
            const shape = SHAPES[shapeIndex];
            const colorIndex = Math.floor(Math.random() * 7) + 1;
            
            this.currentShapes.push({ shape, colorIndex });
            
            const shapeElement = this.createShapeElement(shape, colorIndex, i);
            container.appendChild(shapeElement);
        }
        
        this.checkGameOver();
    }

    createShapeElement(shape, colorIndex, index) {
        const element = document.createElement('div');
        element.className = 'shape-preview';
        element.dataset.index = index;
        element.style.gridTemplateColumns = `repeat(${shape[0].length}, 25px)`;
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                const cell = document.createElement('div');
                if (shape[row][col]) {
                    cell.className = `shape-cell color-${colorIndex}`;
                } else {
                    cell.style.visibility = 'hidden';
                }
                element.appendChild(cell);
            }
        }
        
        // События мыши
        element.addEventListener('mousedown', (e) => this.startDrag(e, index));
        
        // События тача
        element.addEventListener('touchstart', (e) => this.startDrag(e, index), { passive: false });
        
        return element;
    }

    startDrag(e, index) {
        e.preventDefault();
        this.soundManager.init();
        
        const shapeData = this.currentShapes[index];
        if (!shapeData) return;
        
        this.draggedShape = shapeData;
        this.draggedShapeIndex = index;
        
        const element = document.querySelector(`.shape-preview[data-index="${index}"]`);
        element.classList.add('dragging');
        
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        
        element.style.left = (clientX - element.offsetWidth / 2) + 'px';
        element.style.top = (clientY - element.offsetHeight / 2) + 'px';
        
        document.addEventListener('mousemove', this.onDrag);
        document.addEventListener('mouseup', this.endDrag);
        document.addEventListener('touchmove', this.onDrag, { passive: false });
        document.addEventListener('touchend', this.endDrag);
    }

    onDrag = (e) => {
        if (!this.draggedShape) return;
        
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        
        const element = document.querySelector(`.shape-preview[data-index="${this.draggedShapeIndex}"]`);
        element.style.left = (clientX - element.offsetWidth / 2) + 'px';
        element.style.top = (clientY - element.offsetHeight / 2) + 'px';
        
        this.showPreview(clientX, clientY);
    }

    endDrag = (e) => {
        if (!this.draggedShape) return;
        
        const clientX = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
        const clientY = e.changedTouches ? e.changedTouches[0].clientY : e.clientY;
        
        const placed = this.tryPlaceShape(clientX, clientY);
        
        const element = document.querySelector(`.shape-preview[data-index="${this.draggedShapeIndex}"]`);
        element.classList.remove('dragging');
        element.style.left = '';
        element.style.top = '';
        element.style.position = '';
        
        if (placed) {
            this.currentShapes[this.draggedShapeIndex] = null;
            element.remove();
            
            if (this.currentShapes.every(s => s === null)) {
                setTimeout(() => this.generateShapes(), 300);
            }
        }
        
        this.clearPreview();
        
        document.removeEventListener('mousemove', this.onDrag);
        document.removeEventListener('mouseup', this.endDrag);
        document.removeEventListener('touchmove', this.onDrag);
        document.removeEventListener('touchend', this.endDrag);
        
        this.draggedShape = null;
        this.draggedShapeIndex = -1;
    }

    showPreview(clientX, clientY) {
        this.clearPreview();
        
        const boardRect = document.getElementById('game-board').getBoundingClientRect();
        const cellSize = (boardRect.width - 20) / this.boardSize;
        
        const relativeX = clientX - boardRect.left;
        const relativeY = clientY - boardRect.top;
        
        const startCol = Math.floor(relativeX / cellSize) - Math.floor(this.draggedShape.shape[0].length / 2);
        const startRow = Math.floor(relativeY / cellSize) - Math.floor(this.draggedShape.shape.length / 2);
        
        if (this.canPlaceShape(this.draggedShape.shape, startRow, startCol)) {
            for (let row = 0; row < this.draggedShape.shape.length; row++) {
                for (let col = 0; col < this.draggedShape.shape[row].length; col++) {
                    if (this.draggedShape.shape[row][col]) {
                        const boardRow = startRow + row;
                        const boardCol = startCol + col;
                        if (boardRow >= 0 && boardRow < this.boardSize && boardCol >= 0 && boardCol < this.boardSize) {
                            const cell = document.querySelector(`.cell[data-row="${boardRow}"][data-col="${boardCol}"]`);
                            if (cell && !cell.classList.contains('filled')) {
                                cell.classList.add('preview');
                            }
                        }
                    }
                }
            }
        }
    }

    clearPreview() {
        document.querySelectorAll('.cell.preview').forEach(cell => {
            cell.classList.remove('preview');
        });
    }

    canPlaceShape(shape, startRow, startCol) {
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const boardRow = startRow + row;
                    const boardCol = startCol + col;
                    
                    if (boardRow < 0 || boardRow >= this.boardSize || boardCol < 0 || boardCol >= this.boardSize) {
                        return false;
                    }
                    
                    if (this.board[boardRow][boardCol] !== null) {
                        return false;
                    }
                }
            }
        }
        return true;
    }

    tryPlaceShape(clientX, clientY) {
        const boardRect = document.getElementById('game-board').getBoundingClientRect();
        const cellSize = (boardRect.width - 20) / this.boardSize;
        
        const relativeX = clientX - boardRect.left;
        const relativeY = clientY - boardRect.top;
        
        const startCol = Math.floor(relativeX / cellSize) - Math.floor(this.draggedShape.shape[0].length / 2);
        const startRow = Math.floor(relativeY / cellSize) - Math.floor(this.draggedShape.shape.length / 2);
        
        if (this.canPlaceShape(this.draggedShape.shape, startRow, startCol)) {
            this.placeShape(this.draggedShape.shape, startRow, startCol, this.draggedShape.colorIndex);
            return true;
        }
        
        return false;
    }

    placeShape(shape, startRow, startCol, colorIndex) {
        this.soundManager.playPlaceSound();
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const boardRow = startRow + row;
                    const boardCol = startCol + col;
                    this.board[boardRow][boardCol] = colorIndex;
                    
                    const cell = document.querySelector(`.cell[data-row="${boardRow}"][data-col="${boardCol}"]`);
                    cell.classList.add('filled', `color-${colorIndex}`);
                }
            }
        }
        
        this.checkLines();
    }

    checkLines() {
        const linesToClear = { rows: [], cols: [] };
        
        // Проверка строк
        for (let row = 0; row < this.boardSize; row++) {
            if (this.board[row].every(cell => cell !== null)) {
                linesToClear.rows.push(row);
            }
        }
        
        // Проверка столбцов
        for (let col = 0; col < this.boardSize; col++) {
            let full = true;
            for (let row = 0; row < this.boardSize; row++) {
                if (this.board[row][col] === null) {
                    full = false;
                    break;
                }
            }
            if (full) {
                linesToClear.cols.push(col);
            }
        }
        
        if (linesToClear.rows.length > 0 || linesToClear.cols.length > 0) {
            this.combo++;
            this.clearLines(linesToClear);
        } else {
            this.combo = 0;
        }
        
        this.updateComboDisplay();
    }

    clearLines(lines) {
        this.soundManager.playClearSound();
        
        if (this.combo > 1) {
            this.soundManager.playComboSound(this.combo);
        }
        
        const cellsToClear = new Set();
        
        // Добавляем ячейки из строк
        lines.rows.forEach(row => {
            for (let col = 0; col < this.boardSize; col++) {
                cellsToClear.add(`${row}-${col}`);
            }
        });
        
        // Добавляем ячейки из столбцов
        lines.cols.forEach(col => {
            for (let row = 0; row < this.boardSize; row++) {
                cellsToClear.add(`${row}-${col}`);
            }
        });
        
        // Анимация очистки
        cellsToClear.forEach(key => {
            const [row, col] = key.split('-').map(Number);
            const cell = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
            cell.classList.add('clearing');
        });
        
        // Очистка данных и обновление счёта
        setTimeout(() => {
            cellsToClear.forEach(key => {
                const [row, col] = key.split('-').map(Number);
                this.board[row][col] = null;
                
                const cell = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
                cell.classList.remove('filled', 'clearing', 'color-1', 'color-2', 'color-3', 'color-4', 'color-5', 'color-6', 'color-7');
            });
            
            // Подсчёт очков
            const totalLines = lines.rows.length + lines.cols.length;
            const basePoints = totalLines * 10;
            const comboBonus = this.combo > 1 ? this.combo * 5 : 0;
            const points = basePoints + comboBonus;
            
            this.score += points;
            this.updateScoreDisplay();
            this.showScorePopup(points);
            
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('blockBlastHighScore', this.highScore);
                this.updateScoreDisplay();
            }
        }, 500);
    }

    showScorePopup(points) {
        const popup = document.createElement('div');
        popup.className = 'score-popup';
        popup.textContent = `+${points}`;
        popup.style.left = '50%';
        popup.style.top = '40%';
        popup.style.transform = 'translateX(-50%)';
        
        document.querySelector('.game-container').appendChild(popup);
        
        setTimeout(() => popup.remove(), 1000);
    }

    updateComboDisplay() {
        const comboDisplay = document.getElementById('combo-display');
        const comboCount = document.getElementById('combo-count');
        
        if (this.combo > 1) {
            comboCount.textContent = `x${this.combo}`;
            comboDisplay.classList.add('active');
            
            setTimeout(() => {
                comboDisplay.classList.remove('active');
            }, 1000);
        }
    }

    updateScoreDisplay() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('high-score').textContent = this.highScore;
    }

    checkGameOver() {
        // Проверяем, можно ли разместить хотя бы одну фигуру
        let canPlace = false;
        
        for (let shapeIndex = 0; shapeIndex < this.currentShapes.length; shapeIndex++) {
            const shapeData = this.currentShapes[shapeIndex];
            if (!shapeData) continue;
            
            const shape = shapeData.shape;
            
            for (let row = 0; row < this.boardSize; row++) {
                for (let col = 0; col < this.boardSize; col++) {
                    if (this.canPlaceShape(shape, row, col)) {
                        canPlace = true;
                        break;
                    }
                }
                if (canPlace) break;
            }
            if (canPlace) break;
        }
        
        if (!canPlace) {
            this.gameOver();
        }
    }

    gameOver() {
        this.soundManager.playGameOverSound();
        
        document.getElementById('final-score').textContent = this.score;
        document.getElementById('game-over').classList.add('show');
    }

    hideGameOver() {
        document.getElementById('game-over').classList.remove('show');
    }

    restart() {
        this.score = 0;
        this.combo = 0;
        this.board = [];
        this.currentShapes = [];
        this.updateScoreDisplay();
        this.createBoard();
        this.generateShapes();
        this.hideGameOver();
    }

    setupEventListeners() {
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.soundManager.init();
            this.restart();
        });
        
        // Инициализация звука при первом клике
        document.addEventListener('click', () => this.soundManager.init(), { once: true });
        document.addEventListener('touchstart', () => this.soundManager.init(), { once: true });
    }
}

// Запуск игры
const game = new Game();
