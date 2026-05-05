const API_BASE = 'http://localhost:3001/api';

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const config = {
    headers: { ...options.headers },
    ...options,
  };

  // Default to application/json if not using FormData
  if (!(config.body instanceof FormData)) {
    config.headers['Content-Type'] = 'application/json';
  }

  if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
    config.body = JSON.stringify(config.body);
  }

  const res = await fetch(url, config);

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  // Students
  getStudents: () => request('/students'),
  getStudent: (id) => request(`/students/${id}`),
  onboard: (data) => request('/students/onboard', { method: 'POST', body: data }),
  updateSchedule: (id, data) => request(`/students/${id}/schedule`, { method: 'PUT', body: data }),
  getReadiness: (id) => request(`/students/${id}/readiness`),
  uploadSchedule: (formData) => request('/students/parse-schedule', { method: 'POST', body: formData }),
  uploadScheduleText: (text, university) => request('/students/parse-schedule-text', { method: 'POST', body: { text, university } }),

  // Suggestions
  generateSuggestion: (studentId) => request('/suggestions/generate', { method: 'POST', body: { student_id: studentId } }),
  acceptSuggestion: (id) => request(`/suggestions/${id}/accept`, { method: 'POST' }),
  declineSuggestion: (id, reason) => request(`/suggestions/${id}/decline`, { method: 'POST', body: { reason } }),
  requestCloserSpot: (id) => request(`/suggestions/${id}/closer-spot`, { method: 'POST' }),
  getStudentSuggestions: (studentId) => request(`/suggestions/student/${studentId}`),
  getEscalation: (studentId) => request(`/suggestions/escalate/${studentId}`, { method: 'POST' }),

  // Interactions
  getInteraction: (id) => request(`/interactions/${id}`),
  getStudentInteractions: (studentId) => request(`/interactions/student/${studentId}`),
  updateInteractionStatus: (id, status) => request(`/interactions/${id}/status`, { method: 'PUT', body: { status } }),
  submitReflection: (interactionId, data) => request(`/interactions/${interactionId}/reflect`, { method: 'POST', body: data }),

  // Anchors
  getStudentAnchors: (studentId) => request(`/anchors/student/${studentId}`),
  createAnchor: (data) => request('/anchors', { method: 'POST', body: data }),
  updateAnchorHealth: (id) => request(`/anchors/${id}/health`, { method: 'POST' }),

  // Dashboard
  getDashboard: () => request('/dashboard/overview'),

  // Calendar — returns a URL string (not a fetch), to be opened or shared
  getCalendarUrl: (interactionId) => `${API_BASE}/interactions/${interactionId}/calendar.ics`,

  // Chat
  getChatMessages: (interactionId, studentId) =>
    request(`/chat/${interactionId}/messages?student_id=${encodeURIComponent(studentId)}`),
  sendChatMessage: (interactionId, studentId, body) =>
    request(`/chat/${interactionId}/messages`, { method: 'POST', body: { student_id: studentId, body } }),
  getChatGuide: (interactionId, studentId) =>
    request(`/chat/${interactionId}/guide?student_id=${encodeURIComponent(studentId)}`),
};
