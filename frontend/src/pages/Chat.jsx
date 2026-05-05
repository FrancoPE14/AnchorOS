import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';

const POLL_INTERVAL_MS = 3000;

export default function Chat() {
  const navigate = useNavigate();
  const location = useLocation();
  const interactionId = location.state?.interactionId;
  const studentId = location.state?.studentId || localStorage.getItem('anchor_student_id');

  const [messages, setMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [guide, setGuide] = useState(null);
  const [guideLoading, setGuideLoading] = useState(true);
  const [guideOpen, setGuideOpen] = useState(true);      // collapsed after first message sent
  const [activeTopic, setActiveTopic] = useState(null);  // expanded topic index

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!interactionId || !studentId) navigate('/');
  }, [interactionId, studentId, navigate]);

  // Load messages (initial + polling)
  const fetchMessages = useCallback(async () => {
    try {
      const data = await api.getChatMessages(interactionId, studentId);
      setMessages(data.messages || []);
      setParticipants(data.participants || []);
      setLoaded(true);
    } catch (err) {
      if (!loaded) setError('Could not load the chat. Make sure you are a participant in this anchor.');
    }
  }, [interactionId, studentId, loaded]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);
  useEffect(() => {
    const id = setInterval(fetchMessages, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [fetchMessages]);

  // Load guide once on mount
  useEffect(() => {
    if (!interactionId || !studentId) return;
    api.getChatGuide(interactionId, studentId)
      .then(g => { setGuide(g); setGuideLoading(false); })
      .catch(() => setGuideLoading(false));
  }, [interactionId, studentId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Tap a topic's "how_to_start" → prefill input
  function handleUseTopic(topicText) {
    setInput(topicText);
    setGuideOpen(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!input.trim() || sending) return;

    setSending(true);
    const body = input.trim();
    setInput('');
    setGuideOpen(false); // collapse guide after first send

    try {
      const msg = await api.sendChatMessage(interactionId, studentId, body);
      setMessages(prev => [...prev, msg]);
    } catch {
      setInput(body);
      setError('Message failed to send. Try again.');
      setTimeout(() => setError(null), 3000);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  const otherName = participants[0]?.display || 'your match';

  if (!loaded && !error) {
    return (
      <div className="loading animate-in">
        <div className="loading-spinner" />
        <p>Opening chat</p>
      </div>
    );
  }

  if (error && !loaded) {
    return (
      <div className="animate-in" style={{ textAlign: 'center', marginTop: '64px' }}>
        <div style={{ fontSize: '2rem', marginBottom: '12px' }}>⚠️</div>
        <h3 style={{ marginBottom: '8px' }}>Can&apos;t open chat</h3>
        <p style={{ color: 'var(--text-muted)', maxWidth: '280px', margin: '0 auto 24px' }}>{error}</p>
        <button className="btn btn-primary" onClick={() => navigate(-1)}>Go back</button>
      </div>
    );
  }

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 80px)' }}>

      {/* ── Header ── */}
      <div style={{ padding: '16px 0 10px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: 'none', border: 'none', color: 'var(--text-muted)',
            cursor: 'pointer', fontSize: '0.85rem', padding: '0 0 8px',
            fontFamily: 'var(--font)', display: 'flex', alignItems: 'center', gap: '4px'
          }}
        >← Back</button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: 'var(--accent-soft)', border: '1px solid var(--border-accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', flexShrink: 0
          }}>⚓</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{otherName}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Anchor coordination chat</div>
          </div>
          {/* Toggle guide button */}
          <button
            id="chat-toggle-guide"
            onClick={() => setGuideOpen(o => !o)}
            title={guideOpen ? 'Hide topics' : 'Show conversation topics'}
            style={{
              marginLeft: 'auto',
              background: guideOpen ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              border: `1px solid ${guideOpen ? 'var(--border-accent)' : 'var(--border)'}`,
              borderRadius: '9999px',
              padding: '5px 12px',
              fontSize: '0.75rem',
              fontWeight: 600,
              color: guideOpen ? 'var(--accent)' : 'var(--text-muted)',
              cursor: 'pointer',
              fontFamily: 'var(--font)',
              transition: 'all 200ms ease',
              whiteSpace: 'nowrap'
            }}
          >
            {guideOpen ? 'Hide topics ↑' : 'Topics 💬'}
          </button>
        </div>

        {/* Privacy notice */}
        <div style={{
          marginTop: '10px', padding: '7px 12px',
          background: 'rgba(94,196,182,0.05)', border: '1px solid rgba(94,196,182,0.12)',
          borderRadius: '8px', fontSize: '0.72rem', color: 'var(--text-muted)',
          display: 'flex', alignItems: 'center', gap: '6px'
        }}>
          <span>🔒</span>
          <span>Only your first name and student type are visible here.</span>
        </div>
      </div>

      {/* ── Conversation Guide Panel ── */}
      {guideOpen && (
        <div style={{
          flexShrink: 0, overflowY: 'auto', maxHeight: '55vh',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-secondary)',
          animation: 'fadeIn 0.3s ease both'
        }}>
          {guideLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '16px' }}>
              <div className="loading-spinner" style={{ width: '18px', height: '18px', borderWidth: '2px' }} />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Building your conversation guide…</span>
            </div>
          ) : guide ? (
            <div style={{ padding: '12px 0' }}>

              {/* Shared anchor pill */}
              {guide.shared_anchor && (
                <div style={{
                  margin: '0 0 10px', padding: '8px 14px',
                  background: 'rgba(94,196,182,0.08)',
                  borderLeft: '3px solid var(--accent)',
                  fontSize: '0.8rem', color: 'var(--accent)', lineHeight: 1.5
                }}>
                  {guide.shared_anchor}
                </div>
              )}

              {/* Opening line */}
              {guide.opening_line && (
                <div style={{ marginBottom: '10px' }}>
                  <div style={{
                    fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)',
                    textTransform: 'uppercase', letterSpacing: '0.07em',
                    padding: '0 0 4px'
                  }}>
                    Say when you arrive
                  </div>
                  <button
                    id="guide-opening-line"
                    onClick={() => handleUseTopic(guide.opening_line)}
                    style={{
                      width: '100%', textAlign: 'left', background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)', borderRadius: '10px',
                      padding: '10px 14px', cursor: 'pointer',
                      fontFamily: 'var(--font)', fontSize: '0.88rem',
                      color: 'var(--text-primary)', lineHeight: 1.5,
                      transition: 'all 200ms ease', display: 'flex', alignItems: 'flex-start', gap: '8px'
                    }}
                    onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--border-accent)'; e.currentTarget.style.background = 'var(--bg-card-hover)'; }}
                    onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-elevated)'; }}
                  >
                    <span style={{ fontSize: '1rem', flexShrink: 0, marginTop: '1px' }}>💬</span>
                    <span>"{guide.opening_line}"</span>
                  </button>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', padding: '4px 4px 0', fontStyle: 'italic' }}>
                    Tap to use as your first message
                  </div>
                </div>
              )}

              {/* Topics */}
              {Array.isArray(guide.topics) && guide.topics.length > 0 && (
                <div>
                  <div style={{
                    fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)',
                    textTransform: 'uppercase', letterSpacing: '0.07em',
                    padding: '4px 0 8px'
                  }}>
                    What to talk about
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {guide.topics.map((topic, i) => (
                      <TopicCard
                        key={i}
                        index={i}
                        topic={topic}
                        isOpen={activeTopic === i}
                        onToggle={() => setActiveTopic(activeTopic === i ? null : i)}
                        onUse={() => handleUseTopic(topic.how_to_start)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Closing move */}
              {guide.closing_move && (
                <div style={{
                  marginTop: '10px', padding: '10px 14px',
                  background: 'rgba(232,168,72,0.07)',
                  border: '1px solid rgba(232,168,72,0.2)',
                  borderRadius: '10px'
                }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--amber)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '4px' }}>
                    Before you leave
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                    {guide.closing_move}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: '14px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Could not load suggestions. You can still chat freely.
            </div>
          )}
        </div>
      )}

      {/* ── Messages area ── */}
      <div style={{
        flex: 1, overflowY: 'auto', padding: '16px 0',
        display: 'flex', flexDirection: 'column', gap: '10px'
      }}>
        {messages.length === 0 && !guideOpen && (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            textAlign: 'center', paddingTop: '40px'
          }}>
            <div style={{ fontSize: '2rem', marginBottom: '12px', opacity: 0.4 }}>💬</div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: '240px' }}>
              Confirm you&apos;ll both be there. Pick a topic above to start.
            </p>
          </div>
        )}

        {messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)}

        {error && (
          <div style={{
            alignSelf: 'center', padding: '6px 14px',
            background: 'rgba(232,124,90,0.12)', border: '1px solid rgba(232,124,90,0.3)',
            borderRadius: '9999px', fontSize: '0.8rem', color: 'var(--health-stalled)'
          }}>
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── Input bar ── */}
      <form
        onSubmit={handleSend}
        style={{
          flexShrink: 0, display: 'flex', gap: '8px',
          padding: '12px 0 8px', borderTop: '1px solid var(--border)'
        }}
      >
        <input
          ref={inputRef}
          id="chat-input"
          type="text"
          className="form-input"
          placeholder={`Message ${otherName.split(' ')[0]}…`}
          value={input}
          onChange={e => setInput(e.target.value)}
          maxLength={400}
          autoComplete="off"
          style={{ flex: 1 }}
        />
        <button
          id="chat-send"
          type="submit"
          disabled={!input.trim() || sending}
          className="btn btn-primary"
          style={{ padding: '12px 20px', flexShrink: 0 }}
        >
          {sending ? '…' : '↑'}
        </button>
      </form>
    </div>
  );
}

/* ── Topic card ── */
function TopicCard({ index, topic, isOpen, onToggle, onUse }) {
  const colors = ['var(--accent)', 'var(--amber)', '#a78bfa'];
  const color = colors[index % colors.length];

  return (
    <div style={{
      border: `1px solid ${isOpen ? color : 'var(--border)'}`,
      borderRadius: '10px',
      background: isOpen ? 'var(--bg-card)' : 'var(--bg-elevated)',
      overflow: 'hidden',
      transition: 'all 200ms ease'
    }}>
      {/* Header row */}
      <button
        onClick={onToggle}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
          padding: '10px 14px', background: 'none', border: 'none',
          cursor: 'pointer', fontFamily: 'var(--font)', textAlign: 'left'
        }}
      >
        <div style={{
          width: '22px', height: '22px', borderRadius: '50%', flexShrink: 0,
          background: `${color}22`, display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, color
        }}>
          {index + 1}
        </div>
        <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)', flex: 1 }}>
          {topic.label}
        </span>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{isOpen ? '▲' : '▼'}</span>
      </button>

      {/* Expanded body */}
      {isOpen && (
        <div style={{ padding: '0 14px 14px' }}>
          {/* Why this topic */}
          {topic.why && (
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: '0 0 10px' }}>
              {topic.why}
            </p>
          )}

          {/* How to start */}
          {topic.how_to_start && (
            <div style={{ marginBottom: '10px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>
                How to say it
              </div>
              <div style={{
                padding: '10px 12px',
                background: `${color}0d`,
                border: `1px solid ${color}33`,
                borderRadius: '8px',
                fontSize: '0.88rem',
                color: 'var(--text-primary)',
                lineHeight: 1.5,
                fontStyle: 'italic'
              }}>
                "{topic.how_to_start}"
              </div>
            </div>
          )}

          {/* Next step */}
          {topic.next_step && (
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>
                Next step
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                {topic.next_step}
              </p>
            </div>
          )}

          {/* Use as message button */}
          <button
            id={`guide-topic-use-${index}`}
            onClick={onUse}
            style={{
              width: '100%', padding: '9px 14px',
              background: color, color: index === 1 ? '#1a1200' : 'var(--text-inverse)',
              border: 'none', borderRadius: '9999px',
              fontSize: '0.82rem', fontWeight: 600,
              cursor: 'pointer', fontFamily: 'var(--font)',
              transition: 'opacity 200ms ease'
            }}
            onMouseOver={e => e.currentTarget.style.opacity = '0.85'}
            onMouseOut={e => e.currentTarget.style.opacity = '1'}
          >
            Use this to start
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Message bubble ── */
function MessageBubble({ msg }) {
  const isMe = msg.is_mine;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', gap: '3px' }}>
      {!isMe && (
        <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--accent)', paddingLeft: '4px', letterSpacing: '0.02em' }}>
          {msg.sender_display}
        </div>
      )}
      <div style={{
        maxWidth: '78%', padding: '10px 14px',
        borderRadius: isMe ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
        background: isMe ? 'linear-gradient(135deg, var(--accent), var(--accent-hover))' : 'var(--bg-elevated)',
        color: isMe ? 'var(--text-inverse)' : 'var(--text-primary)',
        fontSize: '0.9rem', lineHeight: 1.5,
        border: isMe ? 'none' : '1px solid var(--border)',
        wordBreak: 'break-word'
      }}>
        {msg.body}
      </div>
      <div style={{
        fontSize: '0.7rem', color: 'var(--text-muted)',
        paddingRight: isMe ? '4px' : 0, paddingLeft: isMe ? 0 : '4px'
      }}>
        {formatTime(msg.sent_at)}
      </div>
    </div>
  );
}

function formatTime(sentAt) {
  if (!sentAt) return '';
  try { return new Date(sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  catch { return sentAt; }
}
