import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';

// No client-side iCal needed — the backend serves /api/interactions/:id/calendar.ics

/* ---- Trim down — all iCal generation is now backend-served ---- */

export default function InteractionDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const interactionId = location.state?.interactionId;
  const studentId = location.state?.studentId || localStorage.getItem('anchor_student_id');
  const [interaction, setInteraction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!interactionId) {
      navigate('/');
      return;
    }

    api.getInteraction(interactionId)
      .then(data => {
        setInteraction(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [interactionId, navigate]);

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-spinner" />
        <p>Loading your interaction</p>
      </div>
    );
  }

  if (!interaction) {
    return (
      <div className="empty-state">
        <div className="empty-icon">⚠</div>
        <h3>Interaction not found</h3>
      </div>
    );
  }

  const placement = interaction.placement_data;
  const myWalk = placement?.walk_minutes_by_participant?.[studentId];

  function handleAddToCalendar() {
    // Open the backend-served .ics URL — works for both participants, shareable link
    const url = api.getCalendarUrl(interactionId);
    window.open(url, '_blank');
  }

  async function handleCopyLink() {
    // Copy the shareable iCal link so both participants can use the same URL
    const url = api.getCalendarUrl(interactionId);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <div className="animate-in">
      <div className="page-header" style={{ marginTop: '32px' }}>
        <p className="text-accent" style={{ fontWeight: 500, marginBottom: '8px' }}>Your anchor is set</p>
        <h1>Here is everything you need.</h1>
      </div>

      <div className="card card-accent animate-in stagger-1">
        <div className="card-label">When</div>
        <div className="card-value">{interaction.scheduled_at}</div>
      </div>

      {/* Location card with placement details */}
      <div className="card animate-in stagger-2">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <span style={{ fontSize: '1.3rem' }}>📍</span>
          <div>
            <div className="card-label">Where</div>
            <div className="card-value">{interaction.location || 'Will be shared soon'}</div>
          </div>
        </div>

        {/* Walking time */}
        {myWalk !== undefined && (
          <div className="placement-detail">
            <span className="placement-icon">🚶</span>
            <span className="placement-text">
              {myWalk === 0
                ? 'Same building as your class'
                : `${myWalk} minute${myWalk !== 1 ? 's' : ''} from your class`
              }
            </span>
          </div>
        )}

        {/* Fit reason */}
        {placement?.fit_reason && (
          <div className="placement-detail">
            <span className="placement-icon">✓</span>
            <span className="placement-text">{placement.fit_reason}</span>
          </div>
        )}

        {/* Time fit */}
        {placement?.time_fit_message && (
          <div className="placement-detail">
            <span className="placement-icon">◷</span>
            <span className="placement-text">{placement.time_fit_message}</span>
          </div>
        )}

        {/* Route type */}
        {placement?.route_type && placement.route_type !== 'unknown' && (
          <div style={{ marginTop: '6px' }}>
            <span className={`badge badge-route-${placement.route_type}`}>
              {formatRouteType(placement.route_type)}
            </span>
          </div>
        )}
      </div>

      <div className="card animate-in stagger-3">
        <div className="card-label">How long</div>
        <div className="card-value">{interaction.duration_minutes} minutes</div>
      </div>

      <div className="card animate-in stagger-4">
        <div className="card-label">Purpose</div>
        <div className="card-value" style={{ textTransform: 'capitalize' }}>{interaction.purpose || 'Recap and connect'}</div>
      </div>

      {interaction.participants && interaction.participants.length > 0 && (
        <div className="card animate-in">
          <div className="card-label">Who you will meet</div>
          {interaction.participants.map((p, i) => (
            <p key={i} style={{ marginTop: i > 0 ? '4px' : 0, color: 'var(--text-primary)' }}>
              {p.name} <span className="text-muted">({p.cohort_type})</span>
            </p>
          ))}
        </div>
      )}

      {/* Arrival instructions — uses placement arrival_note */}
      <div className="card animate-in" style={{ borderColor: 'var(--amber)', borderWidth: '1px' }}>
        <div className="card-label" style={{ color: 'var(--amber)' }}>When you arrive</div>
        <p style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>
          {placement?.arrival_note || interaction.arrival_instructions || 'Say your name and answer the first prompt on screen.'}
        </p>
      </div>

      {interaction.icebreaker_prompt && (
        <div className="card card-glass animate-in" style={{ textAlign: 'center', marginTop: '16px' }}>
          <div className="card-label">Icebreaker prompt</div>
          <p style={{ color: 'var(--text-primary)', fontSize: '1rem', fontWeight: 500, fontStyle: 'italic' }}>
            "{interaction.icebreaker_prompt}"
          </p>
        </div>
      )}

      {/* Calendar export strip */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginTop: '20px',
        padding: '14px 16px',
        background: 'rgba(94,196,182,0.06)',
        border: '1px solid rgba(94,196,182,0.2)',
        borderRadius: '14px',
        alignItems: 'center'
      }}>
        <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>📅</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>Save to calendar</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Works for Google, Apple, and Outlook</div>
        </div>
        <button
          id="interaction-add-calendar"
          onClick={handleAddToCalendar}
          style={{
            background: 'var(--accent)',
            color: 'var(--text-inverse)',
            border: 'none',
            borderRadius: '9999px',
            padding: '8px 16px',
            fontSize: '0.82rem',
            fontWeight: 600,
            cursor: 'pointer',
            fontFamily: 'var(--font)',
            whiteSpace: 'nowrap',
            transition: 'all 250ms ease'
          }}
          onMouseOver={e => e.currentTarget.style.background = 'var(--accent-hover)'}
          onMouseOut={e => e.currentTarget.style.background = 'var(--accent)'}
        >
          + Add
        </button>
      </div>

      {/* Copy shareable iCal link */}
      <button
        id="interaction-copy-link"
        onClick={handleCopyLink}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          width: '100%',
          marginTop: '8px',
          padding: '10px 16px',
          background: copied ? 'rgba(109,213,140,0.1)' : 'transparent',
          border: `1px solid ${copied ? 'rgba(109,213,140,0.4)' : 'rgba(255,255,255,0.07)'}`,
          borderRadius: '9999px',
          color: copied ? 'var(--health-stable)' : 'var(--text-muted)',
          fontSize: '0.85rem',
          fontWeight: 500,
          cursor: 'pointer',
          fontFamily: 'var(--font)',
          transition: 'all 300ms ease'
        }}
      >
        <span>{copied ? '✓' : '🔗'}</span>
        <span>{copied ? 'Link copied!' : 'Copy calendar link to share'}</span>
      </button>

      {/* Open Chat */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginTop: '8px',
        padding: '14px 16px',
        background: 'rgba(232,168,72,0.06)',
        border: '1px solid rgba(232,168,72,0.2)',
        borderRadius: '14px',
        alignItems: 'center'
      }}>
        <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>💬</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--amber)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>Coordinate</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Chat with your match — first name only</div>
        </div>
        <button
          id="interaction-open-chat"
          onClick={() => navigate('/chat', { state: { interactionId, studentId } })}
          style={{
            background: 'var(--amber)',
            color: '#1a1200',
            border: 'none',
            borderRadius: '9999px',
            padding: '8px 16px',
            fontSize: '0.82rem',
            fontWeight: 600,
            cursor: 'pointer',
            fontFamily: 'var(--font)',
            whiteSpace: 'nowrap',
            transition: 'all 250ms ease'
          }}
          onMouseOver={e => e.currentTarget.style.opacity = '0.85'}
          onMouseOut={e => e.currentTarget.style.opacity = '1'}
        >
          Open →
        </button>
      </div>

      <div className="btn-group vertical" style={{ marginTop: '16px' }}>
        <button
          id="interaction-start"
          className="btn btn-primary btn-block"
          onClick={() => navigate('/live', { state: { interactionId, studentId } })}
        >
          Start interaction
        </button>
        <button className="btn btn-ghost btn-block" onClick={() => navigate('/')}>
          I will come back later
        </button>
      </div>
    </div>
  );
}

function formatRouteType(routeType) {
  const labels = {
    same_building: 'Same building',
    same_cluster: 'Same area',
    on_path: 'On your path',
    short_detour: 'Short detour'
  };
  return labels[routeType] || routeType;
}
