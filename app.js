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
    
    // Tap & Overdrive Physics
    let tapTimes = [];
    let myProgress = 0;
    const GOAL_PROGRESS = 100;
    let currentOverdrive = 0; // 0 to 100
    let screenShakeIntensity = 0;
    
    const PEER_PREFIX = 'gfleth-rocket-';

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

    // Auto-fill room ID if present in URL
    const urlParams = new URLSearchParams(window.location.search);
    const urlRoom = urlParams.get('room');
    if (urlRoom) {
        inputRoomId.value = urlRoom.toUpperCase();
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
        return 'GF-' + Math.floor(1000 + Math.random() * 9000);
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
        myNickname = getCleanNickname();
        roomCode = generateRoomCode();
        isHost = true;
        
        lobbyStatusText.textContent = 'กำลังสร้างห้อง...';
        showScreen('lobby');

        const hostId = PEER_PREFIX + roomCode;
        initPeer(hostId, () => {
            lobbyStatusText.textContent = 'ออนไลน์ (Host)';
            players[myPeerId] = {
                nickname: myNickname,
                progress: 0,
                isHost: true,
                ready: true
            };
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
                players[senderPeerId].progress = Math.min(GOAL_PROGRESS, data.progress);
                
                // Add boost particles on host screen for this client
                createJetSparks(senderPeerId, 3);

                broadcastState({
                    type: 'UPDATE_PROGRESS',
                    players: players
                });
                checkWinnerCondition();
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
        } 
        else if (data.type === 'START_COUNTDOWN') {
            startCountdownUI();
        }
        else if (data.type === 'START_GAME') {
            startGamePlay();
        }
        else if (data.type === 'UPDATE_PROGRESS') {
            // Update other players progress
            Object.keys(data.players).forEach(id => {
                if (id !== myPeerId) {
                    // Update progress & spawn spark particles
                    const diff = data.players[id].progress - (players[id] ? players[id].progress : 0);
                    if (diff > 0) {
                        createJetSparks(id, 2);
                    }
                    if (!players[id]) players[id] = {};
                    players[id].progress = data.players[id].progress;
                    players[id].nickname = data.players[id].nickname;
                }
            });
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
        btnTap.disabled = false;
    }

    function handleTap() {
        if (!gameActive) return;
        
        tapTimes.push(Date.now());
        
        // Overdrive and impulse formula
        let tapWeight = 0.8 + Math.random() * 0.4; // Base step
        
        // If in high-energy overdrive, boost progress slightly
        if (currentOverdrive > 80) {
            tapWeight *= 1.35;
            screenShakeIntensity = Math.min(12, screenShakeIntensity + 3);
            createJetSparks(myPeerId, 6, true); // Plasma Sparks
        } else {
            screenShakeIntensity = Math.min(6, screenShakeIntensity + 1.2);
            createJetSparks(myPeerId, 3, false); // Orange Sparks
        }
        
        myProgress = Math.min(GOAL_PROGRESS, myProgress + tapWeight);
        statProgress.textContent = Math.floor(myProgress) + '%';
        
        if (isHost) {
            players[myPeerId].progress = myProgress;
            broadcastState({
                type: 'UPDATE_PROGRESS',
                players: players
            });
            checkWinnerCondition();
        } else {
            if (hostConnection && hostConnection.open) {
                hostConnection.send({
                    type: 'TAP',
                    progress: myProgress
                });
            }
        }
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
        
        // Find player position in list
        const playerIds = Object.keys(players);
        const index = playerIds.indexOf(playerPeerId);
        if (index === -1) return;
        
        const w = canvas.width / (window.devicePixelRatio || 1);
        const h = canvas.height / (window.devicePixelRatio || 1);
        
        // Calculate lane height parameters
        const laneHeight = h / playerIds.length;
        const centerY = (index * laneHeight) + (laneHeight / 2) + 8; // Offset downward to account for text label
        
        const player = players[playerPeerId];
        const progressPercent = player ? player.progress : 0;
        const leftBoundary = 85; // start offset
        const rightBoundary = w - 120; // finish offset
        const currentX = leftBoundary + (progressPercent / 100) * (rightBoundary - leftBoundary);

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
            // Speed stretch lines
            ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1.0, star.speed * 0.15)})`;
            ctx.lineWidth = star.size;
            ctx.beginPath();
            ctx.moveTo(star.x, star.y);
            // Longer warp lines when speed coefficient is high
            const warpLength = star.speed * (currentOverdrive > 80 ? 8 : 2.5);
            ctx.lineTo(star.x + warpLength, star.y);
            ctx.stroke();
        });

        const playerIds = Object.keys(players);
        if (playerIds.length === 0) {
            ctx.restore();
            return;
        }

        const laneHeight = h / playerIds.length;

        // Draw Lanes Separators & Boundary
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
        ctx.lineWidth = 2;
        for (let i = 1; i < playerIds.length; i++) {
            ctx.beginPath();
            ctx.moveTo(0, i * laneHeight);
            ctx.lineTo(w, i * laneHeight);
            ctx.stroke();
        }

        // Draw Finish neon line
        const leftBoundary = 85;
        const rightBoundary = w - 120;
        
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.3)';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(rightBoundary, 0);
        ctx.lineTo(rightBoundary, h);
        ctx.stroke();
        
        // Reset shadow
        ctx.shadowBlur = 0;

        // Draw Finish Text rotated
        ctx.fillStyle = 'rgba(0, 240, 255, 0.35)';
        ctx.font = 'bold 10px "Orbitron"';
        ctx.save();
        ctx.translate(rightBoundary + 15, h / 2);
        ctx.rotate(Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillText('FINISH ORBIT', 0, 0);
        ctx.restore();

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
            const centerY = (index * laneHeight) + (laneHeight / 2) + 8; // Adjust down for name tag space
            const currentX = leftBoundary + (player.progress / 100) * (rightBoundary - leftBoundary);
            
            // Draw Name and Progress stats text
            ctx.fillStyle = id === myPeerId ? '#00f0ff' : 'rgba(255,255,255,0.7)';
            ctx.font = `600 12px "Chakra Petch"`;
            ctx.textAlign = 'left';
            ctx.fillText(`${player.nickname} ${id === myPeerId ? '(ฉัน)' : ''}`, 15, centerY - 14);

            // Distance percentage tag
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.font = '500 11px "Orbitron"';
            ctx.fillText(`${Math.round(player.progress)}%`, w - 50, centerY + 3);

            // Vector drawing of the Sci-Fi Rocket
            ctx.save();
            ctx.translate(currentX, centerY);
            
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

    // Check winner condition (Host side only)
    function checkWinnerCondition() {
        if (!isHost || !gameActive) return;
        
        let winnerId = null;
        Object.keys(players).forEach(id => {
            if (players[id].progress >= GOAL_PROGRESS) winnerId = id;
        });

        if (winnerId) {
            gameActive = false;
            
            const leaderboard = Object.keys(players).map(id => {
                return {
                    nickname: players[id].nickname,
                    progress: players[id].progress
                };
            }).sort((a, b) => b.progress - a.progress);
            
            const winnerName = players[winnerId].nickname;
            
            broadcastState({
                type: 'GAME_OVER',
                leaderboard: leaderboard,
                winnerName: winnerName
            });
            
            showGameResults(leaderboard, winnerName);
        }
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
                <span class="leaderboard-score">${Math.round(player.progress)}%</span>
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
});
