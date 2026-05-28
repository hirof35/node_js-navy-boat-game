// public/game.js
const socket = io();
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const resultDiv = document.getElementById('result');
const bar = document.getElementById('bar');

const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const uiDiv = document.getElementById('ui');

// 🎵 オーディオ設定
const soundBugle = new Audio('/audio/ラッパ.mp3');
const soundBGM = new Audio('/audio/軍艦.mp3');
const soundSplash = new Audio('/audio/オール.mp3');
soundBGM.loop = true;
soundBGM.volume = 0.4;

let gameStarted = false;
let localPlayers = {};
let barPosition = 0;
let barDirection = 1;
const barSpeed = 5; // 少しだけバーの動きを速くして緊張感をアップ

startBtn.addEventListener('click', () => {
    startScreen.style.display = 'none';
    canvas.style.display = 'block';
    uiDiv.style.display = 'block';
    
    // サーバーに準備完了を伝えてプレイヤー一覧（AI含む）を要求
    socket.emit('ready');
    
    soundBugle.play().catch(e => console.log("Audio play error:", e));
    soundBugle.onended = () => { soundBGM.play(); };

    gameStarted = true;
    animateIndicator();
});

socket.on('updatePlayers', (players) => {
    localPlayers = players;
    draw(); // データが更新されたら必ず再描画
});

// ゴール（ゲームクリア）時の処理
socket.on('gameover', (data) => {
    gameStarted = false; // インジケーターのアニメーションをストップ
    soundBGM.pause();    // BGMを停止
    soundBGM.currentTime = 0;

    // 自分が勝った（一等）か、AIが勝ったかで表示を変える
    if (data.winnerId === socket.id) {
        resultDiv.innerHTML = `
            <div style="background: rgba(0, 0, 0, 0.8); color: #ffd700; padding: 20px; border-radius: 10px; border: 3px solid #ffd700; margin-top: 20px;">
                <h2 style="font-size: 36px; margin: 0 0 10px 0; animation: flash 1s infinite alternate;">🏆 一等到着！ゲームクリア 🏆</h2>
                <p style="font-size: 18px; color: #fff;">貴艇は見事な整斉たる橈さばきで、全艇を圧倒した！</p>
                <button onclick="requestRestart()" style="font-size: 20px; padding: 10px 20px; margin-top: 10px; cursor: pointer; background: #ffd700; color: #000; font-weight: bold; border: none; border-radius: 5px;">次回の総短艇に備える（再挑戦）</button>
            </div>
        `;
    } else {
        resultDiv.innerHTML = `
            <div style="background: rgba(0, 0, 0, 0.8); color: #ff1744; padding: 20px; border-radius: 10px; border: 3px solid #ff1744; margin-top: 20px;">
                <h2 style="font-size: 34px; margin: 0 0 10px 0;">遠戦没（最下位）！競技終了</h2>
                <p style="font-size: 18px; color: #fff;">勝者: ${data.winner}<br>無念！上対番（班長）からの「愛の鞭」と乾燥カッターの洗礼が待っている…</p>
                <button onclick="requestRestart()" style="font-size: 20px; padding: 10px 20px; margin-top: 10px; cursor: pointer; background: #ff1744; color: #fff; font-weight: bold; border: none; border-radius: 5px;">雪辱を果たす（再挑戦）</button>
            </div>
        `;
    }
});
// 再挑戦ボタンが押されたときにサーバーに通知する関数（グローバルに配置）
window.requestRestart = function() {
    resultDiv.innerHTML = "再乗艇中...";
    socket.emit('restartGame');
};

// サーバーからリスタート合図が来たら画面を初期化して再開
socket.on('gameRestarted', () => {
    resultDiv.innerText = "号令を待て…";
    resultDiv.style.color = "#fff";
    
    // 音声のリスタート
    soundBugle.currentTime = 0;
    soundBugle.play().catch(e => {});
    soundBugle.onended = () => { soundBGM.play(); };

    gameStarted = true;
    animateIndicator();
});

function animateIndicator() {
    if (!gameStarted) return;
    barPosition += barSpeed * barDirection;
    if (barPosition >= 295 || barPosition <= 0) {
        barDirection *= -1;
    }
    bar.style.left = barPosition + 'px';
    requestAnimationFrame(animateIndicator);
}

window.addEventListener('keydown', (e) => {
    if (!gameStarted) return;

    if (e.code === 'Space') {
        const splashClone = soundSplash.cloneNode();
        splashClone.volume = 0.5;
        splashClone.play().catch(err => {});

        let quality = 'MISS';
        if (barPosition >= 135 && barPosition <= 165) {
            quality = 'PERFECT';
            resultDiv.innerText = '📣「ソーレ！」橈が完全に揃った！(整斉)';
            resultDiv.style.color = '#ffd700';
        } else if (barPosition >= 110 && barPosition <= 190) {
            quality = 'GOOD';
            resultDiv.innerText = '🚣「ソーレ！」キャッチ成功';
            resultDiv.style.color = '#00e676';
        } else {
            resultDiv.innerText = '❌ 橈が跳ねた！(不揃い)';
            resultDiv.style.color = '#ff1744';
        }

        socket.emit('row', { quality: quality });
    }
});

// 船とコースの描画
function draw() {
    // 画面全体をクリア
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // レーンの区切り線（薄い白線）を引く
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * 75 + 40);
        ctx.lineTo(canvas.width, i * 75 + 40);
        ctx.stroke();
    }

    // 黄色いゴールライン
    ctx.strokeStyle = '#ffeb3b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(850, 0);
    ctx.lineTo(850, canvas.height);
    ctx.stroke();

    // 船の描画ループ
    for (let id in localPlayers) {
        let p = localPlayers[id];

        // 自分は目立つオレンジ（海自救難色）、AIや他プレイヤーは白
        ctx.fillStyle = id === socket.id ? '#ff5722' : '#ffffff'; 
        
        // 船体 (四角形)
        ctx.fillRect(p.x, p.y, 60, 22);
        
        // 船首 (三角形)
        ctx.beginPath();
        ctx.moveTo(p.x + 60, p.y);
        ctx.lineTo(p.x + 80, p.y + 11);
        ctx.lineTo(p.x + 60, p.y + 22);
        ctx.fill();

        // 艇員名（文字を白にして、少し右上にずらして見やすく）
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(p.name, p.x, p.y - 8);
    }
}