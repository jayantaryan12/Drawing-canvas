export class WebSocketClient {
    constructor(url, roomId = 'default') {
        this.url = url;
        this.roomId = roomId;
        this.ws = null;
        this.userId = this.generateUserId();
        this.username = `User${Math.floor(Math.random() * 1000)}`;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;

        this.eventHandlers = {
            'open': [],
            'close': [],
            'error': [],
            'drawing': [],
            'operation': [],
            'undo': [],
            'redo': [],
            'clear': [],
            'cursor': [],
            'users': [],
            'sync': []
        };
    }

    generateUserId() {
        return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    connect() {
        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(this.url);

                this.ws.onopen = () => {
                    console.log('WebSocket connected');
                    this.reconnectAttempts = 0;

                    this.send('join', {
                        roomId: this.roomId,
                        userId: this.userId,
                        username: this.username
                    });

                    this.emit('open');
                    resolve();
                };

                this.ws.onmessage = (event) => {
                    try {
                        const message = JSON.parse(event.data);
                        this.handleMessage(message);
                    } catch (error) {
                        console.error('Error parsing message:', error);
                    }
                };

                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    this.emit('error', error);
                    reject(error);
                };

                this.ws.onclose = () => {
                    console.log('WebSocket disconnected');
                    this.emit('close');
                    this.attemptReconnect();
                };
            } catch (error) {
                reject(error);
            }
        });
    }

    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('Max reconnection attempts reached');
            return;
        }

        this.reconnectAttempts++;
        const delay = this.reconnectDelay * this.reconnectAttempts;

        console.log(`Reconnecting in ${delay}ms... (Attempt ${this.reconnectAttempts})`);

        setTimeout(() => {
            this.connect().catch(err => {
                console.error('Reconnection failed:', err);
            });
        }, delay);
    }

    handleMessage(message) {
        const { type, data } = message;

        switch (type) {
            case 'drawing':
                this.emit('drawing', data);
                break;
            case 'operation':
                this.emit('operation', data);
                break;
            case 'undo':
                this.emit('undo', data);
                break;
            case 'redo':
                this.emit('redo', data);
                break;
            case 'clear':
                this.emit('clear', data);
                break;
            case 'cursor':
                this.emit('cursor', data);
                break;
            case 'users':
                this.emit('users', data);
                break;
            case 'sync':
                this.emit('sync', data);
                break;
            default:
                console.warn('Unknown message type:', type);
        }
    }

    send(type, data) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type, data }));
        } else {
            console.warn('WebSocket not connected, cannot send message');
        }
    }

    sendDrawing(pathData) {
        this.send('drawing', {
            userId: this.userId,
            ...pathData
        });
    }

    sendOperation(operation) {
        this.send('operation', {
            userId: this.userId,
            operation
        });
    }

    sendUndo() {
        this.send('undo', {
            userId: this.userId
        });
    }

    sendRedo() {
        this.send('redo', {
            userId: this.userId
        });
    }

    sendClear() {
        this.send('clear', {
            userId: this.userId
        });
    }

    sendCursor(x, y) {
        this.send('cursor', {
            userId: this.userId,
            username: this.username,
            x,
            y
        });
    }

    on(event, handler) {
        if (this.eventHandlers[event]) {
            this.eventHandlers[event].push(handler);
        }
    }

    emit(event, data) {
        if (this.eventHandlers[event]) {
            this.eventHandlers[event].forEach(handler => handler(data));
        }
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }
}
