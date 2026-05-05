import { callAI } from './client.js';
import { CONVERSATION_GUIDE_PROMPT } from './prompts.js';

/**
 * Generate a concrete conversation guide for two matched students.
 * Returns opening line, 3 specific topics with exact "how to say it" scripts,
 * a next-step for each topic, and a closing move to set up the second anchor.
 *
 * @param {Object} studentA     - The requesting student's DB row
 * @param {Object} studentB     - The matched peer's DB row
 * @param {Object} interaction  - The interaction row (location, purpose, duration, scheduled_at)
 */
export async function generateConversationGuide(studentA, studentB, interaction) {
  const coursesA = JSON.parse(studentA.academic_contexts || '[]');
  const coursesB = JSON.parse(studentB.academic_contexts || '[]');

  // Find genuinely shared courses between the two students
  const sharedCourses = coursesA
    .filter(ca => coursesB.some(cb => cb.course === ca.course))
    .map(c => ({ course: c.course, section: c.section, time: c.time, building: c.building }));

  const userMessage = {
    student_a: {
      first_name: studentA.name.split(' ')[0],
      cohort_type: studentA.cohort_type,
      transfer_status: Boolean(studentA.transfer_status),
      commuter: Boolean(studentA.commuter_flag),
      courses: coursesA.map(c => c.course),
      comfort_preferences: JSON.parse(studentA.comfort_preferences || '{}'),
      interaction_preferences: JSON.parse(studentA.interaction_preferences || '{}')
    },
    student_b: {
      first_name: studentB.name.split(' ')[0],
      cohort_type: studentB.cohort_type,
      transfer_status: Boolean(studentB.transfer_status),
      commuter: Boolean(studentB.commuter_flag),
      courses: coursesB.map(c => c.course),
      comfort_preferences: JSON.parse(studentB.comfort_preferences || '{}'),
      interaction_preferences: JSON.parse(studentB.interaction_preferences || '{}')
    },
    interaction: {
      shared_courses: sharedCourses,
      location: interaction.location || 'TBD',
      purpose: interaction.purpose || 'recap',
      duration_minutes: interaction.duration_minutes || 15,
      scheduled_at: interaction.scheduled_at || 'TBD'
    }
  };

  // Deterministic fallback based purely on shared course data
  const fallback = () => {
    const primaryCourse = sharedCourses[0]?.course || 'your shared class';
    const nameB = studentB.name.split(' ')[0];
    const nameA = studentA.name.split(' ')[0];

    return {
      opening_line: `Hey, I think we are both in ${primaryCourse} — did today's material make sense to you?`,
      shared_anchor: `Both in ${primaryCourse} at the same time, which gives them a real reason to talk.`,
      topics: [
        {
          label: "Today's class",
          why: `They are both in ${primaryCourse} so any question about today's content is immediately relevant.`,
          how_to_start: `What did you think of today's ${primaryCourse}? I got a bit lost halfway through.`,
          next_step: `If they respond, ask what study approach works for them. That gives you a reason to meet again before the next assignment.`
        },
        {
          label: 'Assignments',
          why: `Shared deadlines create a practical reason to coordinate now and again before the next one.`,
          how_to_start: `Are you starting the next assignment already or waiting until closer to the deadline?`,
          next_step: `If you are on similar timelines, mention it would be useful to check answers together before it is due.`
        },
        {
          label: 'Routine at this spot',
          why: `Both are here right now, making it easy to reference whether either of them is here regularly.`,
          how_to_start: `Do you usually come here after ${primaryCourse} or is today different?`,
          next_step: `If they say yes, say you will probably be here next week too. That plants the seed for a second meeting with no commitment required.`
        }
      ],
      closing_move: `Before leaving, mention you will probably be at ${interaction.location || 'this spot'} after class next week too.`
    };
  };

  return callAI({
    systemPrompt: CONVERSATION_GUIDE_PROMPT,
    userMessage,
    temperature: 0.5,
    maxTokens: 900,
    fallback
  });
}
