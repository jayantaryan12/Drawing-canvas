import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { RoomManager } from './rooms.js';
import { DrawingStateManager } from './drawing-state.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const roomManager = new RoomManager();
const stateManager = new DrawingStateManager();

app.use(express.static(path.join(__dirname, '../client')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/index.html'));
});

wss.on('connection', (ws) => {
    console.log('New client connected');

    let currentUser = null;
    let currentRoom = null;

    ws.on('message', async (message) => {
        try {
            const { type, data } = JSON.parse(message.toString());

            switch (type) {
                case 'join':
                    currentUser = {
                        userId: data.userId,
                        username: data.username,
                        ws
                    };
                    currentRoom = data.roomId;

                    roomManager.addUser(currentRoom, currentUser);

                    const operations = await stateManager.getOperations(currentRoom);
                    ws.send(JSON.stringify({
                        type: 'sync',
                        data: { operations }
                    }));

                    broadcastToRoom(currentRoom, {
                        type: 'users',
                        data: { users: roomManager.getUsers(currentRoom) }
                    });

                    console.log(`User ${data.username} joined room ${currentRoom}`);
                    break;

                case 'drawing':
                    if (currentRoom) {
                        broadcastToRoom(currentRoom, {
                            type: 'drawing',
                            data
                        }, currentUser.userId);
                    }
                    break;

                case 'operation':
                    if (currentRoom) {
                        await stateManager.addOperation(currentRoom, data.operation);

                        broadcastToRoom(currentRoom, {
                            type: 'operation',
                            data
                        }, currentUser.userId);
                    }
                    break;

                case 'undo':
                    if (currentRoom) {
                        await stateManager.undo(currentRoom);

                        broadcastToRoom(currentRoom, {
                            type: 'undo',
                            data
                        }, currentUser.userId);
                    }
                    break;

                case 'redo':
                    if (currentRoom) {
                        await stateManager.redo(currentRoom);

                        broadcastToRoom(currentRoom, {
                            type: 'redo',
                            data
                        }, currentUser.userId);
                    }
                    break;

                case 'clear':
                    if (currentRoom) {
                        await stateManager.clear(currentRoom);

                        broadcastToRoom(currentRoom, {
                            type: 'clear',
                            data
                        }, currentUser.userId);
                    }
                    break;

                case 'cursor':
                    if (currentRoom) {
                        broadcastToRoom(currentRoom, {
                            type: 'cursor',
                            data
                        }, currentUser.userId);
                    }
                    break;

                default:
                    console.warn('Unknown message type:', type);
            }
        } catch (error) {
            console.error('Error handling message:', error);
        }
    });

    ws.on('close', () => {
        if (currentUser && currentRoom) {
            roomManager.removeUser(currentRoom, currentUser.userId);

            broadcastToRoom(currentRoom, {
                type: 'users',
                data: { users: roomManager.getUsers(currentRoom) }
            });

            console.log(`User ${currentUser.username} left room ${currentRoom}`);
        }
        console.log('Client disconnected');
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

function broadcastToRoom(roomId, message, excludeUserId = null) {
    const users = roomManager.getRoomUsers(roomId);

    users.forEach(user => {
        if (user.userId !== excludeUserId && user.ws.readyState === 1) {
            try {
                user.ws.send(JSON.stringify(message));
            } catch (error) {
                console.error('Error sending message to user:', error);
            }
        }
    });
}

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
