// GFleth Rocket Racing - P2P Serverless Multiplayer Game Controller with HTML5 Canvas

document.addEventListener('DOMContentLoaded', () => {
    // === 1. DOM ELEMENTS ===
    const screens = {
        landing: document.getElementById('screen-landing'),
        lobby: document.getElementById('screen-lobby'),
        game: document.getElementById('screen-game'),
        result: document.getElementById('screen-result')
    };

    // Landing Screen Elements
    const inputNickname = document.getElementById('input-nickname');
    const inputRoomId = document.getElementById('input-room-id');
    const btnCreateLobby = document.getElementById('btn-create-lobby');
    const btnJoinLobby = document.getElementById('btn-join-lobby');

    // Lobby Screen Elements
    const btnLobbyBack = document.getElementById('btn-lobby-back');
    const textRoomId = document.getElementById('text-room-id');
    const btnCopyLink = document.getElementById('btn-copy-link');
    const listPlayers = document.getElementById('list-players');
    const playerCountLabel = document.getElementById('player-count');
    const btnStartGame = document.getElementById('btn-start-game');
    const textLobbyWaiting = document.getElementById('text-lobby-waiting');
    const lobbyStatusText = document.getElementById('lobby-status-text');

    // Game Screen Elements
    const gameCountdown = document.getElementById('game-countdown');
    const gameAnnouncement = document.getElementById('game-announcement');
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const btnTap = document.getElementById('btn-tap');
    const statSpeed = document.getElementById('stat-speed');
    const statProgress = document.getElementById('stat-progress');
    const gameRoomId = document.getElementById('game-room-id');
    const overdriveBar = document.getElementById('overdrive-bar');

    // Result Screen Elements
    const winnerAnnouncement = document.querySelector('#winner-announcement span');
    const leaderboardList = document.getElementById('leaderboard-list');
    const btnRestartGame = document.getElementById('btn-restart-game');
    const btnQuit = document.getElementById('btn-quit');

    // === 2. GAME STATE VARIABLES ===
    let myNickname = '';
    let myPeerId = '';
    let roomCode = '';
    let isHost = false;
    
    let peer = null;
    let connections = [];
    let hostConnection = null;
    
    let players = {}; // peerId -> { nickname, progress, ready, active }
    let gameActive = false;
    let gameCountdownInterval = null;
    let gameTimerInterval = null;
    let gameSyncInterval = null;
    
    // Tap & Overdrive Physics
    let tapTimes = [];
    let myProgress = 0;
    const GAME_DURATION = 180; // 3 minutes in seconds
    let gameTimeLeft = GAME_DURATION;
    let currentOverdrive = 0; // 0 to 100
    let screenShakeIntensity = 0;
    
    const PEER_PREFIX = 'gfleth-rocket-';
    const STATIC_ROOM_CODE = 'GFLETH';

    // Canvas Graphics Elements
    let animationFrameId = null;
    let stars = [];
    let particles = [];
    const MAX_STARS = 120;
    
    // Initialize stars array
    function initStars() {
        stars = [];
        for (let i = 0; i < MAX_STARS; i++) {
            stars.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: 0.5 + Math.random() * 2,
                speed: 1 + Math.random() * 3
            });
        }
    }

    // Adjust canvas resolution for high DPI screens
    function resizeCanvas() {
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * (window.devicePixelRatio || 1);
        canvas.height = rect.height * (window.devicePixelRatio || 1);
        ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
        initStars();
    }

    // Auto-fill room ID if present in URL, otherwise use static room code
    const urlParams = new URLSearchParams(window.location.search);
    const urlRoom = urlParams.get('room');
    if (urlRoom) {
        inputRoomId.value = urlRoom.toUpperCase();
    } else {
        inputRoomId.value = STATIC_ROOM_CODE;
    }

    // === 3. EVENT LISTENERS ===
    btnCreateLobby.addEventListener('click', handleCreateLobby);
    btnJoinLobby.addEventListener('click', handleJoinLobby);
    btnLobbyBack.addEventListener('click', leaveLobby);
    btnCopyLink.addEventListener('click', copyInviteLink);
    btnStartGame.addEventListener('click', startCountdownPhase);
    btnTap.addEventListener('mousedown', handleTap);
    btnTap.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleTap();
    });
    btnQuit.addEventListener('click', leaveLobby);
    btnRestartGame.addEventListener('click', restartGame);

    window.addEventListener('keydown', (e) => {
        if (gameActive && e.code === 'Space') {
            e.preventDefault();
            handleTap();
        }
    });

    window.addEventListener('resize', resizeCanvas);

    // === 4. SCREEN SWITCHING ===
    function showScreen(screenKey) {
        Object.keys(screens).forEach(key => {
            if (key === screenKey) {
                screens[key].classList.add('active');
            } else {
                screens[key].classList.remove('active');
            }
        });
        
        if (screenKey === 'game') {
            const trackCard = document.querySelector('.track-card');
            const controllerArea = document.querySelector('.controller-area');
            const leaderboardSidebar = document.getElementById('host-leaderboard-sidebar');
            
            if (isHost) {
                if (trackCard) trackCard.style.display = 'block';
                if (controllerArea) controllerArea.style.display = 'none';
                if (leaderboardSidebar) leaderboardSidebar.classList.remove('hidden');
            } else {
                if (trackCard) trackCard.style.display = 'none';
                if (controllerArea) controllerArea.style.display = 'flex';
                if (leaderboardSidebar) leaderboardSidebar.classList.add('hidden');
            }
            
            setTimeout(() => {
                resizeCanvas();
                startGraphicsLoop();
            }, 100);
        } else {
            stopGraphicsLoop();
        }
    }

    // === 5. UTILITY FUNCTIONS ===
    function generateRoomCode() {
        return STATIC_ROOM_CODE;
    }

    function getCleanNickname() {
        let name = inputNickname.value.trim();
        if (!name) {
            name = 'นักแข่ง_' + Math.floor(10 + Math.random() * 90);
        }
        return name;
    }

    function copyInviteLink() {
        const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
        navigator.clipboard.writeText(inviteUrl).then(() => {
            alert('คัดลอกลิงก์คำเชิญแล้ว! ส่งให้เพื่อนเข้าห้องเล่นได้ทันที');
        }).catch(err => {
            console.error('Failed to copy: ', err);
        });
    }

    function updateLobbyUI() {
        textRoomId.textContent = roomCode;
        gameRoomId.textContent = roomCode;
        listPlayers.innerHTML = '';
        
        const playerIds = Object.keys(players);
        playerCountLabel.textContent = playerIds.length;

        playerIds.forEach(id => {
            const player = players[id];
            const li = document.createElement('li');
            
            if (id === myPeerId) li.classList.add('is-me');
            if (player.isHost) li.classList.add('is-host');

            li.innerHTML = `
                <div class="player-item-name">
                    <span>🚀</span>
                    <span>${escapeHTML(player.nickname)} ${id === myPeerId ? '(ฉัน)' : ''}</span>
                    ${player.isHost ? '<span class="host-badge">Host</span>' : ''}
                </div>
                <div class="ready-badge">✔ พร้อม</div>
            `;
            listPlayers.appendChild(li);
        });

        if (isHost) {
            btnStartGame.classList.remove('hidden');
            textLobbyWaiting.classList.add('hidden');
            updateHostLeaderboard();
        } else {
            btnStartGame.classList.add('hidden');
            textLobbyWaiting.classList.remove('hidden');
        }
    }

    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
        );
    }

    function generateQRCode(roomVal) {
        const container = document.getElementById('qrcode');
        container.innerHTML = '';
        const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomVal}`;
        new QRCode(container, {
            text: inviteUrl,
            width: 120,
            height: 120,
            colorDark: "#060913",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M
        });
    }

    // === 6. NETWORK LOGIC (P2P SETUP) ===

    function initPeer(customId, onReadyCallback) {
        peer = new Peer(customId, { debug: 1 });

        peer.on('open', (id) => {
            myPeerId = id;
            onReadyCallback();
        });

        peer.on('error', (err) => {
            console.error('PeerJS Error:', err);
            lobbyStatusText.textContent = 'เชื่อมต่อล้มเหลว';
            if (isHost) {
                alert('ไม่สามารถสร้างห้องได้ กรุณาลองใหม่อีกครั้ง');
            } else {
                alert('ไม่พบห้องแข่งขันที่ระบุ กรุณาตรวจสอบรหัสห้อง');
            }
            leaveLobby();
        });
    }

    // A. HOST LOGIC
    function handleCreateLobby() {
        myNickname = 'หน้าจอกลาง (Host)';
        roomCode = generateRoomCode();
        isHost = true;
        
        lobbyStatusText.textContent = 'กำลังสร้างห้อง...';
        showScreen('lobby');

        const hostId = PEER_PREFIX + roomCode;
        initPeer(hostId, () => {
            lobbyStatusText.textContent = 'ออนไลน์ (Host)';
            // Do NOT add host to players list
            updateLobbyUI();
            generateQRCode(roomCode);

            peer.on('connection', (conn) => {
                conn.on('open', () => {
                    connections.push(conn);
                    conn.on('data', (data) => {
                        handleHostIncomingMessage(conn.peer, data);
                    });
                });
                conn.on('close', () => { handlePlayerDisconnect(conn.peer); });
                conn.on('error', (err) => { handlePlayerDisconnect(conn.peer); });
            });
        });
    }

    function handleHostIncomingMessage(senderPeerId, data) {
        if (data.type === 'JOIN') {
            players[senderPeerId] = {
                nickname: data.nickname,
                progress: 0,
                isHost: false,
                ready: true
            };
            broadcastState({ type: 'SYNC', players: players });
            updateLobbyUI();
        } 
        else if (data.type === 'TAP') {
            if (!gameActive) return;
            if (players[senderPeerId]) {
                players[senderPeerId].progress = data.progress;
                
                // Add boost particles on host screen for this client
                createJetSparks(senderPeerId, 3);
                
                // Update local Host scoreboard in real-time
                updateHostLeaderboard();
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

    // B. CLIENT LOGIC
    function handleJoinLobby() {
        let code = inputRoomId.value.trim().toUpperCase();
        if (!code) {
            alert('กรุณากรอกรหัสห้อง!');
            return;
        }
        
        myNickname = getCleanNickname();
        roomCode = code;
        isHost = false;

        lobbyStatusText.textContent = 'กำลังค้นหาห้อง...';
        showScreen('lobby');

        const randomId = PEER_PREFIX + 'client-' + Math.floor(100000 + Math.random() * 900000);
        initPeer(randomId, () => {
            const hostId = PEER_PREFIX + roomCode;
            const conn = peer.connect(hostId);
            hostConnection = conn;

            conn.on('open', () => {
                lobbyStatusText.textContent = 'เชื่อมต่อแล้ว';
                conn.send({ type: 'JOIN', nickname: myNickname });
            });

            conn.on('data', (data) => { handleClientIncomingMessage(data); });
            conn.on('close', () => { alert('การเชื่อมต่อกับ Host ขาดหาย'); leaveLobby(); });
            conn.on('error', (err) => { alert('เชื่อมต่อล้มเหลว'); leaveLobby(); });
        });
    }

    function handleClientIncomingMessage(data) {
        if (data.type === 'SYNC') {
            players = data.players;
            updateLobbyUI();
            updateMyRankDisplay();
        } 
        else if (data.type === 'START_COUNTDOWN') {
            startCountdownUI();
        }
        else if (data.type === 'START_GAME') {
            startGamePlay();
        }
        else if (data.type === 'TIMER_TICK') {
            gameCountdown.textContent = formatTime(data.timeLeft);
        }
        else if (data.type === 'UPDATE_PROGRESS') {
            // Update other players progress
            Object.keys(data.players).forEach(id => {
                if (id !== myPeerId) {
                    const diff = data.players[id].progress - (players[id] ? players[id].progress : 0);
                    if (diff > 0) {
                        createJetSparks(id, 2);
                    }
                    if (!players[id]) players[id] = {};
                    players[id].progress = data.players[id].progress;
                    players[id].nickname = data.players[id].nickname;
                }
            });
            updateMyRankDisplay();
        }
        else if (data.type === 'GAME_OVER') {
            showGameResults(data.leaderboard, data.winnerName);
        }
        else if (data.type === 'RESET') {
            myProgress = 0;
            players = data.players;
            showScreen('lobby');
            updateLobbyUI();
        }
    }

    // === 7. GENERAL GAME MECHANICS ===

    function leaveLobby() {
        if (peer) {
            peer.destroy();
            peer = null;
        }
        isHost = false;
        connections = [];
        hostConnection = null;
        players = {};
        gameActive = false;
        myProgress = 0;
        currentOverdrive = 0;
        clearInterval(gameCountdownInterval);
        clearInterval(gameTimerInterval);
        clearInterval(gameSyncInterval);
        
        window.history.replaceState({}, document.title, window.location.pathname);
        showScreen('landing');
    }

    function startCountdownPhase() {
        if (!isHost) return;
        broadcastState({ type: 'START_COUNTDOWN' });
        startCountdownUI();
    }

    function startCountdownUI() {
        showScreen('game');
        gameAnnouncement.textContent = 'ระบบควบคุมยาน: สแตนด์บาย';
        btnTap.disabled = true;
        myProgress = 0;
        currentOverdrive = 0;
        
        statProgress.textContent = '0%';
        statSpeed.innerHTML = '0 <small>km/h</small>';
        tapTimes = [];
        
        Object.keys(players).forEach(id => {
            players[id].progress = 0;
        });

        let count = 5;
        gameCountdown.textContent = count;

        gameCountdownInterval = setInterval(() => {
            count--;
            if (count > 0) {
                gameCountdown.textContent = count;
                gameAnnouncement.textContent = `ระบบกำลังชาร์จเชื้อเพลิง... ${count}`;
            } else if (count === 0) {
                gameCountdown.textContent = 'IGNITION!';
                gameAnnouncement.textContent = 'เริ่มขับเคลื่อนยานรบปล่อยไอพ่น! ⚡';
                
                btnTap.disabled = false;
                gameActive = true;
                
                if (isHost) {
                    broadcastState({ type: 'START_GAME' });
                    startGamePlay();
                }
            } else {
                clearInterval(gameCountdownInterval);
                gameCountdown.textContent = '';
            }
        }, 1000);
    }

    function startGamePlay() {
        gameActive = true;
        if (!isHost) {
            btnTap.disabled = false;
        } else {
            btnTap.disabled = true;
            startGameTimer();
        }
    }

    function startGameTimer() {
        if (gameTimerInterval) clearInterval(gameTimerInterval);
        if (gameSyncInterval) clearInterval(gameSyncInterval);
        
        gameTimeLeft = GAME_DURATION;
        gameCountdown.textContent = formatTime(gameTimeLeft);
        
        gameTimerInterval = setInterval(() => {
            gameTimeLeft--;
            if (gameTimeLeft >= 0) {
                gameCountdown.textContent = formatTime(gameTimeLeft);
                broadcastState({
                    type: 'TIMER_TICK',
                    timeLeft: gameTimeLeft
                });
                updateHostLeaderboard();
            } else {
                clearInterval(gameTimerInterval);
                clearInterval(gameSyncInterval);
                endGame();
            }
        }, 1000);

        // Sync state at 4Hz (every 250ms) to support up to 120 players smoothly
        gameSyncInterval = setInterval(() => {
            if (!gameActive) {
                clearInterval(gameSyncInterval);
                return;
            }
            broadcastState({
                type: 'UPDATE_PROGRESS',
                players: players
            });
        }, 250);
    }

    function endGame() {
        gameActive = false;
        btnTap.disabled = true;
        
        const leaderboard = Object.keys(players).map(id => {
            return {
                nickname: players[id].nickname,
                progress: players[id].progress
            };
        }).sort((a, b) => b.progress - a.progress);
        
        const winnerName = leaderboard.length > 0 ? leaderboard[0].nickname : 'ไม่มีผู้แข่งขัน';
        
        broadcastState({
            type: 'GAME_OVER',
            leaderboard: leaderboard,
            winnerName: winnerName
        });
        
        showGameResults(leaderboard, winnerName);
    }

    function handleTap() {
        if (!gameActive) return;
        if (isHost) return;
        
        tapTimes.push(Date.now());
        
        if (currentOverdrive > 80) {
            screenShakeIntensity = Math.min(12, screenShakeIntensity + 3);
            createJetSparks(myPeerId, 6, true);
        } else {
            screenShakeIntensity = Math.min(6, screenShakeIntensity + 1.2);
            createJetSparks(myPeerId, 3, false);
        }
        
        myProgress += 1;
        statProgress.textContent = myProgress;
        updateMyRankDisplay();
        
        if (hostConnection && hostConnection.open) {
            hostConnection.send({
                type: 'TAP',
                progress: myProgress
            });
        }
    }

    function updateMyRankDisplay() {
        if (isHost) return;
        
        const allPlayers = Object.keys(players).map(id => ({
            id,
            progress: id === myPeerId ? myProgress : players[id].progress
        })).sort((a, b) => b.progress - a.progress);
        
        const myIndex = allPlayers.findIndex(p => p.id === myPeerId);
        const myRank = myIndex !== -1 ? myIndex + 1 : '-';
        const total = allPlayers.length;
        
        const statRank = document.getElementById('stat-rank');
        if (statRank) {
            statRank.textContent = `#${myRank} / ${total}`;
        }
    }

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    function updateHostLeaderboard() {
        if (!isHost) return;
        
        const sidebarList = document.getElementById('sidebar-leaderboard-list');
        if (!sidebarList) return;
        
        sidebarList.innerHTML = '';
        
        const sorted = Object.keys(players).map(id => {
            return {
                nickname: players[id].nickname,
                progress: players[id].progress
            };
        }).sort((a, b) => b.progress - a.progress);
        
        sorted.forEach((player, index) => {
            const li = document.createElement('li');
            const rankClass = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : '';
            if (rankClass) li.classList.add(rankClass);
            
            li.innerHTML = `
                <span>#${index + 1} ${escapeHTML(player.nickname)}</span>
                <span style="color: var(--accent); font-weight: bold;">${Math.round(player.progress)} เคาะ</span>
            `;
            sidebarList.appendChild(li);
        });
    }

    // === 8. PREMIUM GRAPHICS LOOP (CANVAS ENGINE) ===

    function startGraphicsLoop() {
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        initStars();
        particles = [];
        
        function renderLoop() {
            updatePhysics();
            drawCanvas();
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

    function updatePhysics() {
        const now = Date.now();
        
        // 1. Calculate Core Energy (Overdrive)
        tapTimes = tapTimes.filter(time => now - time < 1000);
        const tapsPerSec = tapTimes.length;
        
        // Target: 7 taps/sec = 100% Core Energy
        const targetOverdrive = Math.min(100, (tapsPerSec / 7) * 100);
        
        // Smooth transition for overdrive gauge
        currentOverdrive += (targetOverdrive - currentOverdrive) * 0.1;
        overdriveBar.style.width = `${currentOverdrive}%`;
        
        // Color shifts depending on Core Overdrive
        if (currentOverdrive > 80) {
            overdriveBar.style.background = 'linear-gradient(90deg, #00d9ff, #ff5e36, #ff0055)';
            btnTap.style.borderColor = '#ff0055';
            btnTap.style.boxShadow = '0 0 35px rgba(255, 0, 85, 0.6), inset 0 0 15px rgba(255,0,85,0.4)';
        } else if (currentOverdrive > 40) {
            overdriveBar.style.background = 'linear-gradient(90deg, #00d9ff, #0088ff, #ff5e36)';
            btnTap.style.borderColor = '#ff5e36';
            btnTap.style.boxShadow = '0 0 25px rgba(255, 94, 54, 0.4), inset 0 0 10px rgba(255,94,54,0.3)';
        } else {
            overdriveBar.style.background = 'linear-gradient(90deg, #0077ff, #00f0ff)';
            btnTap.style.borderColor = 'rgba(0, 240, 255, 0.3)';
            btnTap.style.boxShadow = '0 0 20px rgba(0, 240, 255, 0.1), inset 0 0 15px rgba(0,240,255,0.2)';
        }

        // 2. Set speedometer km/h display
        if (gameActive) {
            const calculatedSpeed = Math.round(tapsPerSec * 45);
            statSpeed.innerHTML = `${calculatedSpeed} <small>km/h</small>`;
        }

        // 3. Update Space Starfield (Warp Effect)
        // Calculate average progress speed to accelerate stars
        let averageSpeedCoeff = 1.0;
        if (gameActive) {
            const totalProgress = Object.keys(players).reduce((sum, id) => sum + players[id].progress, 0);
            const activeCount = Object.keys(players).length || 1;
            averageSpeedCoeff = 1.0 + (totalProgress / activeCount) * 0.12; // accelerate as players progress
            
            if (currentOverdrive > 80) averageSpeedCoeff *= 1.8; // extra warp on local overdrive
        }

        stars.forEach(star => {
            star.x -= star.speed * averageSpeedCoeff;
            if (star.x < 0) {
                star.x = canvas.width / (window.devicePixelRatio || 1);
                star.y = Math.random() * (canvas.height / (window.devicePixelRatio || 1));
            }
        });

        // 4. Update Engine Particle system
        particles.forEach((p, idx) => {
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;
            p.size *= 0.95;
            
            if (p.alpha <= 0 || p.size <= 0.2) {
                particles.splice(idx, 1);
            }
        });

        // 5. Decelerate Screen Shake
        if (screenShakeIntensity > 0) {
            screenShakeIntensity *= 0.9;
            if (screenShakeIntensity < 0.2) screenShakeIntensity = 0;
        }
    }

    // Function to generate customized exhaust sparks in Canvas
    function createJetSparks(playerPeerId, count = 3, isPlasma = false) {
        if (!gameActive) return;
        
        const playerIds = Object.keys(players);
        const index = playerIds.indexOf(playerPeerId);
        if (index === -1) return;
        
        const w = canvas.width / (window.devicePixelRatio || 1);
        const h = canvas.height / (window.devicePixelRatio || 1);
        
        let centerY = 0;
        if (playerIds.length <= 8) {
            const laneHeight = h / playerIds.length;
            centerY = (index * laneHeight) + (laneHeight / 2) + 8;
        } else {
            const maxRows = 10;
            const padding = 35;
            const rowHeight = (h - padding * 2) / maxRows;
            centerY = padding + (index % maxRows) * rowHeight + (index * 7 % 10 - 5);
        }
        
        const player = players[playerPeerId];
        const progressVal = player ? player.progress : 0;
        const leftBoundary = 40;
        const rightBoundary = w - 60;
        const maxProgress = Math.max(...playerIds.map(id => players[id].progress), 1);
        const progressRatio = maxProgress > 0 ? (progressVal / maxProgress) : 0;
        const currentX = leftBoundary + progressRatio * (rightBoundary - leftBoundary);

        for (let i = 0; i < count; i++) {
            particles.push({
                x: currentX - 18, // behind the rocket
                y: centerY + (Math.random() * 8 - 4),
                vx: -(2 + Math.random() * 4), // shooting backwards
                vy: Math.random() * 2 - 1,
                size: 2 + Math.random() * 5,
                alpha: 1.0,
                decay: 0.04 + Math.random() * 0.05,
                color: isPlasma ? 'rgba(0, 240, 255, ' : 'rgba(255, 94, 54, '
            });
        }
    }

    function drawCanvas() {
        const w = canvas.width / (window.devicePixelRatio || 1);
        const h = canvas.height / (window.devicePixelRatio || 1);
        
        // Apply Screen Shake
        ctx.save();
        if (screenShakeIntensity > 0) {
            const dx = (Math.random() - 0.5) * screenShakeIntensity;
            const dy = (Math.random() - 0.5) * screenShakeIntensity;
            ctx.translate(dx, dy);
        }

        // Draw deep space background
        ctx.fillStyle = '#050814';
        ctx.fillRect(0, 0, w, h);

        // Draw grid lines (Sci-fi cockpit hologram effect)
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.03)';
        ctx.lineWidth = 1;
        const gridSize = 40;
        for (let x = 0; x < w; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y < h; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Draw Starfield
        stars.forEach(star => {
            ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1.0, star.speed * 0.15)})`;
            ctx.lineWidth = star.size;
            ctx.beginPath();
            ctx.moveTo(star.x, star.y);
            const warpLength = star.speed * (currentOverdrive > 80 ? 8 : 2.5);
            ctx.lineTo(star.x + warpLength, star.y);
            ctx.stroke();
        });

        const playerIds = Object.keys(players);
        if (playerIds.length === 0) {
            ctx.restore();
            return;
        }

        const isSwarmMode = playerIds.length > 8;

        // Draw Separator Lanes / Guidelines
        if (!isSwarmMode) {
            const laneHeight = h / playerIds.length;
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
            ctx.lineWidth = 2;
            for (let i = 1; i < playerIds.length; i++) {
                ctx.beginPath();
                ctx.moveTo(0, i * laneHeight);
                ctx.lineTo(w, i * laneHeight);
                ctx.stroke();
            }
        } else {
            // Draw 4 thin sci-fi orbital tracks for visual guide
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.04)';
            ctx.lineWidth = 1.5;
            for (let i = 1; i <= 4; i++) {
                const trackY = (h / 5) * i;
                ctx.beginPath();
                ctx.moveTo(0, trackY);
                ctx.lineTo(w, trackY);
                ctx.stroke();
            }
        }

        const leftBoundary = 40;
        const rightBoundary = w - 60;
        const maxProgress = Math.max(...playerIds.map(id => players[id].progress), 1);
        const sortedRanks = playerIds.slice().sort((a, b) => players[b].progress - players[a].progress);

        // Draw Exhaust Particles
        particles.forEach(p => {
            ctx.fillStyle = p.color + p.alpha + ')';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });

        // Draw Rockets (Vehicles)
        playerIds.forEach((id, index) => {
            const player = players[id];
            
            let centerY = 0;
            if (!isSwarmMode) {
                const laneHeight = h / playerIds.length;
                centerY = (index * laneHeight) + (laneHeight / 2) + 8;
            } else {
                const maxRows = 10;
                const padding = 35;
                const rowHeight = (h - padding * 2) / maxRows;
                centerY = padding + (index % maxRows) * rowHeight + (index * 7 % 10 - 5);
            }
            
            const progressRatio = maxProgress > 0 ? (player.progress / maxProgress) : 0;
            const currentX = leftBoundary + progressRatio * (rightBoundary - leftBoundary);
            
            let scaleCoeff = 1.0;
            if (isSwarmMode) {
                scaleCoeff = Math.max(0.4, 1.0 - (playerIds.length - 8) * 0.005);
            }
            
            // Draw Name and Progress stats text
            const rank = sortedRanks.indexOf(id) + 1;
            const shouldDrawName = !isSwarmMode || (rank <= 10) || (id === myPeerId);
            
            if (shouldDrawName) {
                ctx.fillStyle = id === myPeerId ? '#00f0ff' : 'rgba(255,255,255,0.85)';
                ctx.font = id === myPeerId ? `bold 11px "Chakra Petch"` : `500 10px "Chakra Petch"`;
                ctx.textAlign = 'left';
                ctx.fillText(`${rank}. ${player.nickname} (${player.progress})`, currentX - 10, centerY - 14 * scaleCoeff);
            }

            // Vector drawing of the Sci-Fi Rocket
            ctx.save();
            ctx.translate(currentX, centerY);
            ctx.scale(scaleCoeff, scaleCoeff);
            
            // Draw Flame Engine Glow in background
            const isLocalActive = (player.progress > 0);
            if (isLocalActive) {
                const isLocalOverdrive = (id === myPeerId && currentOverdrive > 80);
                
                ctx.fillStyle = isLocalOverdrive ? 'rgba(0, 240, 255, 0.4)' : 'rgba(255, 94, 54, 0.4)';
                ctx.shadowColor = isLocalOverdrive ? '#00f0ff' : '#ff5e36';
                ctx.shadowBlur = 15;
                ctx.beginPath();
                ctx.arc(-15, 0, 10 + Math.random() * 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            // Draw Rocket Wings
            ctx.fillStyle = '#0088ff';
            ctx.beginPath();
            ctx.moveTo(-12, -10);
            ctx.lineTo(-18, -15);
            ctx.lineTo(-6, -5);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(-12, 10);
            ctx.lineTo(-18, 15);
            ctx.lineTo(-6, 5);
            ctx.fill();

            // Draw Main Rocket Body (Fuselage)
            ctx.fillStyle = id === myPeerId ? '#ffffff' : '#d2dcf0';
            ctx.beginPath();
            ctx.moveTo(-15, -6);
            ctx.lineTo(10, -6);
            ctx.quadraticCurveTo(24, 0, 10, 6);
            ctx.lineTo(-15, 6);
            ctx.closePath();
            ctx.fill();

            // Draw Head Cockpit glass (neon window)
            ctx.fillStyle = '#00f0ff';
            ctx.beginPath();
            ctx.moveTo(4, -3);
            ctx.quadraticCurveTo(15, 0, 4, 3);
            ctx.closePath();
            ctx.fill();

            // Draw Engine Exhaust port
            ctx.fillStyle = '#4a5464';
            ctx.fillRect(-18, -4, 4, 8);

            ctx.restore();
        });

        ctx.restore();
    }

    function showGameResults(leaderboard, winnerName) {
        gameActive = false;
        btnTap.disabled = true;
        
        winnerAnnouncement.textContent = winnerName;
        leaderboardList.innerHTML = '';
        
        leaderboard.forEach((player, index) => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span class="leaderboard-rank">#${index + 1}</span>
                <span class="leaderboard-name">${escapeHTML(player.nickname)}</span>
                <span class="leaderboard-score">${Math.round(player.progress)} เคาะ</span>
            `;
            leaderboardList.appendChild(li);
        });

        if (isHost) {
            btnRestartGame.classList.remove('hidden');
        } else {
            btnRestartGame.classList.add('hidden');
        }

        showScreen('result');
    }

    function restartGame() {
        if (!isHost) return;
        
        clearInterval(gameTimerInterval);
        clearInterval(gameSyncInterval);
        myProgress = 0;
        Object.keys(players).forEach(id => {
            players[id].progress = 0;
        });

        broadcastState({
            type: 'RESET',
            players: players
        });

        showScreen('lobby');
        updateLobbyUI();
    }

    // Check URL parameters to auto-launch host lobby or reveal the host panel manually
    const isHostParam = urlParams.get('host') === 'true';
    const isShowHostParam = urlParams.get('showhost') === 'true';
    
    if (isHostParam) {
        // Auto-launch Host lobby directly
        handleCreateLobby();
    } else {
        if (isShowHostParam) {
            const hostCard = document.querySelector('.host-card-setup');
            if (hostCard) hostCard.classList.remove('hidden');
        }
        showScreen('landing');
    }
});
