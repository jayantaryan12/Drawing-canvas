import { CanvasManager } from './canvas.js';
import { WebSocketClient } from './websocket.js';

class CollaborativeCanvas {
    constructor() {
        this.canvas = document.getElementById('drawingCanvas');
        this.canvasManager = new CanvasManager(this.canvas);
        this.wsClient = new WebSocketClient('ws://localhost:3000', 'default');

        this.cursors = new Map();
        this.cursorContainer = document.getElementById('cursors');

        this.throttledCursorSend = this.throttle((x, y) => {
            this.wsClient.sendCursor(x, y);
        }, 50);

        this.init();
    }

    async init() {
        this.setupToolbar();
        this.setupCanvas();
        await this.connectWebSocket();
    }

    setupToolbar() {
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.canvasManager.setTool(btn.dataset.tool);
            });
        });

        const colorPicker = document.getElementById('colorPicker');
        colorPicker.addEventListener('input', (e) => {
            this.canvasManager.setColor(e.target.value);
        });

        document.querySelectorAll('.color-preset').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const color = btn.dataset.color;
                this.canvasManager.setColor(color);
                colorPicker.value = color;
            });
        });

        const sizePicker = document.getElementById('sizePicker');
        const sizeValue = document.getElementById('sizeValue');
        sizePicker.addEventListener('input', (e) => {
            const size = parseInt(e.target.value);
            this.canvasManager.setSize(size);
            sizeValue.textContent = size;
        });

        document.getElementById('undoBtn').addEventListener('click', () => {
            const undoneOp = this.canvasManager.undo();
            if (undoneOp) {
                this.wsClient.sendUndo();
            }
        });

        document.getElementById('redoBtn').addEventListener('click', () => {
            const redoneOp = this.canvasManager.redo();
            if (redoneOp) {
                this.wsClient.sendRedo();
            }
        });

        document.getElementById('clearBtn').addEventListener('click', () => {
            if (confirm('Clear the entire canvas? This will affect all users.')) {
                const clearOp = this.canvasManager.clearCanvas();
                this.wsClient.sendClear();
            }
        });
    }

    setupCanvas() {
        let isDrawing = false;

        const getCoordinates = (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
            const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;
            return { x, y };
        };

        const startDrawing = (e) => {
            e.preventDefault();
            const { x, y } = getCoordinates(e);
            isDrawing = true;
            this.canvasManager.startDrawing(x, y);
        };

        const draw = (e) => {
            e.preventDefault();
            const { x, y } = getCoordinates(e);

            this.throttledCursorSend(x, y);

            if (!isDrawing) return;

            const pathData = this.canvasManager.draw(x, y);
            if (pathData) {
                this.wsClient.sendDrawing(pathData);
            }
        };

        const stopDrawing = (e) => {
            if (!isDrawing) return;

            e.preventDefault();
            isDrawing = false;

            const operation = this.canvasManager.stopDrawing();
            if (operation) {
                this.wsClient.sendOperation(operation);
            }
        };

        this.canvas.addEventListener('mousedown', startDrawing);
        this.canvas.addEventListener('mousemove', draw);
        this.canvas.addEventListener('mouseup', stopDrawing);
        this.canvas.addEventListener('mouseleave', stopDrawing);

        this.canvas.addEventListener('touchstart', startDrawing);
        this.canvas.addEventListener('touchmove', draw);
        this.canvas.addEventListener('touchend', stopDrawing);
    }

    async connectWebSocket() {
        try {
            await this.wsClient.connect();

            this.wsClient.on('drawing', (data) => {
                if (data.userId !== this.wsClient.userId) {
                    this.canvasManager.drawRemotePath(data);
                }
            });

            this.wsClient.on('operation', (data) => {
                if (data.userId !== this.wsClient.userId) {
                    this.canvasManager.addRemoteOperation(data.operation);
                }
            });

            this.wsClient.on('undo', (data) => {
                if (data.userId !== this.wsClient.userId) {
                    this.canvasManager.undo();
                }
            });

            this.wsClient.on('redo', (data) => {
                if (data.userId !== this.wsClient.userId) {
                    this.canvasManager.redo();
                }
            });

            this.wsClient.on('clear', (data) => {
                if (data.userId !== this.wsClient.userId) {
                    this.canvasManager.clearCanvas();
                }
            });

            this.wsClient.on('cursor', (data) => {
                if (data.userId !== this.wsClient.userId) {
                    this.updateRemoteCursor(data);
                }
            });

            this.wsClient.on('users', (data) => {
                this.updateUserList(data.users);
            });

            this.wsClient.on('sync', (data) => {
                this.canvasManager.syncOperations(data.operations);
            });

        } catch (error) {
            console.error('Failed to connect to WebSocket:', error);
            alert('Failed to connect to server. Please refresh the page.');
        }
    }

    updateRemoteCursor(data) {
        const { userId, username, x, y, color } = data;

        let cursorElement = this.cursors.get(userId);

        if (!cursorElement) {
            cursorElement = document.createElement('div');
            cursorElement.className = 'user-cursor';
            cursorElement.dataset.username = username;
            cursorElement.style.backgroundColor = this.getUserColor(userId);
            this.cursorContainer.appendChild(cursorElement);
            this.cursors.set(userId, cursorElement);

            setTimeout(() => {
                const cursor = this.cursors.get(userId);
                if (cursor) {
                    cursor.remove();
                    this.cursors.delete(userId);
                }
            }, 5000);
        }

        cursorElement.style.left = `${x}px`;
        cursorElement.style.top = `${y}px`;
    }

    updateUserList(users) {
        const userList = document.getElementById('userList');
        const userCount = document.getElementById('userCount');

        userList.innerHTML = '';

        users.forEach(user => {
            const li = document.createElement('li');
            const colorSpan = document.createElement('span');
            colorSpan.className = 'user-color';
            colorSpan.style.backgroundColor = this.getUserColor(user.userId);

            li.appendChild(colorSpan);
            li.appendChild(document.createTextNode(user.username));

            if (user.userId === this.wsClient.userId) {
                li.appendChild(document.createTextNode(' (You)'));
            }

            userList.appendChild(li);
        });

        userCount.querySelector('strong').textContent = users.length;
    }

    getUserColor(userId) {
        const colors = [
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
            '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'
        ];

        let hash = 0;
        for (let i = 0; i < userId.length; i++) {
            hash = userId.charCodeAt(i) + ((hash << 5) - hash);
        }

        return colors[Math.abs(hash) % colors.length];
    }

    throttle(func, delay) {
        let lastCall = 0;
        return function(...args) {
            const now = Date.now();
            if (now - lastCall >= delay) {
                lastCall = now;
                func(...args);
            }
        };
    }
}

new CollaborativeCanvas();
