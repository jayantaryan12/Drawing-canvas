/*
  # Create Canvas Rooms Table

  1. New Tables
    - `canvas_rooms`
      - `id` (uuid, primary key) - Unique identifier for the room
      - `room_id` (text, unique) - Human-readable room identifier
      - `operations` (jsonb) - Array of drawing operations (strokes, clears, etc.)
      - `current_index` (integer) - Current position in operation history for undo/redo
      - `created_at` (timestamptz) - Timestamp when room was created
      - `updated_at` (timestamptz) - Timestamp of last update

  2. Security
    - Enable RLS on `canvas_rooms` table
    - Add policy for authenticated and anonymous users to read/write room data
    - Public rooms allow any user to collaborate

  3. Indexes
    - Index on `room_id` for fast lookups
    - Index on `updated_at` for cleanup queries

  4. Notes
    - Operations are stored as JSONB for efficient querying and updates
    - Each operation contains: type, tool, color, size, path, timestamp
    - Current index tracks undo/redo state
    - Rooms persist indefinitely until manually cleaned
*/

CREATE TABLE IF NOT EXISTS canvas_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id text UNIQUE NOT NULL,
  operations jsonb DEFAULT '[]'::jsonb,
  current_index integer DEFAULT -1,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_canvas_rooms_room_id ON canvas_rooms(room_id);
CREATE INDEX IF NOT EXISTS idx_canvas_rooms_updated_at ON canvas_rooms(updated_at);

ALTER TABLE canvas_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read canvas rooms"
  ON canvas_rooms
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can insert canvas rooms"
  ON canvas_rooms
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update canvas rooms"
  ON canvas_rooms
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete canvas rooms"
  ON canvas_rooms
  FOR DELETE
  USING (true);
