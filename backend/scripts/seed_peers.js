import { getDb } from '../src/db/connection.js';
import { randomUUID } from 'crypto';

const db = getDb();

const university = 'University of Wisconsin - Madison';
const courseCode = 'CS 400';

const peers = [
  {
    name: 'Alex Rivera',
    email: 'alex@example.edu',
    cohort_type: 'transfer',
    courses: [
      { course: courseCode, section: 'A', days: ['Mon', 'Wed', 'Fri'], time: '10:00', endTime: '11:15', building: 'Tech Center' },
      { course: 'MATH 222', section: 'B', days: ['Tue', 'Thu'], time: '13:00', endTime: '14:15', building: 'Van Vleck' }
    ]
  },
  {
    name: 'Jordan Smith',
    email: 'jordan@example.edu',
    cohort_type: 'new',
    courses: [
      { course: courseCode, section: 'A', days: ['Mon', 'Wed', 'Fri'], time: '10:00', endTime: '11:15', building: 'Tech Center' },
      { course: 'PSYCH 202', section: 'C', days: ['Mon', 'Wed'], time: '14:30', endTime: '15:45', building: 'Psych Hall' }
    ]
  },
  {
    name: 'Casey Chen',
    email: 'casey@example.edu',
    cohort_type: 'new',
    courses: [
      { course: courseCode, section: 'A', days: ['Mon', 'Wed', 'Fri'], time: '10:00', endTime: '11:15', building: 'Tech Center' },
      { course: 'ECON 101', section: 'A', days: ['Tue', 'Thu'], time: '09:30', endTime: '10:45', building: 'Social Sciences' }
    ]
  }
];

console.log(`Seeding 3 peers for ${courseCode} at ${university}...`);

for (const p of peers) {
  const id = `s-${randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO students (id, name, email, university, cohort_type, academic_contexts, interaction_preferences, onboarded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `).run(
    id,
    p.name,
    p.email,
    university,
    p.cohort_type,
    JSON.stringify(p.courses),
    JSON.stringify({ format: 'pair', type: 'study_anchor' })
  );
  console.log(`Created peer: ${p.name} (${id})`);
}

console.log('Seeding complete.');
process.exit(0);
