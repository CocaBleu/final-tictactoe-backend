import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// ------------------------------
// WebSocket server
// ------------------------------
const wss = new WebSocketServer({ port: PORT });
const rooms = {};

wss.on("connection", ws => {
    ws.on("message", message => {
        const data = JSON.parse(message);

        // join room
        if (data.type === "join") {
            const room = data.room;

            if (!rooms[room]) rooms[room] = { players: [], board: Array(9).fill(null), turn: "X" };

            if (rooms[room].players.length >= 2) {
                ws.send(JSON.stringify({ type: "full" }));
                return;
            }

            ws.symbol = rooms[room].players.length === 0 ? "X" : "O";
            rooms[room].players.push(ws);
            ws.room = room;

            ws.send(JSON.stringify({ type: "symbol", symbol: ws.symbol }));
            broadcast(room, { type: "players", count: rooms[room].players.length });

            return;
        }

        // place X/O
        if (data.type === "play") {
            const room = rooms[ws.room];
            if (!room) return;

            if (ws.symbol !== room.turn) return;

            if (room.board[data.index] !== null) return;

            room.board[data.index] = ws.symbol;
            room.turn = room.turn === "X" ? "O" : "X";

            broadcast(ws.room, { type: "update", board: room.board, turn: room.turn });
        }
    });

    ws.on("close", () => {
        if (!ws.room) return;
        const room = rooms[ws.room];
        if (!room) return;

        room.players = room.players.filter(p => p !== ws);

        if (room.players.length === 0) delete rooms[ws.room];
        else broadcast(ws.room, { type: "players", count: room.players.length });
    });
});

// Helper
function broadcast(roomName, data) {
    const room = rooms[roomName];
    if (!room) return;

    room.players.forEach(player => {
        player.send(JSON.stringify(data));
    });
}

console.log("WebSocket server running on port " + PORT);