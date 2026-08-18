// GFleth Party Game Hub - Host Spectator Application Controller (WebRTC P2P Serverless)
document.addEventListener('DOMContentLoaded', () => {
    // === 1. DOM ELEMENTS ===
    const screens = {
        lobby: document.getElementById('screen-lobby'),
        rocket: document.getElementById('screen-game-rocket'),
        bingo: document.getElementById('screen-game-bingo'),
        quiz: document.getElementById('screen-game-quiz'),
        buzz: document.getElementById('screen-game-buzz'),
        wheel: document.getElementById('screen-game-wheel'),
        result: document.getElementById('screen-result')
    };

    // Lobby Screen Elements
    const textRoomId = document.getElementById('text-room-id');
    const btnCopyLink = document.getElementById('btn-copy-link');
    const listPlayers = document.getElementById('list-players');
    const playerCountLabel = document.getElementById('player-count');
    const btnStartGame = document.getElementById('btn-start-game');
    const lobbyStatusText = document.getElementById('lobby-status-text');
    const gameSelectCards = document.querySelectorAll('.game-select-card');

    // Rocket Racing Elements
    const rocketCountdown = document.getElementById('rocket-countdown');
    const rocketAnnouncement = document.getElementById('rocket-announcement');
    const rocketCanvas = document.getElementById('game-canvas');
    const rocketCtx = rocketCanvas.getContext('2d');
    const rocketLeaderboard = document.getElementById('rocket-leaderboard-list');

    // Bingo Party Elements
    const btnBingoDraw = document.getElementById('btn-bingo-draw');
    const btnBingoAuto = document.getElementById('btn-bingo-auto');
    const bingoBallDisplay = document.getElementById('bingo-ball-display');
    const bingoBallPlaceholder = document.getElementById('bingo-ball-placeholder');
    const bingoDrawnCount = document.getElementById('bingo-drawn-count');
    const bingoDrawnGrid = document.getElementById('bingo-drawn-grid');
    const bingoClaimList = document.getElementById('bingo-claim-list');
    const bingoWinnerCount = document.getElementById('bingo-winner-count');
    const bingoAnnouncement = document.getElementById('bingo-announcement');

    // Quiz Challenge Elements
    const quizQuestionNum = document.getElementById('quiz-question-num');
    const quizTimer = document.getElementById('quiz-timer');
    const quizQuestionText = document.getElementById('quiz-question-text');
    const quizQuestionDesc = document.getElementById('quiz-question-desc');
    const quizAnsweredCount = document.getElementById('quiz-answered-count');
    const quizTotalPlayers = document.getElementById('quiz-total-players');
    const btnQuizReveal = document.getElementById('btn-quiz-reveal');
    const btnQuizNext = document.getElementById('btn-quiz-next');
    const btnQuizEnd = document.getElementById('btn-quiz-end');

    // Fast Buzz Elements
    const buzzAnnouncement = document.getElementById('buzz-announcement');
    const buzzWinnerName = document.getElementById('buzz-winner-name');
    const buzzWinnerTime = document.getElementById('buzz-winner-time');
    const buzzQueueOl = document.getElementById('buzz-queue-ol');
    const btnBuzzReset = document.getElementById('btn-buzz-reset');
    const btnBuzzScorePlus = document.getElementById('btn-buzz-score-plus');
    const btnBuzzScoreMinus = document.getElementById('btn-buzz-score-minus');
    const buzzTimerText = document.getElementById('buzz-timer-text');

    // Lucky Wheel Elements
    const wheelWinnerModal = document.getElementById('wheel-winner-modal');
    const wheelWinnerLabel = document.getElementById('wheel-winner-label');
    const btnWheelWinnerClose = document.getElementById('btn-wheel-winner-close');
    const wheelPlayerCount = document.getElementById('wheel-player-count');
    const btnWheelSpin = document.getElementById('btn-wheel-spin');
    const wheelCanvas = document.getElementById('wheel-canvas');
    const wheelCtx = wheelCanvas.getContext('2d');
    const wheelAnnouncement = document.getElementById('wheel-announcement');

    // Result Screen Elements
    const winnerAnnouncement = document.querySelector('#winner-announcement span');
    const leaderboardList = document.getElementById('leaderboard-list');
    const btnRestartGame = document.getElementById('btn-restart-game');
    const btnQuit = document.getElementById('btn-quit');

    // === 2. STATE VARIABLES ===
    const STATIC_ROOM_CODE = 'GFLETH';
    const PEER_PREFIX = 'gfleth-rocket-';
    
    let myPeerId = PEER_PREFIX + STATIC_ROOM_CODE;
    let peer = null;
    let connections = [];
    let players = {}; // peerId -> { nickname, progress, ready, score, answers: {}, scores: {} }
    
    let activeGameMode = 'rocket'; // 'rocket', 'bingo', 'quiz', 'buzz', 'wheel'
    let gameActive = false;
    let gameTimer = 180;
    
    // Quiz Questions Pool
    const QUIZ_QUESTIONS = [
        { q: "ถ้าชาร์จแบตเตอรี่โทรศัพท์มือถือไว้ที่ 99% เป็นเวลา 1 ชั่วโมง ไฟจะวิ่งไปไหน?", a: ["วิ่งหนีออกนอกแบต", "กลายเป็นกระแสคาร์บอน", "ชาร์จสะสมเกินขีดจำกัด", "ระบบจะตัดกระแสไฟเพื่อความปลอดภัย"], c: 3, desc: "ระบบชิปควบคุมประจุไฟสมัยใหม่จะทำการตัดไฟเพื่อป้องกันความร้อนสูงสะสม" },
        { q: "สีของดวงอาทิตย์หากมองจากชั้นบรรยากาศอวกาศที่แท้จริงคือสีใด?", a: ["เหลืองทองส้ม", "แดงเข้มกัมมันตรังสี", "ขาวบริสุทธิ์", "ขาวแกมน้ำเงินอ่อน"], c: 2, desc: "ในอวกาศไม่มีโมเลกุลอากาศคอยสะท้อนหักเหแสงดวงอาทิตย์ดวงอาทิตย์จึงส่องสว่างเป็นสีขาวสนิท" },
        { q: "วันปีใหม่สากล (1 มกราคม) เป็นวันที่โลกโคจรอยู่จุดใดเมื่อเทียบกับระยะทางดวงอาทิตย์?", a: ["อยู่ระยะใกล้ดวงอาทิตย์ที่สุด", "อยู่ระยะไกลดวงอาทิตย์ที่สุด", "อยู่ตำแหน่งศูนย์สูตรสมดุลพอดี", "ไม่มีความเกี่ยวข้องกันทางดาราศาสตร์"], c: 0, desc: "ในเดือนมกราคม โลกของเราจะโคจรเข้าใกล้ดวงอาทิตย์ที่สุดในรอบปี (Perihelion) แปลกแต่จริง!" },
        { q: "สัตว์ชนิดใดไม่มีสมอง และ ไม่มีหัวใจ แต่รอดชีวิตมาได้หลายล้านปี?", a: ["ดาวทะเล", "แมงกะพรุน", "ปลิงทะเลกึ่งโครงร่าง", "ฟองน้ำท่อแก้ว"], c: 1, desc: "แมงกะพรุนใช้เครือข่ายร่างแหประสาทส่งกระแสกระตุ้นผ่านทางผิวเซลล์กล้ามเนื้อโดยตรงโดยไม่ต้องมีสมองส่วนกลาง" },
        { q: "ในการประเมินผลการทำงานปีนี้ เจ้านายอยากให้พนักงานทำสิ่งใดมากที่สุด?", a: ["รัวเคาะปล่อยจรวดชนะแอดมิน", "บิงโกฉลองรับของรางวัลใหญ่", "ตอบคำถามรวดเร็วและตลก", "ทำงานร่วมกันอย่างมีพลังและสนุกสนานไปด้วยกัน"], c: 3, desc: "การร่วมสนุก สร้างความสุขและสามัคคีคือของขวัญที่ดีที่สุดสำหรับปาร์ตี้ของทีมงานนรินทร์!" }
    ];
    let currentQuizIndex = 0;
    let quizQuestionTimer = null;
    let quizAnsCount = 0;
    let quizAnswersReceived = {}; // peerId -> optionIndex

    // Bingo Game Variables
    let bingoDrawnNumbers = [];
    let bingoAutoInterval = null;
    let bingoClaims = []; // Array of { peerId, nickname, time }

    // Fast Buzz Game Variables
    let buzzQueue = []; // Array of { peerId, nickname, delta }
    let firstBuzzTime = null;

    // Lucky Wheel Variables
    let wheelNames = [];
    let wheelRotation = 0;
    let wheelSpeed = 0;
    let isWheelSpinning = false;
    let wheelWinnerId = null;
    let wheelAnimationFrame = null;

    // Rocket Racing Canvas variables
    let animationFrameId = null;
    let stars = [];
    let particles = [];
    let screenShakeIntensity = 0;
    let gameCountdownInterval = null;
    let gameTimerInterval = null;
    let gameSyncInterval = null;

    // === 3. INITIALIZATION ===
    initHost();

    // === 4. EVENT LISTENERS ===
    btnStartGame.addEventListener('click', startGame);
    btnCopyLink.addEventListener('click', copyInviteLink);
    btnRestartGame.addEventListener('click', restartGameSuite);
    btnQuit.addEventListener('click', quitLobby);

    // Setup Game Mode selection listeners
    gameSelectCards.forEach(card => {
        card.addEventListener('click', () => {
            if (gameActive) return;
            gameSelectCards.forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            activeGameMode = card.getAttribute('data-game');
            broadcastState({
                type: 'CHANGE_GAME',
                game: activeGameMode
            });
        });
    });

    // Bingo Events
    btnBingoDraw.addEventListener('click', drawBingoNumber);
    btnBingoAuto.addEventListener('click', toggleBingoAuto);

    // Quiz Events
    btnQuizReveal.addEventListener('click', revealQuizAnswer);
    btnQuizNext.addEventListener('click', nextQuizQuestion);
    btnQuizEnd.addEventListener('click', endQuizGame);

    // Buzz Events
    btnBuzzReset.addEventListener('click', resetBuzzGame);
    btnBuzzScorePlus.addEventListener('click', () => adjustBuzzWinnerScore(1));
    btnBuzzScoreMinus.addEventListener('click', () => adjustBuzzWinnerScore(-1));

    // Wheel Events
    btnWheelSpin.addEventListener('click', spinLuckyWheel);
    btnWheelWinnerClose.addEventListener('click', () => {
        wheelWinnerModal.classList.remove('active');
        broadcastState({ type: 'WHEEL_CLOSE_MODAL' });
    });

    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('beforeunload', () => {
        if (peer) peer.destroy();
    });

    // Back to Lobby / Control Panel Events
    document.querySelectorAll('.btn-back-to-lobby').forEach(btn => {
        btn.addEventListener('click', backToLobby);
    });
    
    const btnResultBackLobby = document.getElementById('btn-result-back-lobby');
    if (btnResultBackLobby) {
        btnResultBackLobby.addEventListener('click', backToLobby);
    }

    // === 5. UTILITY FUNCTIONS ===
    function showScreen(screenKey) {
        Object.keys(screens).forEach(key => {
            if (key === screenKey) {
                screens[key].classList.add('active');
            } else {
                screens[key].classList.remove('active');
            }
        });
        
        if (screenKey === 'rocket') {
            setTimeout(() => {
                resizeCanvas();
                startGraphicsLoop();
            }, 100);
        } else {
            stopGraphicsLoop();
        }

        if (screenKey === 'wheel') {
            setTimeout(() => {
                resizeCanvas();
                drawWheel(0);
            }, 100);
        }
    }

    function copyInviteLink() {
        const currentPath = window.location.pathname;
        const basePath = currentPath.substring(0, currentPath.lastIndexOf('/')) + '/index.html';
        const inviteUrl = `${window.location.origin}${basePath}?room=${STATIC_ROOM_CODE}`;
        navigator.clipboard.writeText(inviteUrl).then(() => {
            alert('คัดลอกลิงก์คำเชิญเรียบร้อยแล้ว!');
        }).catch(err => {
            console.error('Failed to copy: ', err);
        });
    }

    function updateLobbyUI() {
        textRoomId.textContent = STATIC_ROOM_CODE;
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
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span class="ready-badge">${player.score || 0} pts</span>
                    <button class="btn-kick-player" data-id="${id}" style="background: transparent; border: none; color: #ef4444; cursor: pointer; font-size: 0.85rem; font-weight: bold; padding: 2px 4px;" title="เตะผู้เล่นคนนี้ออก">❌</button>
                </div>
            `;
            listPlayers.appendChild(li);
        });

        // ผูก Listener สำหรับปุ่มเตะคนออก
        document.querySelectorAll('.btn-kick-player').forEach(btn => {
            btn.addEventListener('click', () => {
                const playerId = btn.getAttribute('data-id');
                kickPlayer(playerId);
            });
        });
    }

    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
        );
    }

    function generateQRCode() {
        const container = document.getElementById('qrcode');
        container.innerHTML = '';
        const currentPath = window.location.pathname;
        const basePath = currentPath.substring(0, currentPath.lastIndexOf('/')) + '/index.html';
        const inviteUrl = `${window.location.origin}${basePath}?room=${STATIC_ROOM_CODE}`;
        new QRCode(container, {
            text: inviteUrl,
            width: 130,
            height: 130,
            colorDark: "#050814",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M
        });
    }

    function kickPlayer(playerId) {
        const player = players[playerId];
        if (!player) return;

        if (confirm(`คุณต้องการเตะผู้เล่น "${player.nickname}" ออกจากห้องใช่หรือไม่?`)) {
            const conn = connections.find(c => c.peer === playerId);
            if (conn) {
                conn.send({
                    type: 'KICK',
                    message: 'คุณถูกเตะออกจากห้องโดยแอดมิน'
                });
                setTimeout(() => {
                    conn.close();
                }, 500);
            }

            delete players[playerId];
            connections = connections.filter(c => c.peer !== playerId);

            broadcastState({ type: 'SYNC', players: players });
            updateLobbyUI();
        }
    }

    function backToLobby() {
        if (confirm('คุณต้องการยกเลิกการแข่งขันปัจจุบันและกลับสู่ศูนย์ควบคุมหลักหรือไม่?')) {
            gameActive = false;
            
            // ล้างการทำงานย่อย
            clearInterval(gameCountdownInterval);
            clearInterval(gameTimerInterval);
            clearInterval(gameSyncInterval);
            if (quizQuestionTimer) clearInterval(quizQuestionTimer);
            if (bingoAutoInterval) {
                clearInterval(bingoAutoInterval);
                bingoAutoInterval = null;
                btnBingoAuto.textContent = 'AUTO';
                btnBingoAuto.classList.remove('btn-primary');
                btnBingoAuto.classList.add('btn-accent');
            }
            if (wheelAnimationFrame) cancelAnimationFrame(wheelAnimationFrame);
            stopGraphicsLoop();

            // ส่งข้อมูล Broadcast ไปแจ้งผู้เล่นทุกคน
            broadcastState({
                type: 'CHANGE_GAME',
                game: 'lobby'
            });

            // กลับหน้าล็อบบี้
            showScreen('lobby');
            updateLobbyUI();
        }
    }

    // Adjust canvas size
    function resizeCanvas() {
        if (activeGameMode === 'rocket') {
            const rect = rocketCanvas.getBoundingClientRect();
            rocketCanvas.width = rect.width * (window.devicePixelRatio || 1);
            rocketCanvas.height = rect.height * (window.devicePixelRatio || 1);
            rocketCtx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
            initStars();
        } else if (activeGameMode === 'wheel') {
            const rect = wheelCanvas.getBoundingClientRect();
            wheelCanvas.width = rect.width * (window.devicePixelRatio || 1);
            wheelCanvas.height = rect.height * (window.devicePixelRatio || 1);
            wheelCtx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
        }
    }

    // === 6. NETWORK LOGIC (P2P SERVER) ===
    function initHost() {
        lobbyStatusText.textContent = 'กำลังเปิดห้อง...';
        peer = new Peer(myPeerId, { debug: 1 });

        peer.on('open', (id) => {
            lobbyStatusText.textContent = 'ออนไลน์ (จอกลางหลัก)';
            updateLobbyUI();
            generateQRCode();
        });

        peer.on('error', (err) => {
            console.error('PeerJS Error:', err);
            lobbyStatusText.textContent = 'เชื่อมต่อล้มเหลว';
            if (err.type === 'id-taken') {
                alert('รหัสห้องนี้ถูกเปิดใช้งานอยู่แล้ว หรือเซสชันเดิมกำลังถูกรีเซ็ตในระบบ P2P กรุณารอสักครู่แล้วลองอีกครั้ง');
            } else {
                alert('เกิดข้อผิดพลาดในการเชื่อมต่อ P2P: ' + err.message);
            }
        });

        peer.on('connection', (conn) => {
            conn.on('open', () => {
                connections.push(conn);
                conn.on('data', (data) => {
                    handleIncomingMessage(conn.peer, data);
                });
                
                // ส่งสถานะปัจจุบันของเกมไปให้ผู้เข้าร่วมที่จอยใหม่ทันที
                conn.send({
                    type: 'INIT_STATE',
                    game: activeGameMode,
                    gameActive: gameActive
                });
            });
            conn.on('close', () => { handlePlayerDisconnect(conn.peer); });
            conn.on('error', (err) => { handlePlayerDisconnect(conn.peer); });
        });
    }

    function handleIncomingMessage(senderPeerId, data) {
        if (data.type === 'JOIN') {
            // ถ้ารายชื่อเต็ม 120 คน
            if (Object.keys(players).length >= 120 && !players[senderPeerId]) {
                const conn = connections.find(c => c.peer === senderPeerId);
                if (conn) conn.send({ type: 'KICK', message: 'ห้องแข่งขันเต็ม 120 คนแล้วครับ' });
                return;
            }

            if (!players[senderPeerId]) {
                players[senderPeerId] = {
                    nickname: data.nickname,
                    progress: 0,
                    score: 0,
                    ready: true,
                    bingoCard: null,
                    scores: { rocket: 0, quiz: 0, buzz: 0, bingo: 0 }
                };
            }
            broadcastState({ type: 'SYNC', players: players });
            updateLobbyUI();
        } 
        else if (data.type === 'TAP') {
            if (!gameActive || activeGameMode !== 'rocket') return;
            if (players[senderPeerId]) {
                players[senderPeerId].progress = data.progress;
                createJetSparks(senderPeerId, 3);
                updateRocketLeaderboard();
            }
        }
        else if (data.type === 'CLAIM_BINGO') {
            if (!gameActive || activeGameMode !== 'bingo') return;
            // เช็คว่าเคยเคลมไปหรือยัง
            if (!bingoClaims.some(c => c.peerId === senderPeerId)) {
                bingoClaims.push({
                    peerId: senderPeerId,
                    nickname: players[senderPeerId].nickname,
                    time: Date.now(),
                    card: data.card
                });
                updateBingoClaimsUI();
            }
        }
        else if (data.type === 'QUIZ_ANSWER') {
            if (!gameActive || activeGameMode !== 'quiz') return;
            if (!quizAnswersReceived[senderPeerId]) {
                quizAnswersReceived[senderPeerId] = data.option;
                // บันทึกเวลาที่ใช้ตอบ
                players[senderPeerId].quizTimeSpent = data.timeSpent;
                quizAnsCount++;
                updateQuizStatusUI();
            }
        }
        else if (data.type === 'BUZZ_PRESS') {
            if (!gameActive || activeGameMode !== 'buzz') return;
            if (!buzzQueue.some(b => b.peerId === senderPeerId)) {
                const now = Date.now();
                if (buzzQueue.length === 0) {
                    firstBuzzTime = now;
                    const delta = 0;
                    buzzQueue.push({ peerId: senderPeerId, nickname: players[senderPeerId].nickname, delta: delta });
                    handleFirstBuzz(senderPeerId);
                } else {
                    const delta = now - firstBuzzTime;
                    buzzQueue.push({ peerId: senderPeerId, nickname: players[senderPeerId].nickname, delta: delta });
                }
                updateBuzzQueueUI();
                
                // แจ้งอันดับผู้เล่นฝั่งมือถือ
                const conn = connections.find(c => c.peer === senderPeerId);
                if (conn) {
                    conn.send({
                        type: 'BUZZ_RANK',
                        rank: buzzQueue.length
                    });
                }
            }
        }
    }

    function handlePlayerDisconnect(peerId) {
        if (players[peerId]) {
            delete players[peerId];
            connections = connections.filter(c => c.peer !== peerId);
            broadcastState({ type: 'SYNC', players: players });
            updateLobbyUI();
        }
    }

    function broadcastState(data) {
        connections.forEach(conn => {
            if (conn.open) conn.send(data);
        });
    }

    // === 7. GENERAL GAME LAUNCH ROUTER ===
    function startGame() {
        if (Object.keys(players).length === 0) {
            alert('ต้องมีผู้เล่นเข้าร่วมอย่างน้อย 1 คนเพื่อเริ่มเกมครับเจ้านาย!');
            return;
        }

        gameActive = true;
        
        if (activeGameMode === 'rocket') {
            showScreen('rocket');
            startRocketCountdown();
        } else if (activeGameMode === 'bingo') {
            showScreen('bingo');
            startBingoGame();
        } else if (activeGameMode === 'quiz') {
            showScreen('quiz');
            startQuizGame();
        } else if (activeGameMode === 'buzz') {
            showScreen('buzz');
            startBuzzGame();
        } else if (activeGameMode === 'wheel') {
            showScreen('wheel');
            startWheelGame();
        }
    }

    // === 8. ROCKET RACING MODE GAME LOGIC ===
    function startRocketCountdown() {
        broadcastState({ type: 'START_COUNTDOWN' });
        rocketAnnouncement.textContent = 'นักบินสแตนด์บาย... กำลังเชื่อมต่อกระแสพลังงาน';
        
        // รีเซ็ตระยะทางผู้เล่นใหม่
        Object.keys(players).forEach(id => {
            players[id].progress = 0;
        });

        let count = 5;
        rocketCountdown.textContent = count;

        gameCountdownInterval = setInterval(() => {
            count--;
            if (count > 0) {
                rocketCountdown.textContent = count;
                rocketAnnouncement.textContent = `ระดมไอพ่นแกนพลังงาน... ${count}`;
            } else if (count === 0) {
                rocketCountdown.textContent = 'IGNITION!';
                rocketAnnouncement.textContent = 'บีบกำลังเร่งจรวดรัวมือได้! ⚡🚀';
                
                broadcastState({ type: 'START_GAME' });
                startRocketGamePlay();
            } else {
                clearInterval(gameCountdownInterval);
                rocketCountdown.textContent = '';
            }
        }, 1000);
    }

    function startRocketGamePlay() {
        gameTimer = 180; // 3 mins
        rocketCountdown.textContent = formatTime(gameTimer);

        gameTimerInterval = setInterval(() => {
            gameTimer--;
            if (gameTimer >= 0) {
                rocketCountdown.textContent = formatTime(gameTimer);
                broadcastState({
                    type: 'TIMER_TICK',
                    timeLeft: gameTimer
                });
                updateRocketLeaderboard();
            } else {
                clearInterval(gameTimerInterval);
                clearInterval(gameSyncInterval);
                endRocketGame();
            }
        }, 1000);

        // Sync Tick Rate (4Hz for 120 Players Optimization)
        gameSyncInterval = setInterval(() => {
            if (!gameActive || activeGameMode !== 'rocket') {
                clearInterval(gameSyncInterval);
                return;
            }
            broadcastState({
                type: 'UPDATE_PROGRESS',
                players: players
            });
        }, 250);
    }

    function updateRocketLeaderboard() {
        rocketLeaderboard.innerHTML = '';
        const sorted = Object.keys(players).map(id => {
            return { id, nickname: players[id].nickname, progress: players[id].progress };
        }).sort((a, b) => b.progress - a.progress);

        sorted.forEach((player, index) => {
            const li = document.createElement('li');
            const rankClass = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : '';
            if (rankClass) li.classList.add(rankClass);
            li.innerHTML = `
                <span>#${index + 1} ${escapeHTML(player.nickname)}</span>
                <span style="color: var(--accent); font-weight: bold;">${Math.round(player.progress)} เคาะ</span>
            `;
            rocketLeaderboard.appendChild(li);
        });
    }

    function endRocketGame() {
        gameActive = false;
        
        const sorted = Object.keys(players).map(id => {
            return { id, nickname: players[id].nickname, progress: players[id].progress };
        }).sort((a, b) => b.progress - a.progress);

        // แจกคะแนนรวม (ที่ 1 ได้ +15 คะแนน, ที่ 2 ได้ +12, ที่ 3 ได้ +10, ที่เหลือร่วมเล่นได้ +5)
        sorted.forEach((p, index) => {
            let pScore = 5;
            if (index === 0) pScore = 15;
            else if (index === 1) pScore = 12;
            else if (index === 2) pScore = 10;
            
            players[p.id].scores.rocket += pScore;
            players[p.id].score += pScore;
        });

        const winnerName = sorted.length > 0 ? sorted[0].nickname : 'ไม่มี';
        
        broadcastState({
            type: 'GAME_OVER',
            leaderboard: sorted,
            winnerName: winnerName
        });

        // จุดพลุฉลอง
        triggerConfetti();

        // ส่งข้อมูลไปหน้าสรุปผล
        showSuiteLeaderboard(winnerName);
    }

    // === 9. BINGO PARTY MODE GAME LOGIC ===
    function startBingoGame() {
        bingoDrawnNumbers = [];
        bingoClaims = [];
        bingoAnnouncement.textContent = 'แอดมินเริ่มสุ่มจับเลขกระดาษบิงโก!';
        bingoDrawnCount.textContent = '0 ตัวออกแล้ว';
        bingoWinnerCount.textContent = '0';
        bingoClaimList.innerHTML = '';
        bingoBallDisplay.style.display = 'none';
        bingoBallPlaceholder.style.display = 'block';

        // สร้างตารางเลข 1-75 เปล่า
        bingoDrawnGrid.innerHTML = '';
        for (let i = 1; i <= 75; i++) {
            const cell = document.createElement('div');
            cell.id = `bingo-cell-${i}`;
            cell.className = 'drawn-num-cell';
            cell.textContent = i;
            bingoDrawnGrid.appendChild(cell);
        }

        // แจ้งฝั่งมือถือผู้เล่นว่า เริ่มบิงโกแล้ว (พวกมือถือจะสุ่มการ์ดขึ้นมาเอง)
        broadcastState({
            type: 'BINGO_START'
        });
    }

    function drawBingoNumber() {
        if (bingoDrawnNumbers.length >= 75) {
            alert('ออกลูกบอลครบทั้งหมด 75 ตัวเลขแล้วครับ!');
            return;
        }

        let num;
        do {
            num = Math.floor(Math.random() * 75) + 1;
        } while (bingoDrawnNumbers.includes(num));

        bingoDrawnNumbers.push(num);
        
        // ระบุตัวอักษรประกอบ B I N G O
        let letter = '';
        if (num <= 15) letter = 'B';
        else if (num <= 30) letter = 'I';
        else if (num <= 45) letter = 'N';
        else if (num <= 60) letter = 'G';
        else letter = 'O';

        // อัพเดตกระดานโฮสต์
        bingoBallPlaceholder.style.display = 'none';
        bingoBallDisplay.style.display = 'flex';
        bingoBallDisplay.className = `big-ball-display`;
        bingoBallDisplay.querySelector('.ball-letter').className = `ball-letter ${letter}`;
        bingoBallDisplay.querySelector('.ball-letter').textContent = letter;
        bingoBallDisplay.querySelector('.ball-number').textContent = num;
        
        // เสียงสังเคราะห์จับลูกบอลสั้นๆ
        playSynthBeep(440, 0.1);

        // ไฮไลท์เลขบนตาราง
        const gridCell = document.getElementById(`bingo-cell-${num}`);
        if (gridCell) gridCell.classList.add('active');

        bingoDrawnCount.textContent = `${bingoDrawnNumbers.length} ตัวออกแล้ว`;

        // ส่งคำสั่ง Broadcast ให้ผู้เล่นตรวจสอบการ์ด
        broadcastState({
            type: 'BINGO_DRAW',
            number: num,
            letter: letter,
            history: bingoDrawnNumbers
        });
    }

    function toggleBingoAuto() {
        if (bingoAutoInterval) {
            clearInterval(bingoAutoInterval);
            bingoAutoInterval = null;
            btnBingoAuto.textContent = 'AUTO';
            btnBingoAuto.classList.remove('btn-primary');
            btnBingoAuto.classList.add('btn-accent');
        } else {
            btnBingoAuto.textContent = 'STOP';
            btnBingoAuto.classList.remove('btn-accent');
            btnBingoAuto.classList.add('btn-primary');
            drawBingoNumber();
            bingoAutoInterval = setInterval(drawBingoNumber, 4000); // หมุนทุก 4 วินาที
        }
    }

    function updateBingoClaimsUI() {
        bingoClaimList.innerHTML = '';
        bingoWinnerCount.textContent = bingoClaims.length;

        bingoClaims.forEach((claim, idx) => {
            const li = document.createElement('li');
            li.style.display = 'flex';
            li.style.justifyContent = 'space-between';
            li.style.alignItems = 'center';
            li.style.padding = '8px 10px';
            li.style.background = 'rgba(255,255,255,0.03)';
            li.style.border = '1px solid rgba(255,255,255,0.05)';
            li.style.borderRadius = '8px';
            li.style.marginBottom = '6px';

            li.innerHTML = `
                <div>
                    <strong>${idx + 1}. ${escapeHTML(claim.nickname)}</strong>
                    <span style="font-size:0.75rem; color:var(--text-muted); margin-left:8px;">รอยืนยัน...</span>
                </div>
                <div style="display:flex; gap:6px;">
                    <button class="btn btn-primary btn-check-bingo" data-peer="${claim.peerId}" style="padding:4px 10px; font-size:0.75rem; box-shadow:none;">อนุมัติ</button>
                    <button class="btn btn-secondary btn-reject-bingo" data-peer="${claim.peerId}" style="padding:4px 10px; font-size:0.75rem; box-shadow:none; background:#ef4444;">โมฆะ</button>
                </div>
            `;
            bingoClaimList.appendChild(li);
        });

        // ผูก Listener สำหรับปุ่ม อนุมัติ / โมฆะ บิงโก
        document.querySelectorAll('.btn-check-bingo').forEach(btn => {
            btn.addEventListener('click', () => {
                const peerId = btn.getAttribute('data-peer');
                approveBingoWinner(peerId);
            });
        });

        document.querySelectorAll('.btn-reject-bingo').forEach(btn => {
            btn.addEventListener('click', () => {
                const peerId = btn.getAttribute('data-peer');
                rejectBingoClaim(peerId);
            });
        });
    }

    function approveBingoWinner(peerId) {
        // แอดมินตรวจสอบแล้วอนุมัติเป็นผู้ชนะบิงโก
        if (bingoAutoInterval) toggleBingoAuto(); // หยุด Auto สปินก่อน

        const winner = players[peerId];
        if (winner) {
            winner.scores.bingo += 20; // บิงโกบอร์ดแรกได้ +20 คะแนนสะสมรวม
            winner.score += 20;

            broadcastState({
                type: 'BINGO_WINNER_APPROVED',
                winnerId: peerId,
                winnerName: winner.nickname
            });

            triggerConfetti();
            alert(`🎉 ขอแสดงความยินดีกับคุณ ${winner.nickname} ผู้ชนะบิงโกอย่างเป็นทางการ! ได้รับ +20 คะแนนสะสม`);
            
            // จบเกมบิงโก พาเข้าตารางสรุป
            gameActive = false;
            showSuiteLeaderboard(winner.nickname);
        }
    }

    function rejectBingoClaim(peerId) {
        // ลบออกจากรายการเคลม
        bingoClaims = bingoClaims.filter(c => c.peerId !== peerId);
        updateBingoClaimsUI();
        
        // แจ้งเตือนผู้เล่นคนนั้นว่าเคลมไม่ผ่าน
        const conn = connections.find(c => c.peer === peerId);
        if (conn) {
            conn.send({
                type: 'BINGO_REJECTED'
            });
        }
    }

    // === 10. QUIZ CHALLENGE MODE GAME LOGIC ===
    function startQuizGame() {
        currentQuizIndex = 0;
        quizAnswersReceived = {};
        quizAnsCount = 0;
        
        // รีเซ็ตการตอบโจทย์
        Object.keys(players).forEach(id => {
            players[id].quizAnswer = null;
        });

        sendQuizQuestion(currentQuizIndex);
    }

    function sendQuizQuestion(index) {
        if (index >= QUIZ_QUESTIONS.length) {
            endQuizGame();
            return;
        }

        gameActive = true;
        quizAnswersReceived = {};
        quizAnsCount = 0;
        
        const q = QUIZ_QUESTIONS[index];
        
        // อัพเดต UI จอกลาง
        quizQuestionNum.textContent = `คำถามข้อที่ ${index + 1}/${QUIZ_QUESTIONS.length}`;
        quizQuestionText.textContent = q.q;
        quizQuestionDesc.textContent = "เตรียมเลือกตัวเลือกบนจอมือถือของคุณด่วน...";
        
        // อัพเดตข้อความบนช้อยส์
        for (let i = 0; i < 4; i++) {
            const card = document.getElementById(`option-card-${i}`);
            const textSpan = document.getElementById(`option-text-${i}`);
            card.className = `quiz-option-card option-${getOptionLetter(i)}`;
            textSpan.textContent = q.a[i];
        }

        // รีเซ็ตแถบสถิติโหวต
        for (let i = 0; i < 4; i++) {
            document.getElementById(`quiz-bar-${i}`).style.height = '0%';
        }

        // อัพเดตผู้เข้าตอบ
        updateQuizStatusUI();

        // Broadcast คำถามให้ผู้เล่นมือถือ
        broadcastState({
            type: 'QUIZ_QUESTION',
            questionIndex: index,
            totalQuestions: QUIZ_QUESTIONS.length
        });

        // ตัวนับเวลา 15 วินาที
        let timeLeft = 15;
        quizTimer.textContent = timeLeft;
        
        if (quizQuestionTimer) clearInterval(quizQuestionTimer);

        quizQuestionTimer = setInterval(() => {
            timeLeft--;
            quizTimer.textContent = timeLeft;
            
            // Broadcast เวลายิงตรงไปยังมือถือผู้เล่น
            broadcastState({
                type: 'QUIZ_TICK',
                timeLeft: timeLeft
            });

            if (timeLeft <= 0) {
                clearInterval(quizQuestionTimer);
                revealQuizAnswer(); // เฉลยทันทีเมื่อเวลาหมด
            }
        }, 1000);
    }

    function revealQuizAnswer() {
        if (quizQuestionTimer) clearInterval(quizQuestionTimer);

        const q = QUIZ_QUESTIONS[currentQuizIndex];
        const correctIndex = q.c;

        // อัพเดตสถิติโหวตจริง
        const votes = [0, 0, 0, 0];
        const totalVotes = Object.keys(quizAnswersReceived).length || 1;

        Object.keys(quizAnswersReceived).forEach(id => {
            const ansOpt = quizAnswersReceived[id]; // 'A', 'B', 'C', 'D'
            const optIdx = getOptionIndex(ansOpt);
            if (optIdx >= 0 && optIdx < 4) votes[optIdx]++;
        });

        // ขยับกราฟ
        for (let i = 0; i < 4; i++) {
            const pct = (votes[i] / totalVotes) * 100;
            document.getElementById(`quiz-bar-${i}`).style.height = `${pct}%`;
        }

        // แสดงสีเขียวบนข้อเฉลยที่ถูกต้องของจอกลาง
        for (let i = 0; i < 4; i++) {
            const card = document.getElementById(`option-card-${i}`);
            if (i === correctIndex) {
                card.classList.add('correct');
            } else {
                card.classList.add('incorrect');
            }
        }

        quizQuestionDesc.textContent = `💡 เฉลย: ${q.desc}`;

        // ตรวจสอบและให้คะแนนผู้เล่นมือถือ
        Object.keys(players).forEach(id => {
            const answer = quizAnswersReceived[id];
            const isCorrect = (answer === getOptionLetter(correctIndex));
            
            let ptsEarned = 0;
            if (isCorrect) {
                // คำนวณคะแนนตามความเร็วการกดตอบ (ฐาน 10 คะแนน + โบนัสความเร็ว 0-5)
                const timeSpent = players[id].quizTimeSpent || 15;
                const speedBonus = Math.max(0, Math.round((15 - timeSpent) / 3));
                ptsEarned = 10 + speedBonus;
                
                players[id].scores.quiz += ptsEarned;
                players[id].score += ptsEarned;
            }

            // ส่งข้อมูลสรุปกลับไปหน้าจอมือถือผู้เล่นตัวรายคน
            const conn = connections.find(c => c.peer === id);
            if (conn) {
                conn.send({
                    type: 'QUIZ_RESULT',
                    isCorrect: isCorrect,
                    points: ptsEarned,
                    correctOption: getOptionLetter(correctIndex)
                });
            }
        });

        // เปลี่ยนเสียงไซเรนสั้นๆ บ่งบอกเวลาหมด
        playSynthBeep(330, 0.15);
    }

    function nextQuizQuestion() {
        currentQuizIndex++;
        if (currentQuizIndex < QUIZ_QUESTIONS.length) {
            sendQuizQuestion(currentQuizIndex);
        } else {
            endQuizGame();
        }
    }

    function endQuizGame() {
        gameActive = false;
        if (quizQuestionTimer) clearInterval(quizQuestionTimer);
        
        // ค้นหาผู้ตอบถูกมากสุดในเกม Quiz เพื่อส่งเอฟเฟกต์ Confetti
        const sorted = Object.keys(players).map(id => {
            return { nickname: players[id].nickname, score: players[id].scores.quiz };
        }).sort((a, b) => b.score - a.score);

        const winnerName = sorted.length > 0 ? sorted[0].nickname : 'ไม่มี';
        triggerConfetti();

        showSuiteLeaderboard(winnerName);
    }

    function updateQuizStatusUI() {
        const total = Object.keys(players).length;
        quizAnsweredCount.textContent = quizAnsCount;
        quizTotalPlayers.textContent = total;
    }

    function getOptionLetter(idx) {
        return ['A', 'B', 'C', 'D'][idx] || '';
    }

    function getOptionIndex(letter) {
        return ['A', 'B', 'C', 'D'].indexOf(letter);
    }

    // === 11. FAST BUZZ! MODE GAME LOGIC ===
    function startBuzzGame() {
        buzzQueue = [];
        firstBuzzTime = null;
        buzzAnnouncement.textContent = 'แอดมินกำลังรอสัญญาณ... เตรียมรอกดปุ่มสีแดงยักษ์!';
        buzzWinnerName.textContent = 'รอกดปุ่ม...';
        buzzWinnerTime.textContent = 'ความต่างเวลา: - ms';
        buzzQueueOl.innerHTML = '';
        buzzTimerText.textContent = 'STANDBY';

        // ปล่อยปุ่มสัญญาณหลัง 2-5 วินาทีสุ่ม
        const delay = 2000 + Math.random() * 3000;
        setTimeout(() => {
            if (activeGameMode !== 'buzz' || gameActive === false) return;
            buzzAnnouncement.textContent = '🚨 สัญญาณปล่อยแล้ว! แย่งกันกดด่วน! 🚨';
            buzzTimerText.textContent = 'GO!';
            playSynthBeep(880, 0.2); // เสียงสัญญาณเริ่ม
            
            // Broadcast ปล่อยปุ่มไฟเขียว
            broadcastState({
                type: 'BUZZ_RELEASE'
            });
        }, delay);
    }

    function handleFirstBuzz(peerId) {
        const player = players[peerId];
        if (player) {
            buzzWinnerName.textContent = player.nickname;
            buzzWinnerTime.textContent = 'ความต่างเวลา: 0 ms (คนแรก!)';
            
            // สั่นและเสียงเด่น
            playSynthBeep(600, 0.4);

            // แจ้งโฮสต์ให้เพิ่มคะแนนได้
            triggerConfetti();
        }
    }

    function updateBuzzQueueUI() {
        buzzQueueOl.innerHTML = '';
        buzzQueue.forEach((buzz, idx) => {
            if (idx === 0) return; // ข้ามคนแรก เพราะโชว์ด้านบนใหญ่แล้ว
            const li = document.createElement('li');
            li.innerHTML = `
                <span>#${idx + 1} <strong>${escapeHTML(buzz.nickname)}</strong></span>
                <span style="color:var(--text-muted); float:right;">+${buzz.delta} ms</span>
            `;
            buzzQueueOl.appendChild(li);
        });
    }

    function adjustBuzzWinnerScore(amount) {
        if (buzzQueue.length === 0) return;
        const winnerId = buzzQueue[0].peerId;
        const winner = players[winnerId];
        if (winner) {
            winner.scores.buzz = Math.max(0, winner.scores.buzz + amount);
            winner.score = Math.max(0, winner.score + amount);
            
            alert(`อัปเดตคะแนนของ ${winner.nickname} สำเร็จ (ได้รับ ${amount > 0 ? '+' : ''}${amount} คะแนน)`);
            updateLobbyUI();
            
            // จบเกม Buzz
            gameActive = false;
            showSuiteLeaderboard(winner.nickname);
        }
    }

    function resetBuzzGame() {
        startBuzzGame();
        broadcastState({
            type: 'BUZZ_RESET'
        });
    }

    // === 12. LUCKY WHEEL MODE GAME LOGIC ===
    function startWheelGame() {
        wheelWinnerModal.classList.remove('active');
        wheelAnnouncement.textContent = 'แอดมินสุ่มลุ้นรายชื่อผู้โชคดี';
        wheelWinnerId = null;
        isWheelSpinning = false;
        
        const playerIds = Object.keys(players);
        wheelPlayerCount.textContent = playerIds.length;
        
        drawWheel(0);
        
        broadcastState({
            type: 'WHEEL_START'
        });
    }

    function drawWheel(angle = 0) {
        const playerIds = Object.keys(players);
        const count = playerIds.length;
        
        const w = wheelCanvas.width / (window.devicePixelRatio || 1);
        const h = wheelCanvas.height / (window.devicePixelRatio || 1);
        const cx = w / 2;
        const cy = h / 2;
        const r = Math.min(cx, cy) - 20;

        wheelCtx.clearRect(0, 0, w, h);

        if (count === 0) {
            wheelCtx.fillStyle = 'rgba(255,255,255,0.2)';
            wheelCtx.font = '16px "Chakra Petch"';
            wheelCtx.textAlign = 'center';
            wheelCtx.fillText('รอผู้เล่นจอยล็อบบี้เพื่อสร้างวงล้อ...', cx, cy);
            return;
        }

        const arc = (Math.PI * 2) / count;

        playerIds.forEach((id, i) => {
            const currentAngle = angle + (i * arc);
            
            // วาดชิ้นส่วนวงล้อ
            wheelCtx.beginPath();
            wheelCtx.moveTo(cx, cy);
            wheelCtx.arc(cx, cy, r, currentAngle, currentAngle + arc);
            wheelCtx.closePath();
            
            // สลับสี
            const colors = ['#ff5e36', '#0088ff', '#ffbd59', '#22c55e', '#9d4edd', '#ff007f'];
            wheelCtx.fillStyle = colors[i % colors.length];
            wheelCtx.fill();
            wheelCtx.strokeStyle = 'rgba(5, 8, 20, 0.4)';
            wheelCtx.lineWidth = 2;
            wheelCtx.stroke();

            // วาดชื่อ
            wheelCtx.save();
            wheelCtx.translate(cx, cy);
            wheelCtx.rotate(currentAngle + (arc / 2));
            wheelCtx.textAlign = 'right';
            wheelCtx.fillStyle = (i % colors.length === 2) ? '#000' : '#fff'; // สีเหลืองใช้ข้อความสีดำ
            wheelCtx.font = 'bold 11px "Chakra Petch"';
            
            const name = players[id].nickname;
            const truncateName = name.length > 8 ? name.substring(0, 7) + '..' : name;
            wheelCtx.fillText(truncateName, r - 15, 4);
            wheelCtx.restore();
        });

        // วาดจุดกึ่งกลางวงล้อ
        wheelCtx.beginPath();
        wheelCtx.arc(cx, cy, 18, 0, Math.PI * 2);
        wheelCtx.fillStyle = '#ffffff';
        wheelCtx.fill();
        wheelCtx.lineWidth = 3;
        wheelCtx.strokeStyle = '#050814';
        wheelCtx.stroke();
    }

    function spinLuckyWheel() {
        if (isWheelSpinning) return;
        
        const playerIds = Object.keys(players);
        const count = playerIds.length;
        if (count === 0) return;

        isWheelSpinning = true;
        wheelWinnerModal.classList.remove('active');
        wheelAnnouncement.textContent = '🎡 วงล้อกำลังหมุนด้วยแรงฉุดเหนี่ยวนำ... 🎡';

        // กำหนดความเร็วและเวลาสุ่ม
        wheelSpeed = 0.4 + Math.random() * 0.3; // มุมต่อเฟรม
        const friction = 0.985; // ค่อยๆ ช้าลง
        let currentAngle = wheelRotation;

        function animateSpin() {
            wheelSpeed *= friction;
            currentAngle += wheelSpeed;

            drawWheel(currentAngle);

            if (wheelSpeed > 0.002) {
                wheelAnimationFrame = requestAnimationFrame(animateSpin);
            } else {
                isWheelSpinning = false;
                wheelRotation = currentAngle % (Math.PI * 2);
                
                // คำนวณหาผู้ชนะ (ลูกศรชี้อยู่ข้างบนสุด คือมุม -Math.PI/2 หรือ 270 องศา)
                const arc = (Math.PI * 2) / count;
                // คำนวณดัชนีของชิ้นส่วนที่ชี้ขึ้น
                const normalizedAngle = (Math.PI * 1.5 - wheelRotation + Math.PI * 4) % (Math.PI * 2);
                const winnerIndex = Math.floor(normalizedAngle / arc) % count;
                
                wheelWinnerId = playerIds[winnerIndex];
                const winner = players[wheelWinnerId];

                if (winner) {
                    // ส่งเอฟเฟกต์จุดพลุ
                    triggerConfetti();
                    
                    // แสดงป๊อปอัพผู้ชนะ
                    wheelWinnerLabel.textContent = winner.nickname;
                    wheelWinnerModal.classList.add('active');
                    wheelAnnouncement.textContent = `🎉 ผู้ได้รับรางวัลโชคดีคือ:คุณ ${winner.nickname}! 🎉`;

                    // แจ้งผู้ชนะทางโทรศัพท์สั่นและฉลอง
                    broadcastState({
                        type: 'WHEEL_WINNER',
                        winnerId: wheelWinnerId,
                        winnerName: winner.nickname
                    });
                }
            }
        }

        animateSpin();
    }

    // === 13. GLOBAL RESULT SUITE SCOREBOARD ===
    function showSuiteLeaderboard(winnerName) {
        // อัปเดตรายชื่อและคะแนนสะสมรวมจากทุกเกม
        leaderboardList.innerHTML = '';
        winnerAnnouncement.textContent = winnerName;

        const sorted = Object.keys(players).map(id => {
            return {
                id,
                nickname: players[id].nickname,
                score: players[id].score || 0
            };
        }).sort((a, b) => b.score - a.score);

        sorted.forEach((player, index) => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span class="leaderboard-rank">#${index + 1}</span>
                <span class="leaderboard-name">${escapeHTML(player.nickname)}</span>
                <span class="leaderboard-score">${player.score} คะแนนสะสม</span>
            `;
            leaderboardList.appendChild(li);
        });

        // แจ้งทุกคนว่าสรุปผลแล้ว
        broadcastState({
            type: 'SUITE_RESULTS',
            leaderboard: sorted,
            winnerName: winnerName
        });

        showScreen('result');
    }

    function restartGameSuite() {
        // รีเซ็ตคะแนนเฉพาะของจรวด, ตอบคำถาม ฯลฯ แต่คะแนนสะสมยังคงอยู่
        Object.keys(players).forEach(id => {
            players[id].progress = 0;
            // ล้างการตอบคำถาม
            players[id].quizAnswer = null;
        });

        gameActive = false;
        
        broadcastState({
            type: 'SUITE_RESET',
            players: players
        });

        showScreen('lobby');
        updateLobbyUI();
    }

    function quitLobby() {
        if (peer) {
            peer.destroy();
            peer = null;
        }
        connections = [];
        players = {};
        gameActive = false;
        
        // เคลียร์ Interval ทั้งหมด
        clearInterval(gameCountdownInterval);
        clearInterval(gameTimerInterval);
        clearInterval(gameSyncInterval);
        if (quizQuestionTimer) clearInterval(quizQuestionTimer);
        if (bingoAutoInterval) clearInterval(bingoAutoInterval);
        if (wheelAnimationFrame) cancelAnimationFrame(wheelAnimationFrame);

        location.reload();
    }

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    // === 14. CANVAS GAME GRAPHICS LOOP (Rocket Racing) ===
    function startGraphicsLoop() {
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        initStars();
        particles = [];
        
        function renderLoop() {
            updatePhysics();
            drawRocketCanvas();
            animationFrameId = requestAnimationFrame(renderLoop);
        }
        animationFrameId = requestAnimationFrame(renderLoop);
    }

    function stopGraphicsLoop() {
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }
    }

    function initStars() {
        stars = [];
        const w = rocketCanvas.width / (window.devicePixelRatio || 1);
        const h = rocketCanvas.height / (window.devicePixelRatio || 1);
        for (let i = 0; i < 120; i++) {
            stars.push({
                x: Math.random() * w,
                y: Math.random() * h,
                size: 0.5 + Math.random() * 2,
                speed: 1 + Math.random() * 3
            });
        }
    }

    function updatePhysics() {
        let averageSpeedCoeff = 1.0;
        if (gameActive && activeGameMode === 'rocket') {
            const totalProgress = Object.keys(players).reduce((sum, id) => sum + players[id].progress, 0);
            const activeCount = Object.keys(players).length || 1;
            averageSpeedCoeff = 1.0 + (totalProgress / activeCount) * 0.15;
        }

        const w = rocketCanvas.width / (window.devicePixelRatio || 1);
        const h = rocketCanvas.height / (window.devicePixelRatio || 1);

        stars.forEach(star => {
            star.x -= star.speed * averageSpeedCoeff;
            if (star.x < 0) {
                star.x = w;
                star.y = Math.random() * h;
            }
        });

        particles.forEach((p, idx) => {
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;
            p.size *= 0.95;
            if (p.alpha <= 0 || p.size <= 0.2) {
                particles.splice(idx, 1);
            }
        });

        if (screenShakeIntensity > 0) {
            screenShakeIntensity *= 0.9;
            if (screenShakeIntensity < 0.2) screenShakeIntensity = 0;
        }
    }

    function createJetSparks(playerPeerId, count = 3) {
        if (!gameActive || activeGameMode !== 'rocket') return;
        const playerIds = Object.keys(players);
        const index = playerIds.indexOf(playerPeerId);
        if (index === -1) return;

        const w = rocketCanvas.width / (window.devicePixelRatio || 1);
        const h = rocketCanvas.height / (window.devicePixelRatio || 1);

        let centerY = 0;
        if (playerIds.length <= 8) {
            const laneHeight = h / playerIds.length;
            centerY = (index * laneHeight) + (laneHeight / 2) + 8;
        } else {
            const maxRows = 12;
            const padding = 20;
            const rowHeight = (h - padding * 2) / maxRows;
            centerY = padding + (index % maxRows) * rowHeight + (index * 7 % 10 - 5);
        }

        const player = players[playerPeerId];
        const progressVal = player ? player.progress : 0;
        const leftBoundary = 40;
        const rightBoundary = w - 60;
        const maxProgress = Math.max(...playerIds.map(id => players[id].progress), 1);
        const progressRatio = progressVal / maxProgress;
        const currentX = leftBoundary + progressRatio * (rightBoundary - leftBoundary);

        for (let i = 0; i < count; i++) {
            particles.push({
                x: currentX - 18,
                y: centerY + (Math.random() * 6 - 3),
                vx: -(2 + Math.random() * 4),
                vy: Math.random() * 2 - 1,
                size: 2 + Math.random() * 4,
                alpha: 1.0,
                decay: 0.05 + Math.random() * 0.05,
                color: 'rgba(255, 94, 54, '
            });
        }

        // เพิ่มการสั่นหน้าจอเล็กน้อยเมื่อมีการเคาะ
        screenShakeIntensity = Math.min(6, screenShakeIntensity + 0.6);
    }

    function drawRocketCanvas() {
        const w = rocketCanvas.width / (window.devicePixelRatio || 1);
        const h = rocketCanvas.height / (window.devicePixelRatio || 1);

        rocketCtx.save();
        if (screenShakeIntensity > 0) {
            const dx = (Math.random() - 0.5) * screenShakeIntensity;
            const dy = (Math.random() - 0.5) * screenShakeIntensity;
            rocketCtx.translate(dx, dy);
        }

        // พื้นหลังสีอวกาศมืด
        rocketCtx.fillStyle = '#03050c';
        rocketCtx.fillRect(0, 0, w, h);

        // วาดเส้นตารางตู้เกมแบบ Cyberpunk
        rocketCtx.strokeStyle = 'rgba(0, 240, 255, 0.03)';
        rocketCtx.lineWidth = 1;
        const gridSize = 40;
        for (let x = 0; x < w; x += gridSize) {
            rocketCtx.beginPath();
            rocketCtx.moveTo(x, 0);
            rocketCtx.lineTo(x, h);
            rocketCtx.stroke();
        }
        for (let y = 0; y < h; y += gridSize) {
            rocketCtx.beginPath();
            rocketCtx.moveTo(0, y);
            rocketCtx.lineTo(w, y);
            rocketCtx.stroke();
        }

        // วาดดวงดาววิ่งเคลื่อนไหว
        stars.forEach(star => {
            rocketCtx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.8, star.speed * 0.15)})`;
            rocketCtx.lineWidth = star.size;
            rocketCtx.beginPath();
            rocketCtx.moveTo(star.x, star.y);
            rocketCtx.lineTo(star.x + star.speed * 2.5, star.y);
            rocketCtx.stroke();
        });

        const playerIds = Object.keys(players);
        if (playerIds.length === 0) {
            rocketCtx.restore();
            return;
        }

        const isSwarmMode = playerIds.length > 8;

        // วาดเส้นชัยและเส้นเลน
        if (!isSwarmMode) {
            const laneHeight = h / playerIds.length;
            rocketCtx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
            rocketCtx.lineWidth = 1.5;
            for (let i = 1; i < playerIds.length; i++) {
                rocketCtx.beginPath();
                rocketCtx.moveTo(0, i * laneHeight);
                rocketCtx.lineTo(w, i * laneHeight);
                rocketCtx.stroke();
            }
        }

        // วาดอนุภาคไฟท้ายไอพ่น
        particles.forEach(p => {
            rocketCtx.fillStyle = p.color + p.alpha + ')';
            rocketCtx.beginPath();
            rocketCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            rocketCtx.fill();
        });

        const leftBoundary = 40;
        const rightBoundary = w - 60;
        const maxProgress = Math.max(...playerIds.map(id => players[id].progress), 1);
        const sortedRanks = playerIds.slice().sort((a, b) => players[b].progress - players[a].progress);

        // วาดจรวดผู้เล่นแต่ละคน
        playerIds.forEach((id, index) => {
            const player = players[id];
            
            let centerY = 0;
            if (!isSwarmMode) {
                const laneHeight = h / playerIds.length;
                centerY = (index * laneHeight) + (laneHeight / 2) + 8;
            } else {
                const maxRows = 12;
                const padding = 20;
                const rowHeight = (h - padding * 2) / maxRows;
                centerY = padding + (index % maxRows) * rowHeight + (index * 7 % 10 - 5);
            }

            const progressRatio = player.progress / maxProgress;
            const currentX = leftBoundary + progressRatio * (rightBoundary - leftBoundary);
            
            let scaleCoeff = 1.0;
            if (isSwarmMode) {
                scaleCoeff = Math.max(0.35, 1.0 - (playerIds.length - 8) * 0.005);
            }

            const rank = sortedRanks.indexOf(id) + 1;
            const shouldDrawName = !isSwarmMode || (rank <= 12);

            // แสดงชื่อผู้เล่นเหนือกรงจรวด
            if (shouldDrawName) {
                rocketCtx.fillStyle = 'rgba(240, 244, 248, 0.9)';
                rocketCtx.font = `bold 10px "Chakra Petch"`;
                rocketCtx.textAlign = 'left';
                rocketCtx.fillText(`${rank}. ${player.nickname} (${player.progress})`, currentX - 10, centerY - 12 * scaleCoeff);
            }

            // ตัวถังจรวด
            rocketCtx.save();
            rocketCtx.translate(currentX, centerY);
            rocketCtx.scale(scaleCoeff, scaleCoeff);

            // เอฟเฟกต์ไฟท้ายเรืองแสงเมื่อเคาะ
            if (player.progress > 0) {
                rocketCtx.fillStyle = 'rgba(255, 94, 54, 0.35)';
                rocketCtx.shadowColor = '#ff5e36';
                rocketCtx.shadowBlur = 12;
                rocketCtx.beginPath();
                rocketCtx.arc(-14, 0, 8 + Math.random() * 4, 0, Math.PI * 2);
                rocketCtx.fill();
                rocketCtx.shadowBlur = 0;
            }

            // ปีกจรวด
            rocketCtx.fillStyle = '#0077ff';
            rocketCtx.beginPath();
            rocketCtx.moveTo(-10, -8);
            rocketCtx.lineTo(-15, -12);
            rocketCtx.lineTo(-4, -4);
            rocketCtx.fill();
            rocketCtx.beginPath();
            rocketCtx.moveTo(-10, 8);
            rocketCtx.lineTo(-15, 12);
            rocketCtx.lineTo(-4, 4);
            rocketCtx.fill();

            // ตัวบอดี้จรวดหลัก
            rocketCtx.fillStyle = '#d2dcf0';
            rocketCtx.beginPath();
            rocketCtx.moveTo(-13, -5);
            rocketCtx.lineTo(8, -5);
            rocketCtx.quadraticCurveTo(20, 0, 8, 5);
            rocketCtx.lineTo(-13, 5);
            rocketCtx.closePath();
            rocketCtx.fill();

            // กระจก Cockpit
            rocketCtx.fillStyle = '#00f0ff';
            rocketCtx.beginPath();
            rocketCtx.moveTo(2, -2);
            rocketCtx.quadraticCurveTo(12, 0, 2, 2);
            rocketCtx.closePath();
            rocketCtx.fill();

            rocketCtx.restore();
        });

        rocketCtx.restore();
    }

    // === 15. CONFETTI & SOUND SYNTH EFFECTS ===
    function triggerConfetti() {
        const duration = 3 * 1000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 999 };

        function randomInRange(min, max) {
            return Math.random() * (max - min) + min;
        }

        const interval = setInterval(function() {
            const timeLeft = animationEnd - Date.now();

            if (timeLeft <= 0) {
                return clearInterval(interval);
            }

            const particleCount = 50 * (timeLeft / duration);
            confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
            confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
        }, 250);
    }

    // สร้างเสียงบี๊บสังเคราะห์ผ่าน Web Audio API (ไม่ต้องพึ่งไฟล์เสียงจากภายนอก)
    function playSynthBeep(frequency = 440, duration = 0.1) {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);
            
            gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            oscillator.start();
            oscillator.stop(audioCtx.currentTime + duration);
        } catch (e) {
            console.error('AudioContext error:', e);
        }
    }
});
