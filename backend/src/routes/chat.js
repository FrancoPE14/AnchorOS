import { Router } from 'express';
import { getDb } from '../db/connection.js';
import { generateConversationGuide } from '../ai/conversationGuide.js';


const router = Router();

/**
 * POST /api/chat/:interactionId/init
 * Idempotently create a chat room for the given interaction.
 * Called automatically when a suggestion is accepted.
 */
router.post('/:interactionId/init', (req, res, next) => {
  try {
    const db = getDb();
    const { interactionId } = req.params;

    const interaction = db.prepare('SELECT id FROM interactions WHERE id = ?').get(interactionId);
    if (!interaction) return res.status(404).json({ error: 'Interaction not found' });

    const roomId = `chat-${interactionId}`;
    db.prepare(`
      INSERT OR IGNORE INTO chat_rooms (id, interaction_id) VALUES (?, ?)
    `).run(roomId, interactionId);

    const room = db.prepare('SELECT * FROM chat_rooms WHERE id = ?').get(roomId);
    res.json(room);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/chat/:interactionId/messages?student_id=X
 * Returns all messages for the room.
 * Each message includes:
 *   - sender_display: "<FirstName> (<cohort_type>)" — no email, no ID
 *   - is_mine: boolean, based on student_id query param
 *   - body, sent_at
 *
 * If student_id is not a participant in the interaction, returns 403.
 */
router.get('/:interactionId/messages', (req, res, next) => {
  try {
    const db = getDb();
    const { interactionId } = req.params;
    const { student_id } = req.query;

    if (!student_id) return res.status(400).json({ error: 'student_id query param required' });

    // Verify student is a participant
    const interaction = db.prepare('SELECT participants FROM interactions WHERE id = ?').get(interactionId);
    if (!interaction) return res.status(404).json({ error: 'Interaction not found' });

    const participantIds = JSON.parse(interaction.participants || '[]');
    if (!participantIds.includes(student_id)) {
      return res.status(403).json({ error: 'You are not a participant in this interaction' });
    }

    const roomId = `chat-${interactionId}`;

    // Ensure room exists
    db.prepare('INSERT OR IGNORE INTO chat_rooms (id, interaction_id) VALUES (?, ?)').run(roomId, interactionId);

    const rawMessages = db.prepare(`
      SELECT cm.id, cm.sender_id, cm.body, cm.sent_at,
             s.name AS sender_name, s.cohort_type AS sender_cohort
      FROM chat_messages cm
      JOIN students s ON cm.sender_id = s.id
      WHERE cm.room_id = ?
      ORDER BY cm.sent_at ASC, cm.id ASC
    `).all(roomId);

    const messages = rawMessages.map(m => ({
      id: m.id,
      sender_display: `${m.sender_name.split(' ')[0]} (${m.sender_cohort})`,
      is_mine: m.sender_id === student_id,
      body: m.body,
      sent_at: m.sent_at
    }));

    // Return participant display info so the UI can show who you're chatting with
    const others = participantIds
      .filter(pid => pid !== student_id)
      .map(pid => {
        const s = db.prepare('SELECT name, cohort_type FROM students WHERE id = ?').get(pid);
        if (!s) return null;
        return { display: `${s.name.split(' ')[0]} (${s.cohort_type})` };
      })
      .filter(Boolean);

    res.json({ messages, participants: others });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/chat/:interactionId/messages
 * Body: { student_id, body }
 * Validates the student is a participant, inserts the message, returns it.
 */
router.post('/:interactionId/messages', (req, res, next) => {
  try {
    const db = getDb();
    const { interactionId } = req.params;
    const { student_id, body } = req.body;

    if (!student_id || !body?.trim()) {
      return res.status(400).json({ error: 'student_id and body are required' });
    }

    const interaction = db.prepare('SELECT participants FROM interactions WHERE id = ?').get(interactionId);
    if (!interaction) return res.status(404).json({ error: 'Interaction not found' });

    const participantIds = JSON.parse(interaction.participants || '[]');
    if (!participantIds.includes(student_id)) {
      return res.status(403).json({ error: 'You are not a participant in this interaction' });
    }

    const roomId = `chat-${interactionId}`;
    db.prepare('INSERT OR IGNORE INTO chat_rooms (id, interaction_id) VALUES (?, ?)').run(roomId, interactionId);

    const result = db.prepare(`
      INSERT INTO chat_messages (room_id, sender_id, body) VALUES (?, ?, ?)
    `).run(roomId, student_id, body.trim());

    const sender = db.prepare('SELECT name, cohort_type FROM students WHERE id = ?').get(student_id);

    res.status(201).json({
      id: result.lastInsertRowid,
      sender_display: `${sender.name.split(' ')[0]} (${sender.cohort_type})`,
      is_mine: true,
      body: body.trim(),
      sent_at: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/chat/:interactionId/guide?student_id=X
 * Returns an AI-generated conversation guide:
 *   - opening_line: exact sentence to say on arrival
 *   - topics[]: 3 topics, each with label, why, how_to_start, next_step
 *   - closing_move: how to plant the seed for a second meeting
 *   - shared_anchor: one-line summary of the genuine overlap
 *
 * Results are cached in the DB so the AI is only called once per room.
 */
router.get('/:interactionId/guide', async (req, res, next) => {
  try {
    const db = getDb();
    const { interactionId } = req.params;
    const { student_id } = req.query;

    if (!student_id) return res.status(400).json({ error: 'student_id query param required' });

    const interaction = db.prepare('SELECT * FROM interactions WHERE id = ?').get(interactionId);
    if (!interaction) return res.status(404).json({ error: 'Interaction not found' });

    const participantIds = JSON.parse(interaction.participants || '[]');
    if (!participantIds.includes(student_id)) {
      return res.status(403).json({ error: 'You are not a participant in this interaction' });
    }

    const roomId = `chat-${interactionId}`;

    // Add guide_json column if it doesn't exist yet (safe migration)
    try {
      db.exec('ALTER TABLE chat_rooms ADD COLUMN guide_json TEXT');
    } catch {
      // Column already exists — fine
    }

    // Return cached guide if available
    const room = db.prepare('SELECT guide_json FROM chat_rooms WHERE id = ?').get(roomId);
    if (room?.guide_json) {
      return res.json(JSON.parse(room.guide_json));
    }

    // Load both student profiles
    const [idA, idB] = participantIds;
    const studentA = db.prepare('SELECT * FROM students WHERE id = ?').get(idA);
    const studentB = db.prepare('SELECT * FROM students WHERE id = ?').get(idB);

    if (!studentA || !studentB) {
      return res.status(404).json({ error: 'One or more participants not found' });
    }

    // Generate guide via AI
    const guide = await generateConversationGuide(studentA, studentB, interaction);

    // Cache the result
    db.prepare('UPDATE chat_rooms SET guide_json = ? WHERE id = ?').run(JSON.stringify(guide), roomId);

    res.json(guide);
  } catch (err) {
    next(err);
  }
});

export default router;
