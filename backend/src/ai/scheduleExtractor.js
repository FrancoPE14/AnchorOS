import { callAI } from './client.js';
import { SCHEDULE_EXTRACTION_PROMPT } from './prompts.js';

/**
 * Extracts structured course data from raw PDF schedule text.
 * @param {string} rawText - The text parsed from the uploaded PDF.
 * @returns {Promise<Array>} Array of course objects: { course, days, time, endTime, building }
 */
export async function extractScheduleFromText(rawText, university) {
  if (!rawText || rawText.trim().length === 0) {
    return [];
  }

  const userMessage = {
    university: university || 'Unknown',
    schedule_text: rawText.substring(0, 15000) // limit length just in case
  };

  const fallback = () => {
    return { courses: [] }; // If AI fails, return empty
  };

  const result = await callAI({
    systemPrompt: SCHEDULE_EXTRACTION_PROMPT,
    userMessage,
    temperature: 0.1, // low temperature for extraction
    maxTokens: 1000,
    fallback
  });

  return result.courses || [];
}
