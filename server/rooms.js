export class RoomManager {
    constructor() {
        this.rooms = new Map();
    }

    addUser(roomId, user) {
        if (!this.rooms.has(roomId)) {
            this.rooms.set(roomId, new Map());
        }

        const room = this.rooms.get(roomId);
        room.set(user.userId, user);

        console.log(`Room ${roomId} now has ${room.size} users`);
    }

    removeUser(roomId, userId) {
        if (!this.rooms.has(roomId)) return;

        const room = this.rooms.get(roomId);
        room.delete(userId);

        if (room.size === 0) {
            this.rooms.delete(roomId);
            console.log(`Room ${roomId} is now empty and removed`);
        } else {
            console.log(`Room ${roomId} now has ${room.size} users`);
        }
    }

    getRoomUsers(roomId) {
        if (!this.rooms.has(roomId)) return [];

        const room = this.rooms.get(roomId);
        return Array.from(room.values());
    }

    getUsers(roomId) {
        return this.getRoomUsers(roomId).map(user => ({
            userId: user.userId,
            username: user.username
        }));
    }

    getUserCount(roomId) {
        if (!this.rooms.has(roomId)) return 0;
        return this.rooms.get(roomId).size;
    }

    getAllRooms() {
        return Array.from(this.rooms.keys());
    }

    getRoomInfo(roomId) {
        return {
            roomId,
            userCount: this.getUserCount(roomId),
            users: this.getUsers(roomId)
        };
    }
}
