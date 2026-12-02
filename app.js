// Game Variables - Reset on load for safe hot-reloading
const START_DATE = new Date('2026-11-18T00:00:00');
let weekNumber = 1;

// Wordle Variables
let targetWord = "";
let validWords = new Set();
let dictionaryArray = [];
let currentRow = 0;
let currentTile = 0;
let gameOver = false;
let isChecking = false;
let boardState = Array(6).fill().map(() => Array(5).fill(''));

// Sudoku Variables
let sudokuSolution = [];
let sudokuPuzzle = [];
let currentSudokuState = [];
let sudokuSelectedCell = null;
let sudokuGameOver = false;

function setupTabs() {
    const buttons = document.querySelectorAll('.tab-button');
    buttons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            document.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
            
            const tabId = e.target.getAttribute('data-tab');
            document.getElementById(tabId).classList.add('active');
            e.target.classList.add('active');

            try {
                localStorage.setItem('weeklyGames_activeTab', tabId);
            } catch (err) {}
        });
    });

    // Restore last active tab
    try {
        const savedTab = localStorage.getItem('weeklyGames_activeTab');
        if (savedTab && document.getElementById(savedTab)) {
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            document.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
            document.getElementById(savedTab).classList.add('active');
            const activeBtn = document.querySelector(`.tab-button[data-tab="${savedTab}"]`);
            if (activeBtn) activeBtn.classList.add('active');
        }
    } catch (err) {}
}

async function init() {
    setupTabs();

    const now = new Date();
    const diffTime = now - START_DATE;
    weekNumber = Math.max(1, Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7)) + 1);

    document.getElementById('week-display').innerText = weekNumber;
    document.getElementById('sudoku-week-display').innerText = weekNumber;

    createWordleBoard();
    createKeyboard();
    await loadExternalDictionary();
    loadWordleProgress();
    
    generateSudokuBoard(weekNumber);
    createSudokuBoard();
    createSudokuKeyboard();
    loadSudokuProgress();

    // Prevent duplicate event listeners if the script reloads
    if (window.appGameListener) {
        document.removeEventListener('keydown', window.appGameListener);
    }
    window.appGameListener = handleKeyPress;
    document.addEventListener('keydown', window.appGameListener);
}

// --- WORDLE SAVE / LOAD ---

function saveWordleProgress() {
    try {
        const state = {
            weekNumber,
            targetWord,
            boardState,
            currentRow,
            currentTile,
            gameOver
        };
        localStorage.setItem('weeklyGames_wordle', JSON.stringify(state));
    } catch (e) {
        console.warn("Unable to save Wordle progress:", e);
    }
}

function loadWordleProgress() {
    try {
        const raw = localStorage.getItem('weeklyGames_wordle');
        if (!raw) return;

        const data = JSON.parse(raw);
        if (!data || data.weekNumber !== weekNumber) return;

        if (data.targetWord) {
            targetWord = data.targetWord;
        }
        boardState = data.boardState || Array(6).fill().map(() => Array(5).fill(''));
        currentRow = data.currentRow || 0;
        currentTile = data.currentTile || 0;
        gameOver = Boolean(data.gameOver);

        // Restore completed rows and keyboard colors
        const completedRows = gameOver ? currentRow + 1 : currentRow;
        for (let r = 0; r < completedRows; r++) {
            const guess = boardState[r].join('');
            if (guess.length === 5) {
                applyWordleRowColors(r, guess);
            }
        }

        // Restore in-progress row or end-of-game message
        if (!gameOver && currentRow < 6) {
            for (let c = 0; c < currentTile; c++) {
                const tile = document.getElementById(`tile-${currentRow}-${c}`);
                tile.innerText = boardState[currentRow][c];
                tile.classList.add('active');
            }
        } else if (gameOver) {
            const lastGuess = boardState[currentRow].join('');
            if (lastGuess === targetWord) {
                document.getElementById('message').innerText = "You got it!";
            } else {
                document.getElementById('message').innerText = `Game Over. The word was ${targetWord}`;
            }
        }
    } catch (e) {
        console.warn("Unable to load Wordle progress:", e);
    }
}

// --- WORDLE LOGIC ---

async function loadExternalDictionary() {
    try {
        showMessage("Loading dictionary...");
        const response = await fetch('https://raw.githubusercontent.com/charlesreid1/five-letter-words/master/sgb-words.txt');
        if (!response.ok) throw new Error("Network response failed");
        
        const text = await response.text();
        dictionaryArray = text.split('\n').map(w => w.trim().toUpperCase()).filter(w => w.length === 5);
        validWords = new Set(dictionaryArray);
        
        if (dictionaryArray.length > 0) {
            targetWord = dictionaryArray[(weekNumber * 997) % dictionaryArray.length];
            document.getElementById('message').innerText = ''; 
        } else {
            throw new Error("Empty list");
        }
    } catch (error) {
        console.warn("Dictionary fetch blocked by network. Falling back to live API verification.");
        const fallbackWords = ["APPLE", "TRAIN", "GHOST", "PLANT", "WATER", "BRICK", "JUMPS", "GLAZE", "CRUMB", "FLOCK"];
        targetWord = fallbackWords[weekNumber % fallbackWords.length];
        document.getElementById('message').innerText = ''; 
    }
}

function createWordleBoard() {
    const board = document.getElementById('board');
    board.innerHTML = ''; 
    for (let r = 0; r < 6; r++) {
        const row = document.createElement('div');
        row.classList.add('row');
        row.setAttribute('id', `row-${r}`);
        for (let c = 0; c < 5; c++) {
            const tile = document.createElement('div');
            tile.classList.add('tile');
            tile.setAttribute('id', `tile-${r}-${c}`);
            row.appendChild(tile);
        }
        board.appendChild(row);
    }
}

function createKeyboard() {
    const keyboard = document.getElementById('keyboard');
    keyboard.innerHTML = ''; 
    const layout = [
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
        ['Enter', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Backspace']
    ];

    layout.forEach(row => {
        const rowDiv = document.createElement('div');
        rowDiv.classList.add('keyboard-row');
        row.forEach(key => {
            const button = document.createElement('button');
            button.classList.add('key');
            button.setAttribute('id', `key-${key}`);
            button.innerText = key === 'Backspace' ? '⌫' : key;
            
            if (key === 'Enter' || key === 'Backspace') {
                button.classList.add('wide');
            }
            
            // Map clicks to existing wordle logic functions
            button.onclick = () => {
                if (gameOver || isChecking) return;
                if (key === 'Enter') submitGuess();
                else if (key === 'Backspace') deleteLetter();
                else addLetter(key);
            };
            rowDiv.appendChild(button);
        });
        keyboard.appendChild(rowDiv);
    });
}

function handleWordleKeyPress(e) {
    if (gameOver || isChecking) return;
    if (e.key === 'Enter') submitGuess();
    else if (e.key === 'Backspace') deleteLetter();
    else if (/^[a-zA-Z]$/.test(e.key)) addLetter(e.key.toUpperCase());
}

function addLetter(letter) {
    if (currentTile < 5) {
        const tile = document.getElementById(`tile-${currentRow}-${currentTile}`);
        tile.innerText = letter;
        tile.classList.add('active');
        boardState[currentRow][currentTile] = letter;
        currentTile++;
        saveWordleProgress();
    }
}

function deleteLetter() {
    if (currentTile > 0) {
        currentTile--;
        const tile = document.getElementById(`tile-${currentRow}-${currentTile}`);
        tile.innerText = '';
        tile.classList.remove('active');
        boardState[currentRow][currentTile] = '';
        saveWordleProgress();
    }
}

async function submitGuess() {
    if (currentTile !== 5 || isChecking) {
        if (currentTile !== 5) {
            showMessage("Not enough letters");
            shakeRow();
        }
        return;
    }
    
    const guess = boardState[currentRow].join('');
    isChecking = true; 
    
    if (validWords.size > 100) {
        if (!validWords.has(guess)) {
            showMessage("Not in word list");
            shakeRow();
            isChecking = false;
            return;
        }
        checkGuess(guess);
        isChecking = false;
    } 
    else {
        showMessage("Checking...");
        try {
            const response = await fetch(`https://api.datamuse.com/words?sp=${guess}&max=1`);
            const data = await response.json();
            
            if (data.length === 0 || data[0].word.toUpperCase() !== guess) {
                showMessage("Not in word list");
                shakeRow();
                isChecking = false;
                return;
            }
            
            document.getElementById('message').innerText = '';
            checkGuess(guess);
            isChecking = false;
        } catch (error) {
            checkGuess(guess);
            isChecking = false;
        }
    }
}

function shakeRow() {
    const row = document.getElementById(`row-${currentRow}`);
    row.classList.remove('shake');
    void row.offsetWidth; 
    row.classList.add('shake');
}

function applyWordleRowColors(rowIdx, guess) {
    let targetLetters = targetWord.split('');
    let guessLetters = guess.split('');
    let tileColors = Array(5).fill('absent');

    for (let i = 0; i < 5; i++) {
        if (guessLetters[i] === targetLetters[i]) {
            tileColors[i] = 'correct';
            targetLetters[i] = null;
        }
    }

    for (let i = 0; i < 5; i++) {
        if (tileColors[i] === 'correct') continue;
        let index = targetLetters.indexOf(guessLetters[i]);
        if (index !== -1) {
            tileColors[i] = 'present';
            targetLetters[index] = null;
        }
    }

    for (let i = 0; i < 5; i++) {
        const tile = document.getElementById(`tile-${rowIdx}-${i}`);
        tile.innerText = guessLetters[i];
        tile.classList.add(tileColors[i]);
        tile.classList.remove('active');

        const letter = guessLetters[i];
        const keyButton = document.getElementById(`key-${letter}`);
        
        if (keyButton) {
            if (tileColors[i] === 'correct') {
                keyButton.classList.remove('present', 'absent');
                keyButton.classList.add('correct');
            } else if (tileColors[i] === 'present' && !keyButton.classList.contains('correct')) {
                keyButton.classList.remove('absent');
                keyButton.classList.add('present');
            } else if (tileColors[i] === 'absent' && !keyButton.classList.contains('correct') && !keyButton.classList.contains('present')) {
                keyButton.classList.add('absent');
            }
        }
    }
}

function checkGuess(guess) {
    applyWordleRowColors(currentRow, guess);

    if (guess === targetWord) {
        showMessage("You got it!");
        gameOver = true;
    } else if (currentRow === 5) {
        showMessage(`Game Over. The word was ${targetWord}`);
        gameOver = true;
    } else {
        currentRow++;
        currentTile = 0;
    }

    saveWordleProgress();
}

function showMessage(msg) {
    const msgDiv = document.getElementById('message');
    msgDiv.innerText = msg;
    setTimeout(() => { 
        if (!gameOver && msg !== "Loading dictionary..." && msg !== "Checking...") {
            msgDiv.innerText = ''; 
        }
    }, 2000);
}

// --- SUDOKU SAVE / LOAD ---

function saveSudokuProgress() {
    try {
        const state = {
            weekNumber,
            currentSudokuState,
            sudokuGameOver
        };
        localStorage.setItem('weeklyGames_sudoku', JSON.stringify(state));
    } catch (e) {
        console.warn("Unable to save Sudoku progress:", e);
    }
}

function loadSudokuProgress() {
    try {
        const raw = localStorage.getItem('weeklyGames_sudoku');
        if (!raw) return;

        const data = JSON.parse(raw);
        if (!data || data.weekNumber !== weekNumber) return;

        if (Array.isArray(data.currentSudokuState) && data.currentSudokuState.length === 9) {
            currentSudokuState = data.currentSudokuState;
        }
        sudokuGameOver = Boolean(data.sudokuGameOver);

        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                if (sudokuPuzzle[r][c] === 0 && currentSudokuState[r][c] !== 0) {
                    const cell = document.getElementById(`sudoku-${r}-${c}`);
                    cell.innerText = currentSudokuState[r][c];
                }
            }
        }

        if (sudokuGameOver) {
            document.getElementById('sudoku-message').innerText = "Congratulations! You solved it!";
        } else {
            checkSudokuWin();
        }
    } catch (e) {
        console.warn("Unable to load Sudoku progress:", e);
    }
}

// --- SUDOKU LOGIC ---

function mulberry32(a) {
    return function() {
      var t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
}

// Backtracking solver to check for unique solutions
function countSolutions(board) {
    let count = 0;

    function isValid(r, c, num) {
        for (let i = 0; i < 9; i++) {
            if (board[r][i] === num) return false;
            if (board[i][c] === num) return false;
            let boxR = 3 * Math.floor(r / 3) + Math.floor(i / 3);
            let boxC = 3 * Math.floor(c / 3) + i % 3;
            if (board[boxR][boxC] === num) return false;
        }
        return true;
    }

    function solve() {
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                if (board[r][c] === 0) {
                    for (let num = 1; num <= 9; num++) {
                        if (isValid(r, c, num)) {
                            board[r][c] = num;
                            solve();
                            board[r][c] = 0; // backtrack
                            if (count > 1) return; // early exit if not unique
                        }
                    }
                    return; 
                }
            }
        }
        count++; 
    }

    solve();
    return count;
}

function generateSudokuBoard(seed) {
    const rng = mulberry32(seed);
    
    let board = [
        [1,2,3,4,5,6,7,8,9],
        [4,5,6,7,8,9,1,2,3],
        [7,8,9,1,2,3,4,5,6],
        [2,3,1,5,6,4,8,9,7],
        [5,6,4,8,9,7,2,3,1],
        [8,9,7,2,3,1,5,6,4],
        [3,1,2,6,4,5,9,7,8],
        [6,4,5,9,7,8,3,1,2],
        [9,7,8,3,1,2,6,4,5]
    ];

    // Shuffle Numbers
    let nums = [1,2,3,4,5,6,7,8,9];
    for (let i = nums.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [nums[i], nums[j]] = [nums[j], nums[i]];
    }
    for(let r = 0; r < 9; r++) {
        for(let c = 0; c < 9; c++) {
            board[r][c] = nums[board[r][c]-1];
        }
    }

    // Shuffle Rows in Bands
    for(let band = 0; band < 3; band++) {
        for(let i = 0; i < 3; i++) {
            let j = Math.floor(rng() * 3);
            let temp = board[band*3 + i];
            board[band*3 + i] = board[band*3 + j];
            board[band*3 + j] = temp;
        }
    }

    // Shuffle Columns in Bands
    for(let band = 0; band < 3; band++) {
        for(let i = 0; i < 3; i++) {
            let j = Math.floor(rng() * 3);
            for(let r = 0; r < 9; r++) {
                let temp = board[r][band*3 + i];
                board[r][band*3 + i] = board[r][band*3 + j];
                board[r][band*3 + j] = temp;
            }
        }
    }

    sudokuSolution = JSON.parse(JSON.stringify(board));
    sudokuPuzzle = JSON.parse(JSON.stringify(board));

    // Shuffle positions to randomly pick cells to remove
    let positions = Array.from({length: 81}, (_, i) => i);
    for(let i = positions.length - 1; i > 0; i--) {
        let j = Math.floor(rng() * (i + 1));
        [positions[i], positions[j]] = [positions[j], positions[i]];
    }
    
    // Safely remove cells while ensuring a unique solution
    let cellsRemoved = 0;
    for(let i = 0; i < 81; i++) {
        let r = Math.floor(positions[i]/9);
        let c = positions[i]%9;
        
        let backupValue = sudokuPuzzle[r][c];
        sudokuPuzzle[r][c] = 0;
        
        // If removing this cell makes the puzzle have multiple solutions, put it back
        if (countSolutions(sudokuPuzzle) !== 1) {
            sudokuPuzzle[r][c] = backupValue;
        } else {
            cellsRemoved++;
            if (cellsRemoved >= 45) break; // Reached the target difficulty
        }
    }

    currentSudokuState = JSON.parse(JSON.stringify(sudokuPuzzle));
}

function createSudokuBoard() {
    const board = document.getElementById('sudoku-board');
    board.innerHTML = ''; 
    for(let r = 0; r < 9; r++) {
        for(let c = 0; c < 9; c++) {
            const cell = document.createElement('div');
            cell.classList.add('sudoku-cell');
            cell.setAttribute('id', `sudoku-${r}-${c}`);
            
            if (sudokuPuzzle[r][c] !== 0) {
                cell.innerText = sudokuPuzzle[r][c];
                cell.classList.add('fixed');
            } else {
                cell.onclick = () => selectSudokuCell(r, c);
            }
            board.appendChild(cell);
        }
    }
}

function createSudokuKeyboard() {
    const keyboard = document.getElementById('sudoku-keyboard');
    keyboard.innerHTML = ''; 
    
    // 2-row layout: 1-5 on top, 6-9 + Backspace on bottom
    const layout = [
        ['1', '2', '3', '4', '5'],
        ['6', '7', '8', '9', 'Backspace']
    ];

    layout.forEach(row => {
        const rowDiv = document.createElement('div');
        rowDiv.classList.add('keyboard-row');
        
        row.forEach(key => {
            const button = document.createElement('button');
            button.classList.add('key');
            button.setAttribute('id', `sudoku-key-${key}`);
            button.innerText = key === 'Backspace' ? '⌫' : key;
            
            if (key === 'Backspace') {
                button.classList.add('wide');
            }
            
            // Send the key value to the existing keystroke handler
            button.onclick = () => {
                handleSudokuKeyPress({ key: key });
            };
            
            rowDiv.appendChild(button);
        });
        keyboard.appendChild(rowDiv);
    });
}

function selectSudokuCell(r, c) {
    if (sudokuGameOver || sudokuPuzzle[r][c] !== 0) return;
    
    document.querySelectorAll('.sudoku-cell').forEach(el => el.classList.remove('selected'));
    sudokuSelectedCell = {r, c};
    document.getElementById(`sudoku-${r}-${c}`).classList.add('selected');
}

function handleSudokuKeyPress(e) {
    if (sudokuGameOver || !sudokuSelectedCell) return;
    const {r, c} = sudokuSelectedCell;

    if (e.key === 'Backspace' || e.key === 'Delete') {
        updateSudokuCell(r, c, 0);
    } else if (/^[1-9]$/.test(e.key)) {
        updateSudokuCell(r, c, parseInt(e.key));
    }
}

function updateSudokuCell(r, c, val) {
    currentSudokuState[r][c] = val;
    const cell = document.getElementById(`sudoku-${r}-${c}`);
    cell.innerText = val === 0 ? '' : val;
    cell.classList.remove('error'); 
    
    checkSudokuWin();
    saveSudokuProgress();
}

function checkSudokuWin() {
    let isFull = true;
    let isCorrect = true;
    
    document.querySelectorAll('.sudoku-cell').forEach(el => el.classList.remove('error'));

    for(let r = 0; r < 9; r++) {
        for(let c = 0; c < 9; c++) {
            if (currentSudokuState[r][c] === 0) {
                isFull = false;
            } else if (currentSudokuState[r][c] !== sudokuSolution[r][c]) {
                isCorrect = false;
            }
        }
    }

    if (isFull) {
        if (isCorrect) {
            showSudokuMessage("Congratulations! You solved it!");
            sudokuGameOver = true;
            document.querySelectorAll('.sudoku-cell').forEach(el => el.classList.remove('selected'));
        } else {
            showSudokuMessage("Board is full, but there are errors.");
            for(let r = 0; r < 9; r++) {
                for(let c = 0; c < 9; c++) {
                    if (currentSudokuState[r][c] !== 0 && currentSudokuState[r][c] !== sudokuSolution[r][c]) {
                        document.getElementById(`sudoku-${r}-${c}`).classList.add('error');
                    }
                }
            }
        }
    }
}

function showSudokuMessage(msg) {
    const msgDiv = document.getElementById('sudoku-message');
    msgDiv.innerText = msg;
    setTimeout(() => { 
        if (!sudokuGameOver) msgDiv.innerText = ''; 
    }, 3000);
}

function handleKeyPress(e) {
    if (document.getElementById('wordle').classList.contains('active')) {
        handleWordleKeyPress(e);
    } else if (document.getElementById('sudoku').classList.contains('active')) {
        handleSudokuKeyPress(e);
    }
}

// Start game on load
init();
