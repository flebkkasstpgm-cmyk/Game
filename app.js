// GFleth Party Game Hub - Player Mobile Application Controller (WebRTC P2P Client)
document.addEventListener('DOMContentLoaded', () => {
    // === 1. DOM ELEMENTS ===
    const screens = {
        landing: document.getElementById('screen-landing'),
        lobby: document.getElementById('screen-lobby'),
        rocket: document.getElementById('screen-controller-rocket'),
        bingo: document.getElementById('screen-controller-bingo'),
        quiz: document.getElementById('screen-controller-quiz'),
        buzz: document.getElementById('screen-controller-buzz'),
        wheel: document.getElementById('screen-controller-wheel'),
        result: document.getElementById('screen-result')
    };

    // Landing Screen Elements
    const inputNickname = document.getElementById('input-nickname');
    const inputRoomId = document.getElementById('input-room-id');
    const btnJoinLobby = document.getElementById('btn-join-lobby');
    const btnCreateLobby = document.getElementById('btn-create-lobby'); // สำหรับ showhost=true fallback

    // Lobby Screen Elements
    const btnLobbyBack = document.getElementById('btn-lobby-back');
    const lobbyStatusText = document.getElementById('lobby-status-text');
    const listPlayers = document.getElementById('list-players');
    const playerCountLabel = document.getElementById('player-count');
    const playerWelcomeTitle = document.getElementById('player-welcome-title');
    const lobbyInstruction = document.getElementById('lobby-instruction');

    // Rocket Controller Elements
    const btnTap = document.getElementById('btn-tap');
    const statSpeed = document.getElementById('stat-speed');
    const statRank = document.getElementById('stat-rank');
    const statProgress = document.getElementById('stat-progress');
    const rocketCountdown = document.getElementById('rocket-countdown');
    const rocketAnnouncement = document.getElementById('rocket-announcement');
    const overdriveBar = document.getElementById('overdrive-bar');

    // Bingo Controller Elements
    const bingoCardBoard = document.getElementById('bingo-card-board');
    const bingoDrawnBall = document.getElementById('bingo-drawn-ball');
    const bingoAnnouncement = document.getElementById('bingo-announcement');
    const bingoLastNumbersText = document.getElementById('bingo-last-numbers-text');
    const btnBingoClaim = document.getElementById('btn-bingo-claim');

    // Quiz Controller Elements
    const quizQuestionIndexLabel = document.getElementById('quiz-question-index-label');
    const quizAnnouncement = document.getElementById('quiz-announcement');
    const quizCountdown = document.getElementById('quiz-countdown');
    const quizPromptLabel = document.getElementById('quiz-prompt-label');
    const quizFeedbackLabel = document.getElementById('quiz-feedback-label');
    const quizBtns = document.querySelectorAll('.quiz-btn');

    // Fast Buzz Elements
    const btnBuzz = document.getElementById('btn-buzz');
    const buzzStateLabel = document.getElementById('buzz-state-label');
    const buzzRankBadge = document.getElementById('buzz-rank-badge');

    // Lucky Wheel Elements
    const wheelPlayerStatus = document.getElementById('wheel-player-status');
    const wheelPlayerInstruction = document.getElementById('wheel-player-instruction');
    const wheelStatusIcon = document.getElementById('wheel-status-icon');

    // Result Screen Elements
    const winnerAnnouncement = document.querySelector('#winner-announcement span');
    const leaderboardList = document.getElementById('leaderboard-list');
    const btnQuit = document.getElementById('btn-quit');

    // === 2. STATE VARIABLES ===
    let myNickname = '';
    let myPeerId = '';
    let roomCode = 'GFLETH';
    let isHost = false; // ตัวควบคุมสิทธิ์

    let peer = null;
    let hostConnection = null;
    let connections = []; // เผื่อรันโหมดโฮสต์ fallback
    
    let currentMode = 'lobby'; // หน้าควบคุมปัจจุบัน
    let gameActive = false;

    // Rocket physics
    let tapTimes = [];
    let myProgress = 0;
    let myRank = '-';

    // Bingo state
    let bingoCard = []; // 5x5 array
    let bingoMarkedCells = {}; // "row-col" -> boolean
    let hostDrawnNumbers = [];

    // Quiz state
    let quizQuestionStartTime = 0;
    let selectedQuizOption = null;

    const PEER_PREFIX = 'gfleth-rocket-';

    // Auto-fill room ID
    inputRoomId.value = 'GFLETH';

    // === 3. EVENT LISTENERS ===
    btnJoinLobby.addEventListener('click', handleJoinLobby);
    btnLobbyBack.addEventListener('click', leaveLobby);
    btnQuit.addEventListener('click', leaveLobby);

    // Rocket Tap Event
    btnTap.addEventListener('mousedown', handleTap);
    btnTap.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleTap();
    });

    // Bingo Event
    btnBingoClaim.addEventListener('click', claimBingo);

    // Quiz Event
    quizBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (selectedQuizOption) return; // ล็อคตอบตัวเลือกเดียว
            submitQuizAnswer(btn);
        });
    });

    // Buzz Event
    btnBuzz.addEventListener('mousedown', pressBuzz);
    btnBuzz.addEventListener('touchstart', (e) => {
        e.preventDefault();
        pressBuzz();
    });

    // For showhost parameter (Fallback)
    const urlParams = new URLSearchParams(window.location.search);
    const isShowHostParam = urlParams.get('showhost') === 'true';
    if (isShowHostParam) {
        btnCreateLobby.classList.remove('hidden');
        btnCreateLobby.addEventListener('click', () => {
            // พาไปหน้า host.html แทนเพื่อความเป็นระเบียบและไม่มีเซิร์ฟเวอร์
            window.location.href = 'host.html';
        });
    }

    // === 4. SCREEN SWITCHING ===
    function showScreen(screenKey) {
        currentMode = screenKey;
        Object.keys(screens).forEach(key => {
            if (key === screenKey) {
                screens[key].classList.add('active');
            } else {
                screens[key].classList.remove('active');
            }
        });
    }

    // === 5. CONNECTION LOGIC (P2P CLIENT) ===
    function handleJoinLobby() {
        myNickname = inputNickname.value.trim();
        if (!myNickname) {
            alert('กรุณากรอกชื่อเล่นของคุณก่อนเข้าร่วมปาร์ตี้ครับ!');
            return;
        }

        btnJoinLobby.disabled = true;
        btnJoinLobby.textContent = '🔌 กำลังเชื่อมต่อไปยังจอกลาง...';

        // สร้าง Peer ID แบบสุ่มของผู้เล่นเอง
        myPeerId = PEER_PREFIX + 'player-' + Math.random().toString(36).substr(2, 9);
        peer = new Peer(myPeerId, { debug: 1 });

        peer.on('open', (id) => {
            connectToHost();
        });

        peer.on('error', (err) => {
            console.error('PeerJS Client Error:', err);
            resetJoinButton('❌ เชื่อมต่อผิดพลาด ลองใหม่อีกครั้ง');
        });
    }

    function connectToHost() {
        const hostPeerId = PEER_PREFIX + roomCode;
        hostConnection = peer.connect(hostPeerId);

        hostConnection.on('open', () => {
            // ส่งแพ็คเกจลงทะเบียนชื่อเล่นเข้าห้อง
            hostConnection.send({
                type: 'JOIN',
                nickname: myNickname
            });

            playerWelcomeTitle.textContent = `กัปตัน ${myNickname}`;
            lobbyStatusText.textContent = 'พร้อมแข่ง!';
            showScreen('lobby');
            
            // เปลี่ยนชื่อเล่นในหน้าต่างๆ
            document.querySelectorAll('.my-nickname-span').forEach(el => {
                el.textContent = myNickname;
            });
        });

        hostConnection.on('data', (data) => {
            handleHostData(data);
        });

        hostConnection.on('close', () => {
            alert('การเชื่อมต่อกับจอกลาง (Host) ขาดหายไปแล้วครับ');
            location.reload();
        });

        hostConnection.on('error', (err) => {
            console.error('Host connection error:', err);
            resetJoinButton('❌ การเชื่อมต่อล้มเหลว');
        });
    }

    function resetJoinButton(msg) {
        btnJoinLobby.disabled = false;
        btnJoinLobby.textContent = '🚀 เข้าร่วมปาร์ตี้ (JOIN LOBBY)';
        alert(msg);
    }

    function handleHostData(data) {
        if (data.type === 'SYNC') {
            updatePlayersList(data.players);
        }
        else if (data.type === 'KICK') {
            alert(data.message || 'คุณถูกเตะออกจากห้องโดยแอดมิน');
            if (peer) peer.destroy();
            location.reload();
        }
        else if (data.type === 'CHANGE_GAME') {
            switchGameMode(data.game);
        }
        else if (data.type === 'INIT_STATE') {
            if (data.gameActive) {
                switchGameMode(data.game);
            }
        }
        else if (data.type === 'START_COUNTDOWN') {
            if (currentMode === 'rocket') {
                runRocketCountdown();
            }
        }
        else if (data.type === 'START_GAME') {
            if (currentMode === 'rocket') {
                startRocketController();
            }
        }
        else if (data.type === 'TIMER_TICK') {
            if (currentMode === 'rocket') {
                rocketCountdown.textContent = formatTime(data.timeLeft);
            }
        }
        else if (data.type === 'UPDATE_PROGRESS') {
            if (currentMode === 'rocket') {
                updateRocketStandings(data.players);
            }
        }
        else if (data.type === 'GAME_OVER') {
            gameActive = false;
            if (currentMode === 'rocket') {
                btnTap.disabled = true;
                rocketAnnouncement.textContent = '🏁 สิ้นสุดการแข่งขัน!';
            }
        }
        // Bingo events
        else if (data.type === 'BINGO_START') {
            initBingoCardController();
        }
        else if (data.type === 'BINGO_DRAW') {
            handleBingoNumberDraw(data.number, data.letter, data.history);
        }
        else if (data.type === 'BINGO_WINNER_APPROVED') {
            // จุดพลุหากเราเป็นคนชนะ
            if (data.winnerId === myPeerId) {
                triggerMobileConfetti();
                triggerDeviceVibrate(200);
            }
            bingoAnnouncement.textContent = `🎉 แอดมินยืนยันผู้ชนะ: ${data.winnerName}`;
        }
        else if (data.type === 'BINGO_REJECTED') {
            btnBingoClaim.disabled = false;
            btnBingoClaim.textContent = '🏆 BINGO! (กดส่งเคลมใหม่)';
            alert('❌ แอดมินตรวจสอบกระดานแล้วบิงโกไม่ตรงกับเลขที่สุ่ม กรุณาตรวจใหม่อีกครั้ง');
        }
        // Quiz events
        else if (data.type === 'QUIZ_QUESTION') {
            handleQuizQuestion(data.questionIndex, data.totalQuestions);
        }
        else if (data.type === 'QUIZ_TICK') {
            quizCountdown.textContent = data.timeLeft;
        }
        else if (data.type === 'QUIZ_RESULT') {
            handleQuizResult(data.isCorrect, data.correctOption, data.points);
        }
        // Buzz events
        else if (data.type === 'BUZZ_RELEASE') {
            btnBuzz.disabled = false;
            buzzStateLabel.textContent = '🚨 กดเลย! แย่งสัญญาณ! 🚨';
        }
        else if (data.type === 'BUZZ_RESET') {
            btnBuzz.disabled = true;
            buzzStateLabel.textContent = 'รอมุมปล่อยสัญญาณจากจอกลาง...';
            buzzRankBadge.textContent = '-';
        }
        // Wheel events
        else if (data.type === 'WHEEL_START') {
            showScreen('wheel');
            wheelPlayerStatus.textContent = 'ร่วมลุ้นรางวัล!';
            wheelPlayerStatus.style.color = '#fff';
            wheelPlayerInstruction.textContent = 'รายชื่อของคุณแสดงบนวงล้อที่จอกลางแล้ว รอลุ้นหมุนเสี่ยงทาย...';
            wheelStatusIcon.textContent = '🎡';
        }
        else if (data.type === 'WHEEL_WINNER') {
            if (data.winnerId === myPeerId) {
                triggerMobileConfetti();
                triggerDeviceVibrate([100, 50, 100, 50, 200]);
                wheelPlayerStatus.textContent = '🎉 คุณคือผู้ชนะ! 🎁';
                wheelPlayerStatus.style.color = 'var(--neon-gold)';
                wheelPlayerInstruction.textContent = `ยินดีด้วยกับคุณ ${data.winnerName}! แอดมินสุ่มวงล้อได้ชื่อคุณเป็นผู้ได้รับรางวัลประจำเวที!`;
                wheelStatusIcon.textContent = '👑';
            } else {
                wheelPlayerStatus.textContent = 'สุ่มวงล้อเสร็จสิ้น';
                wheelPlayerInstruction.textContent = `ผู้ได้รับรางวัลโชคดีคือ คุณ ${data.winnerName} ครับ`;
            }
        }
        else if (data.type === 'WHEEL_CLOSE_MODAL') {
            wheelPlayerStatus.textContent = 'ร่วมลุ้นของรางวัลรอบถัดไป...';
            wheelPlayerInstruction.textContent = 'กำลังรอแอดมินสุ่มวงล้อประจำรางวัลรอบใหม่';
            wheelStatusIcon.textContent = '🎡';
        }
        // Suite global results
        else if (data.type === 'SUITE_RESULTS') {
            showSuiteResults(data.leaderboard, data.winnerName);
        }
        else if (data.type === 'SUITE_RESET') {
            showScreen('lobby');
            lobbyInstruction.textContent = 'แอดมินล้างหน้าสรุปผลเรียบร้อย รอลุยโหมดเกมใหม่...';
        }
    }

    function updatePlayersList(players) {
        listPlayers.innerHTML = '';
        const playerIds = Object.keys(players);
        playerCountLabel.textContent = playerIds.length;

        playerIds.forEach(id => {
            const player = players[id];
            const li = document.createElement('li');
            li.innerHTML = `
                <div class="player-item-name">
                    <span>👤</span>
                    <span>${escapeHTML(player.nickname)}</span>
                </div>
                <div class="ready-badge">${player.score || 0} pts</div>
            `;
            listPlayers.appendChild(li);
        });
    }

    function switchGameMode(gameMode) {
        gameActive = false;
        if (gameMode === 'rocket') {
            showScreen('rocket');
            btnTap.disabled = true;
            rocketAnnouncement.textContent = 'เตรียมตัวให้พร้อม...';
            rocketCountdown.textContent = '5';
            overdriveBar.style.width = '0%';
            myProgress = 0;
            statProgress.textContent = '0';
            statRank.textContent = '# -';
            statSpeed.textContent = '0 km/h';
        } else if (gameMode === 'bingo') {
            showScreen('bingo');
            bingoAnnouncement.textContent = 'แอดมินกำลังเตรียมกระดานบิงโก...';
            bingoDrawnBall.textContent = '-';
            btnBingoClaim.disabled = true;
        } else if (gameMode === 'quiz') {
            showScreen('quiz');
            quizQuestionIndexLabel.textContent = '-';
            quizAnnouncement.textContent = 'เตรียมลุยช่วงตอบคำถาม...';
            quizCountdown.textContent = '15';
            quizPromptLabel.textContent = 'โจทย์จะแสดงที่หน้าจอใหญ่แอดมิน';
            quizFeedbackLabel.textContent = 'เตรียมตัวรอกดตอบตัวเลือกสี่สีด้านล่าง';
            quizBtns.forEach(btn => {
                btn.disabled = true;
                btn.classList.remove('selected');
            });
            selectedQuizOption = null;
        } else if (gameMode === 'buzz') {
            showScreen('buzz');
            btnBuzz.disabled = true;
            buzzStateLabel.textContent = 'รอมุมปล่อยสัญญาณจากจอกลาง...';
            buzzRankBadge.textContent = '-';
        } else if (gameMode === 'wheel') {
            showScreen('wheel');
            wheelPlayerStatus.textContent = 'ร่วมลุ้นรางวัล!';
            wheelPlayerInstruction.textContent = 'ชื่อของคุณอยู่บนวงล้อแล้ว รอลุ้นหมุนสุ่ม...';
        } else if (gameMode === 'lobby') {
            showScreen('lobby');
            lobbyInstruction.textContent = 'กลับสู่ห้องคอยหลักแล้ว รอลุยโหมดถัดไป...';
        }
    }

    // === 6. GAME 1: ROCKET RACING PLAYER LOGIC ===
    function runRocketCountdown() {
        rocketAnnouncement.textContent = 'เตรียมตัวออกตัว!';
        triggerDeviceVibrate(80);
    }

    function startRocketController() {
        gameActive = true;
        btnTap.disabled = false;
        rocketAnnouncement.textContent = 'เคาะรัวนิ้วพุ่งจรวดไปเล้ยยย! ⚡🔥';
    }

    function handleTap() {
        if (!gameActive || currentMode !== 'rocket') return;

        myProgress++;
        statProgress.textContent = myProgress;

        const now = Date.now();
        tapTimes.push(now);

        // คำนวณความเร็วการเคาะใน 1 วินาทีที่ผ่านมา (km/h)
        tapTimes = tapTimes.filter(t => now - t < 1000);
        const tapCount = tapTimes.length;
        const currentSpeed = Math.round(tapCount * 22.5); // สเกลตัวคูณความเร็ว
        statSpeed.innerHTML = `${currentSpeed} <small>km/h</small>`;

        // อัพเดตแถบ Overdrive (0-100%)
        const overdrivePct = Math.min(100, tapCount * 10);
        overdriveBar.style.width = `${overdrivePct}%`;

        // สั่นกระตุ้นมือถือเล็กน้อย
        triggerDeviceVibrate(25);

        // ส่งข้อมูลระยะทางกลับไปยังโฮสต์
        if (hostConnection && hostConnection.open) {
            hostConnection.send({
                type: 'TAP',
                progress: myProgress
            });
        }
    }

    function updateRocketStandings(players) {
        const sorted = Object.keys(players).sort((a, b) => players[b].progress - players[a].progress);
        const rank = sorted.indexOf(myPeerId) + 1;
        myRank = rank > 0 ? `#${rank}` : '# -';
        statRank.textContent = myRank;
    }

    // === 7. GAME 2: BINGO PARTY PLAYER LOGIC ===
    function initBingoCardController() {
        bingoCard = [];
        bingoMarkedCells = {};
        hostDrawnNumbers = [];
        btnBingoClaim.disabled = true;
        btnBingoClaim.textContent = '🏆 BINGO! (ยังไม่ตรงเงื่อนไข)';
        bingoAnnouncement.textContent = 'บอร์ดบิงโกสุ่มการ์ดสำเร็จ แตะเลขเมื่อออกเพื่อสลักบอร์ด';

        // สร้างการ์ดบิงโก 5x5
        // B: 1-15, I: 16-30, N: 31-45, G: 46-60, O: 61-75
        const ranges = [
            { min: 1, max: 15 },   // B
            { min: 16, max: 30 },  // I
            { min: 31, max: 45 },  // N (สุ่ม 4 ตัว ช่องกลาง FREE)
            { min: 46, max: 60 },  // G
            { min: 61, max: 75 }   // O
        ];

        // สร้างคอลัมน์สุ่ม
        const columns = [];
        for (let col = 0; col < 5; col++) {
            const range = ranges[col];
            const availableNums = [];
            for (let n = range.min; n <= range.max; n++) availableNums.push(n);
            
            const selectedNums = [];
            for (let row = 0; row < 5; row++) {
                // สำหรับคอลัมน์ N แถวกลาง (ดัชนี 2) เป็นช่อง FREE
                if (col === 2 && row === 2) {
                    selectedNums.push('FREE');
                    continue;
                }
                const randIdx = Math.floor(Math.random() * availableNums.length);
                selectedNums.push(availableNums.splice(randIdx, 1)[0]);
            }
            columns.push(selectedNums);
        }

        // แปลงคอลัมน์เป็น แถว 5x5
        for (let r = 0; row = 0, r < 5; r++) {
            const rowData = [];
            for (let c = 0; c < 5; c++) {
                rowData.push(columns[c][r]);
            }
            bingoCard.push(rowData);
        }

        // วาดกระดาน HTML
        bingoCardBoard.innerHTML = '';
        const headers = ['B', 'I', 'N', 'G', 'O'];
        headers.forEach(h => {
            const cell = document.createElement('div');
            cell.className = `bingo-header-cell ${h}`;
            cell.textContent = h;
            bingoCardBoard.appendChild(cell);
        });

        for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 5; c++) {
                const cell = document.createElement('div');
                const val = bingoCard[r][c];

                if (val === 'FREE') {
                    cell.className = 'bingo-cell free-space marked';
                    cell.textContent = 'FREE';
                    bingoMarkedCells[`${r}-${c}`] = true;
                } else {
                    cell.className = 'bingo-cell';
                    cell.textContent = val;
                    
                    // ผูก Event แตะสลักบอร์ดบิงโก
                    cell.addEventListener('click', () => {
                        toggleMarkCell(r, c, cell);
                    });
                }
                bingoCardBoard.appendChild(cell);
            }
        }
    }

    function toggleMarkCell(r, c, domElement) {
        const val = bingoCard[r][c];
        const cellKey = `${r}-${c}`;

        // แตะสลักเลขได้ต่อเมื่อ เลขนี้เคยถูกสุ่มออกจริงจากโฮสต์แล้ว
        if (!hostDrawnNumbers.includes(val)) {
            alert(`ตัวเลข ${val} นี้ยังไม่ออกจอกลางหลักเลยครับ!`);
            return;
        }

        if (bingoMarkedCells[cellKey]) {
            delete bingoMarkedCells[cellKey];
            domElement.classList.remove('marked');
        } else {
            bingoMarkedCells[cellKey] = true;
            domElement.classList.add('marked');
            triggerDeviceVibrate(30);
        }

        checkBingoStatus();
    }

    function handleBingoNumberDraw(num, letter, history) {
        hostDrawnNumbers = history;
        bingoDrawnBall.textContent = `${letter}-${num}`;
        bingoDrawnBall.className = `game-timer ${letter}`;
        bingoAnnouncement.textContent = `เลขล่าสุดที่ออก: ${letter} ${num}`;

        // ไฮไลท์ข้อความประวัติ
        const historyText = history.slice(-5).reverse().join(', ');
        bingoLastNumbersText.textContent = historyText;

        checkBingoStatus();
    }

    function checkBingoStatus() {
        // อัลกอริทึมเช็คบิงโก (แนวตั้ง 5 แถว, แนวนอน 5 แถว, ทแยง 2 แถว)
        let isBingo = false;

        // 1. แนวนอน
        for (let r = 0; r < 5; r++) {
            if (bingoMarkedCells[`${r}-0`] && bingoMarkedCells[`${r}-1`] && 
                bingoMarkedCells[`${r}-2`] && bingoMarkedCells[`${r}-3`] && 
                bingoMarkedCells[`${r}-4`]) {
                isBingo = true;
            }
        }

        // 2. แนวตั้ง
        for (let c = 0; c < 5; c++) {
            if (bingoMarkedCells[`0-${c}`] && bingoMarkedCells[`1-${c}`] && 
                bingoMarkedCells[`2-${c}`] && bingoMarkedCells[`3-${c}`] && 
                bingoMarkedCells[`4-${c}`]) {
                isBingo = true;
            }
        }

        // 3. ทแยงมุมหลัก
        if (bingoMarkedCells[`0-0`] && bingoMarkedCells[`1-1`] && 
            bingoMarkedCells[`2-2`] && bingoMarkedCells[`3-3`] && 
            bingoMarkedCells[`4-4`]) {
            isBingo = true;
        }

        // 4. ทแยงมุมรอง
        if (bingoMarkedCells[`0-4`] && bingoMarkedCells[`1-3`] && 
            bingoMarkedCells[`2-2`] && bingoMarkedCells[`3-1`] && 
            bingoMarkedCells[`4-0`]) {
            isBingo = true;
        }

        if (isBingo) {
            btnBingoClaim.disabled = false;
            btnBingoClaim.textContent = '🏆 BINGO! (กดส่งตรวจความถูกต้อง)';
            btnBingoClaim.style.animation = 'pulse 1s infinite alternate';
        } else {
            btnBingoClaim.disabled = true;
            btnBingoClaim.textContent = '🏆 BINGO! (ยังไม่ตรงเงื่อนไข)';
            btnBingoClaim.style.animation = 'none';
        }
    }

    function claimBingo() {
        if (btnBingoClaim.disabled) return;
        btnBingoClaim.disabled = true;
        btnBingoClaim.textContent = '⏳ กำลังส่งตรวจสอบ...';

        if (hostConnection && hostConnection.open) {
            hostConnection.send({
                type: 'CLAIM_BINGO',
                card: bingoCard
            });
        }
    }

    // === 8. GAME 3: QUIZ CHALLENGE PLAYER LOGIC ===
    function handleQuizQuestion(qIndex, total) {
        selectedQuizOption = null;
        quizQuestionStartTime = Date.now();
        
        quizQuestionIndexLabel.textContent = `${qIndex + 1}/${total}`;
        quizAnnouncement.textContent = 'กรุณากดตอบข้อที่คุณคิดว่าถูก!';
        quizCountdown.textContent = '15';
        quizPromptLabel.textContent = `แตะสีช้อยส์ที่เลือกด่วน! (ข้อ ${qIndex + 1})`;
        quizFeedbackLabel.textContent = 'ความไวในการตอบคือโบนัสคะแนน';

        // ปลดล็อคปุ่มตอบ
        quizBtns.forEach(btn => {
            btn.disabled = false;
            btn.classList.remove('selected');
            btn.style.opacity = '1';
        });
    }

    function submitQuizAnswer(btnElement) {
        if (selectedQuizOption) return;

        const opt = btnElement.getAttribute('data-option');
        selectedQuizOption = opt;

        // คำนวณเวลาที่ใช้ตอบเป็นวินาที
        const timeSpent = (Date.now() - quizQuestionStartTime) / 1000;
        
        // ไฮไลท์ปุ่มที่ถูกคลิก
        quizBtns.forEach(btn => {
            if (btn !== btnElement) {
                btn.style.opacity = '0.3';
            } else {
                btn.classList.add('selected');
            }
        });

        // ส่งข้อความไปหาโฮสต์
        if (hostConnection && hostConnection.open) {
            hostConnection.send({
                type: 'QUIZ_ANSWER',
                option: opt,
                timeSpent: timeSpent
            });
        }

        quizAnnouncement.textContent = 'ส่งคำตอบแล้ว รอลุ้นผลเฉลย...';
        triggerDeviceVibrate(40);
    }

    function handleQuizResult(isCorrect, correctOption, points) {
        quizBtns.forEach(btn => {
            btn.disabled = true;
        });

        if (isCorrect) {
            triggerMobileConfetti();
            triggerDeviceVibrate([60, 40, 60]);
            quizAnnouncement.textContent = `🎉 ถูกต้อง! รับ +${points} คะแนน`;
            quizPromptLabel.textContent = `ยอดเยี่ยม! ตอบได้ถูกต้องรวดเร็ว`;
        } else {
            triggerDeviceVibrate(150);
            quizAnnouncement.textContent = `❌ ผิด! ข้อที่ถูกคือ ${correctOption}`;
            quizPromptLabel.textContent = `พยายามอีกครั้งในคำถามข้อถัดไป`;
        }
        quizFeedbackLabel.textContent = `คำตอบของคุณคือ ${selectedQuizOption || 'ยังไม่ตอบ'} (ข้อถูกคือ ${correctOption})`;
    }

    // === 9. GAME 4: FAST BUZZ! PLAYER LOGIC ===
    function pressBuzz() {
        if (btnBuzz.disabled) return;
        btnBuzz.disabled = true;
        
        buzzStateLabel.textContent = '⚡ ส่งสัญญาณไปที่เวทีแล้ว! ⚡';
        triggerDeviceVibrate(150);

        if (hostConnection && hostConnection.open) {
            hostConnection.send({
                type: 'BUZZ_PRESS'
            });
        }
    }

    // === 10. GLOBAL RESULT SUITE SCOREBOARD ===
    function showSuiteResults(leaderboard, winnerName) {
        winnerAnnouncement.textContent = winnerName;
        leaderboardList.innerHTML = '';

        leaderboard.forEach((player, index) => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span class="leaderboard-rank">#${index + 1}</span>
                <span class="leaderboard-name">${escapeHTML(player.nickname)}</span>
                <span class="leaderboard-score">${player.score} คะแนนสะสม</span>
            `;
            leaderboardList.appendChild(li);
        });

        showScreen('result');
    }

    function leaveLobby() {
        if (confirm('คุณแน่ใจว่าต้องการออกจากการปาร์ตี้ห้องนี้ใช่ไหมครับ?')) {
            if (peer) peer.destroy();
            location.reload();
        }
    }

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
        );
    }

    // === 11. DEVICE API EFFECTS ===
    function triggerDeviceVibrate(pattern) {
        if (navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    }

    function triggerMobileConfetti() {
        confetti({
            particleCount: 80,
            spread: 60,
            origin: { y: 0.8 }
        });
    }
});
