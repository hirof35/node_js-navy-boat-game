// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

let players = {};
let isGameOver = false; // ゲーム終了フラグを追加
const GOAL_LINE = 850;   // game.jsのゴール線の位置（850）に合わせる
const NUM_AI_PLAYERS = 3;

function initAI() {
    for (let i = 0; i < NUM_AI_PLAYERS; i++) {
        const aiId = `AI_${i}`;
        players[aiId] = {
            id: aiId,
            name: `聯合艦隊AI-${i+1}号`,
            x: 50,
            y: 100 + i * 75,
            speed: 0
        };
    }
}
initAI();

io.on('connection', (socket) => {
    console.log(`ユーザーが接続しました: ${socket.id}`);

    socket.on('ready', () => {
        const humanCount = Object.keys(players).filter(id => !id.startsWith('AI_')).length;
        const myLaneIndex = NUM_AI_PLAYERS + humanCount;

        players[socket.id] = {
            id: socket.id,
            name: `練習生-${socket.id.substring(0, 4)}`,
            x: 50,
            y: 100 + myLaneIndex * 75,
            speed: 0
        };

        io.emit('updatePlayers', players);
    });

    socket.on('row', (data) => {
        if (isGameOver || !players[socket.id]) return; // 終了後は動かさない
        const boost = data.quality === 'PERFECT' ? 25 : data.quality === 'GOOD' ? 12 : 5;
        players[socket.id].x += boost;

        checkGoal(socket.id);
    });

    // クライアントからの再挑戦リクエストを受信
    socket.on('restartGame', () => {
        if (!isGameOver) return;
        isGameOver = false;
        
        // 全員の座標をスタート位置に戻す
        for (let id in players) {
            players[id].x = 50;
        }
        io.emit('updatePlayers', players);
        io.emit('gameRestarted'); // クライアント側に再開を通知
    });

    socket.on('disconnect', () => {
        console.log(`ユーザーが切断しました: ${socket.id}`);
        delete players[socket.id];
        io.emit('updatePlayers', players);
    });
});

// AIの自動漕ぎタイマー
setInterval(() => {
    if (isGameOver) return; // ゲーム終了時はAIもストップ
    
    let hasUpdates = false;
    for (let id in players) {
        if (id.startsWith('AI_')) {
            const quality = Math.random() < 0.2 ? 'PERFECT' : 'GOOD';
            const boost = quality === 'PERFECT' ? 16 : 8; // プレイヤーが勝ちやすいように少し調整
            
            players[id].x += boost;
            hasUpdates = true;
            
            if (players[id].x >= GOAL_LINE) {
                isGameOver = true;
                // 勝者の名前と、勝者のID（AI_x）を送信
                io.emit('gameover', { winner: players[id].name, winnerId: id });
                return;
            }
        }
    }
    if (hasUpdates && Object.keys(players).length > 0) {
        io.emit('updatePlayers', players);
    }
}, 1000);

function checkGoal(id) {
    if (isGameOver) return;
    if (players[id] && players[id].x >= GOAL_LINE) {
        isGameOver = true;
        // 勝者の名前とID（人間の場合はsocket.id）を送信
        io.emit('gameover', { winner: players[id].name, winnerId: id });
    } else {
        io.emit('updatePlayers', players);
    }
}

server.listen(3000, () => {
    console.log('サーバーが起動しました: http://localhost:3000');
});