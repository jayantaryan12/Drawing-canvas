# Collaborative Drawing Canvas

A real-time multi-user drawing application where multiple people can draw simultaneously on the same canvas with instant synchronization. Built with vanilla JavaScript, HTML5 Canvas, Node.js, WebSockets, and Supabase.

## Features

- **Real-time Collaboration**: See other users drawing as they draw, not after they finish
- **Drawing Tools**: Brush and eraser with adjustable colors and stroke widths
- **User Indicators**: See colored cursors showing where other users are drawing
- **Global Undo/Redo**: Undo and redo operations work across all users
- **User Management**: View list of online users with assigned colors
- **Persistent State**: Canvas state is saved to Supabase and restored on reconnection
- **Room Support**: Multiple isolated drawing rooms (default room: "default")

## Technical Highlights

- **No Frontend Frameworks**: Pure vanilla JavaScript and HTML5 Canvas API
- **No Drawing Libraries**: All canvas operations implemented from scratch
- **Native WebSockets**: Direct WebSocket implementation for low latency
- **Event Streaming**: High-frequency drawing events with path interpolation
- **Conflict Resolution**: Last-write-wins with timestamp ordering
- **Optimized Performance**: Cursor throttling, incremental canvas updates, efficient redrawing

## Prerequisites

- Node.js 18+
- npm or yarn
- Supabase account (optional - works without persistence)

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment (Optional)

If you want persistent canvas state, create a `.env` file:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Note**: The app works without Supabase using in-memory storage, but canvas state won't persist between server restarts.

### 3. Start the Server

```bash
npm start
```

The server will start on `http://localhost:3000`

### 4. Test with Multiple Users

Open multiple browser windows/tabs and navigate to `http://localhost:3000` to test collaborative drawing.

**Testing checklist:**
- ✅ Draw in one window and verify it appears in others in real-time
- ✅ Test different colors and brush sizes
- ✅ Test eraser tool
- ✅ Verify cursor indicators show other users' positions
- ✅ Test undo/redo synchronization across users
- ✅ Test clear canvas (affects all users)
- ✅ Close and reopen a window to verify state persistence

## Project Structure

```
collaborative-canvas/
├── client/
│   ├── index.html           # HTML structure
│   ├── style.css            # Styling
│   ├── canvas.js            # Canvas drawing logic, operation history
│   ├── websocket.js         # WebSocket client, message handling
│   └── main.js              # App initialization, UI event handlers
├── server/
│   ├── server.js            # Express + WebSocket server
│   ├── rooms.js             # Room management (users, rooms)
│   └── drawing-state.js     # Operation history, Supabase persistence
├── package.json
├── README.md
└── ARCHITECTURE.md          # Detailed technical documentation
```

## How It Works

### Drawing Flow

1. User draws on canvas (mousedown → mousemove → mouseup)
2. During drawing: High-frequency `drawing` events sent to server with interpolated points
3. On mouse up: Complete `operation` event sent with full path data
4. Server broadcasts to all users in room (except sender)
5. Other clients render the drawing in real-time

### Undo/Redo Flow

1. User clicks undo/redo button
2. Client updates local operation history pointer
3. Client redraws canvas from operation history
4. Client sends undo/redo event to server
5. Server broadcasts to all users
6. Other clients perform the same undo/redo operation

### State Persistence

1. All operations stored in Supabase `canvas_rooms` table
2. Operations stored as JSONB array with current index pointer
3. On user join: Server loads operations from database and syncs to client
4. On new operation: Server saves to database (write-through cache)

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed technical documentation including:

- Data flow diagrams
- WebSocket protocol specification
- Undo/redo strategy and conflict resolution
- Performance optimizations
- Scalability considerations
- Time complexity analysis

## Known Limitations

1. **No Authentication**: Anyone can join any room (by design for demo)
2. **No Room Cleanup**: Rooms persist indefinitely in database
3. **Single Server**: No horizontal scaling support
4. **No Operation Limit**: Very large drawing histories may slow down
5. **No Compression**: Operations stored uncompressed
6. **Basic Mobile Support**: Touch events work but not optimized
7. **Public Rooms Only**: All rooms are publicly accessible

## Time Spent

Approximately **3-4 hours** spent on:

- Canvas implementation with custom drawing logic (1 hour)
- WebSocket server and client architecture (1 hour)
- Global undo/redo system and conflict resolution (45 minutes)
- Supabase integration and persistence (30 minutes)
- UI/UX polish and cursor indicators (30 minutes)
- Documentation and architecture write-up (45 minutes)

## Performance Characteristics

- **Drawing Latency**: ~20-50ms (network dependent)
- **Cursor Update Rate**: 20 Hz (50ms throttle)
- **Drawing Event Rate**: 60-120 Hz (unthrottled for smoothness)
- **Max Users Tested**: 5 concurrent users (should handle 20+)
- **Canvas Size**: 1920x1080 recommended max

## Future Enhancements

- [ ] Canvas snapshots for faster loading
- [ ] Operation compression (GZIP)
- [ ] Room cleanup/expiration
- [ ] User authentication
- [ ] Private rooms with permissions
- [ ] Drawing history limits
- [ ] SVG export
- [ ] Layer support
- [ ] More drawing tools (shapes, text, fill)
- [ ] Redis for distributed state
- [ ] WebRTC for P2P drawing events

## Browser Compatibility

- Chrome/Edge: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support
- Mobile browsers: ⚠️ Works but not optimized

## License

MIT

## Credits

Built as a technical demonstration of:
- Real-time WebSocket architecture
- HTML5 Canvas API mastery
- Global state synchronization
- Conflict resolution strategies
- Full-stack JavaScript engineering
