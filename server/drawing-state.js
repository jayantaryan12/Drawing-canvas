import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

export class DrawingStateManager {
    constructor() {
        this.inMemoryState = new Map();
        this.currentIndex = new Map();

        const supabaseUrl = process.env.VITE_SUPABASE_URL;
        const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

        if (supabaseUrl && supabaseKey) {
            this.supabase = createClient(supabaseUrl, supabaseKey);
            this.usePersistence = true;
            console.log('Supabase persistence enabled');
        } else {
            this.supabase = null;
            this.usePersistence = false;
            console.log('Supabase not configured, using in-memory storage only');
        }
    }

    async addOperation(roomId, operation) {
        if (!this.inMemoryState.has(roomId)) {
            this.inMemoryState.set(roomId, []);
            this.currentIndex.set(roomId, -1);
        }

        const operations = this.inMemoryState.get(roomId);
        const currentIdx = this.currentIndex.get(roomId);

        operations.splice(currentIdx + 1);
        operations.push(operation);
        this.currentIndex.set(roomId, operations.length - 1);

        if (this.usePersistence) {
            try {
                await this.saveToDatabase(roomId, operations);
            } catch (error) {
                console.error('Error saving to database:', error);
            }
        }

        return operation;
    }

    async undo(roomId) {
        const currentIdx = this.currentIndex.get(roomId) ?? -1;

        if (currentIdx < 0) return null;

        this.currentIndex.set(roomId, currentIdx - 1);

        if (this.usePersistence) {
            try {
                const operations = this.inMemoryState.get(roomId) || [];
                await this.saveToDatabase(roomId, operations, currentIdx - 1);
            } catch (error) {
                console.error('Error saving undo to database:', error);
            }
        }

        return true;
    }

    async redo(roomId) {
        const operations = this.inMemoryState.get(roomId) || [];
        const currentIdx = this.currentIndex.get(roomId) ?? -1;

        if (currentIdx >= operations.length - 1) return null;

        this.currentIndex.set(roomId, currentIdx + 1);

        if (this.usePersistence) {
            try {
                await this.saveToDatabase(roomId, operations, currentIdx + 1);
            } catch (error) {
                console.error('Error saving redo to database:', error);
            }
        }

        return true;
    }

    async clear(roomId) {
        const clearOp = {
            type: 'clear',
            timestamp: Date.now()
        };

        if (!this.inMemoryState.has(roomId)) {
            this.inMemoryState.set(roomId, []);
            this.currentIndex.set(roomId, -1);
        }

        const operations = this.inMemoryState.get(roomId);
        const currentIdx = this.currentIndex.get(roomId);

        operations.splice(currentIdx + 1);
        operations.push(clearOp);
        this.currentIndex.set(roomId, operations.length - 1);

        if (this.usePersistence) {
            try {
                await this.saveToDatabase(roomId, operations);
            } catch (error) {
                console.error('Error saving clear to database:', error);
            }
        }

        return clearOp;
    }

    async getOperations(roomId) {
        if (this.usePersistence) {
            try {
                const { data, error } = await this.supabase
                    .from('canvas_rooms')
                    .select('operations, current_index')
                    .eq('room_id', roomId)
                    .maybeSingle();

                if (error) {
                    console.error('Error fetching from database:', error);
                } else if (data) {
                    this.inMemoryState.set(roomId, data.operations || []);
                    this.currentIndex.set(roomId, data.current_index ?? -1);

                    return (data.operations || []).slice(0, (data.current_index ?? -1) + 1);
                }
            } catch (error) {
                console.error('Error loading from database:', error);
            }
        }

        const operations = this.inMemoryState.get(roomId) || [];
        const currentIdx = this.currentIndex.get(roomId) ?? -1;

        return operations.slice(0, currentIdx + 1);
    }

    async saveToDatabase(roomId, operations, currentIdx = null) {
        if (!this.supabase) return;

        const idx = currentIdx !== null ? currentIdx : (this.currentIndex.get(roomId) ?? -1);

        try {
            const { error } = await this.supabase
                .from('canvas_rooms')
                .upsert({
                    room_id: roomId,
                    operations: operations,
                    current_index: idx,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'room_id'
                });

            if (error) {
                console.error('Error upserting to database:', error);
            }
        } catch (error) {
            console.error('Error in saveToDatabase:', error);
        }
    }

    getRoomState(roomId) {
        return {
            operations: this.inMemoryState.get(roomId) || [],
            currentIndex: this.currentIndex.get(roomId) ?? -1
        };
    }
}
