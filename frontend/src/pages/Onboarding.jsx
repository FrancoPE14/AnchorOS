import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import universities from '../data/universities.json';

export default function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState(null);
  const [stepError, setStepError] = useState(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [parsingText, setParsingText] = useState(false);
  const [manualScheduleText, setManualScheduleText] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [uniSuggestions, setUniSuggestions] = useState([]);
  const [uniLoading, setUniLoading] = useState(false);
  const [hasNoResults, setHasNoResults] = useState(false);
  const isSelectingUni = useRef(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    university: '',
    cohort_type: 'new',
    anchor_preference: {},
    anchor_preference_custom: [],
    format_preference: 'pair',
    comfort_filters: {},
    comfort_filters_custom: [],
    interests: [],
    interests_custom: [],
    selected_courses: [],
    uploaded_courses: [],
    anchor_moment: ''
  });

  const questions = [
    {
      label: "What is your name?",
      type: 'text',
      field: 'name',
      placeholder: 'Your first name'
    },
    {
      label: "What university do you go to?",
      type: 'text',
      field: 'university',
      placeholder: 'University name'
    },
    {
      label: 'Are you new here, a transfer, or returning?',
      type: 'chips',
      field: 'cohort_type',
      options: [
        { value: 'new', label: 'New student' },
        { value: 'transfer', label: 'Transfer' },
        { value: 'returning', label: 'Returning' }
      ]
    },
    {
      label: 'What kind of connection would help most?',
      subtitle: 'Pick what fits or type your own preference.',
      type: 'multi_chips',
      field: 'anchor_preference',
      allowCustomText: true,
      options: [
        { value: 'study_anchor', label: 'Class or study buddy' },
        { value: 'campus_routine', label: 'Campus routine connection' },
        { value: 'both', label: 'Both' }
      ]
    },
    {
      label: 'Prefer one person or a small group?',
      type: 'chips',
      field: 'format_preference',
      options: [
        { value: 'pair', label: 'One person' },
        { value: 'small_group', label: 'Small group (up to 4)' }
      ]
    },
    {
      label: 'Any comfort preferences?',
      subtitle: 'Optional. Pick what matters or skip.',
      type: 'multi_chips',
      field: 'comfort_filters',
      allowCustomText: true,
      options: [
        { value: 'also_new', label: 'Also new here' },
        { value: 'transfer_student', label: 'Transfer student' },
        { value: 'commuter_friendly', label: 'Commuter friendly' },
        { value: 'international_friendly', label: 'International friendly' },
        { value: 'same_course', label: 'Same course focus' }
      ]
    },
    {
      label: 'What are your core interests?',
      subtitle: 'Optional. Pick a few to help us find a match with shared hobbies.',
      type: 'multi_chips',
      field: 'interests',
      allowCustomText: true,
      options: [
        { value: 'gaming', label: 'Gaming / Esports' },
        { value: 'coffee', label: 'Coffee / Cafés' },
        { value: 'tech', label: 'Tech / Coding' },
        { value: 'fitness', label: 'Fitness / Gym' },
        { value: 'music', label: 'Music / Concerts' },
        { value: 'outdoors', label: 'Outdoors / Hiking' },
        { value: 'reading', label: 'Reading / Books' }
      ]
    },
    {
      label: 'Which classes are you taking?',
      subtitle: 'Pick at least one. This is how we find who shares your routine.',
      type: 'course_select',
      field: 'selected_courses'
    },
    {
      label: 'When is easiest for you?',
      subtitle: 'This tells us which moment in your week to use.',
      type: 'chips',
      field: 'anchor_moment',
      options: [
        { value: 'after_class', label: 'Right after class' },
        { value: 'study_gap', label: 'Study gap between classes' },
        { value: 'before_class', label: 'Before class starts' }
      ]
    }
  ];

  const currentQ = questions[step];
  const isLast = step === questions.length - 1;
  useEffect(() => {
    setCustomInput('');
    setStepError(null);
  }, [step]);

  const totalSteps = questions.length;

  useEffect(() => {
    if (isSelectingUni.current) {
      isSelectingUni.current = false;
      setHasNoResults(false);
      return;
    }

    const query = form.university.trim().toLowerCase();
    if (currentQ?.field === 'university' && query.length >= 1) {
      const queryWords = query.split(/\s+/).filter(w => w.length > 0);
      
      const filtered = universities.filter(name => {
        const lowerName = name.toLowerCase();
        if (lowerName === query) return true;
        return queryWords.every(word => lowerName.includes(word));
      });

      const sorted = filtered.sort((a, b) => {
        const la = a.toLowerCase();
        const lb = b.toLowerCase();
        if (la === query) return -1;
        if (lb === query) return 1;
        if (la.startsWith(query) && !lb.startsWith(query)) return -1;
        if (lb.startsWith(query) && !la.startsWith(query)) return 1;
        return a.length - b.length;
      });

      const topResults = sorted.slice(0, 12);
      setUniSuggestions(topResults);
      setHasNoResults(topResults.length === 0);
    } else {
      setUniSuggestions([]);
      setHasNoResults(false);
    }
  }, [form.university, currentQ?.field]);

  function canProceed() {
    if (currentQ.type === 'text') return form[currentQ.field]?.trim();
    if (currentQ.type === 'multi_chips') return true;
    if (currentQ.type === 'course_select') return form.selected_courses.length >= 1 || form.uploaded_courses.length >= 1;
    return form[currentQ.field];
  }

  async function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPdf(true);
    const formData = new FormData();
    formData.append('schedule', file);
    formData.append('university', form.university);

    try {
      const result = await api.uploadSchedule(formData);
      if (result.courses && result.courses.length > 0) {
        const incomplete = result.courses.filter(c => !c.time || c.time === 'TBD' || !c.building || c.building === 'TBD');
        if (incomplete.length > 0) {
          const names = incomplete.map(c => `'${c.course}'`).join(', ');
          setStepError(`Found ${result.courses.length} classes, but ${names} missing time or location data. Please ensure the full schedule is visible.`);
          setForm(f => ({ ...f, uploaded_courses: [] }));
        } else {
          setForm(f => ({ ...f, uploaded_courses: result.courses }));
          setStepError(null);
        }
      } else {
        setStepError('Could not extract any classes from the PDF. Please select manually.');
      }
    } catch (err) {
      console.error(err);
      setStepError('Failed to upload and parse schedule. Please try picking manually.');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  }

  async function handleTextSubmit() {
    if (!manualScheduleText.trim()) return;
    setParsingText(true);
    
    try {
      const result = await api.uploadScheduleText(manualScheduleText, form.university);
      if (result.courses && result.courses.length > 0) {
        const incomplete = result.courses.filter(c => !c.time || c.time === 'TBD' || !c.building || c.building === 'TBD');
        if (incomplete.length > 0) {
          const names = incomplete.map(c => `'${c.course}'`).join(', ');
          setStepError(`Found ${result.courses.length} classes, but ${names} missing time or location data. Please ensure the full schedule is visible.`);
          setForm(f => ({ ...f, uploaded_courses: [] }));
        } else {
          setForm(f => ({ ...f, uploaded_courses: result.courses }));
          setManualScheduleText('');
          setStepError(null);
        }
      } else {
        setStepError('Could not extract any classes from the text. Please try again.');
      }
    } catch (err) {
      console.error(err);
      setStepError('Failed to parse schedule text. Please try picking manually.');
    } finally {
      setParsingText(false);
    }
  }

  async function handleNext() {
    if (isLast) {
      setLoading(true);
      setLoadingStep(0);

      try {
        // Build course data from uploaded courses
        let selectedCourseData = [];
        if (form.uploaded_courses && form.uploaded_courses.length > 0) {
          selectedCourseData = form.uploaded_courses.map(c => ({
            course: c.course,
            section: c.section || 'A',
            days: c.days,
            time: c.time,
            endTime: c.endTime,
            building: c.building
          }));
        } else {
          setError('Please provide your schedule (upload or paste) to continue.');
          setLoading(false);
          return;
        }

        // Build schedule blocks
        const dayMap = {};
        for (const c of selectedCourseData) {
          for (const day of c.days) {
            if (!dayMap[day]) dayMap[day] = [];
            dayMap[day].push({ start: c.time, end: c.endTime, type: 'class' });
          }
        }
        const scheduleBlocks = Object.entries(dayMap).map(([day, blocks]) => ({
          day,
          blocks: blocks.sort((a, b) => a.start.localeCompare(b.start))
        }));

        // Animate loading steps
        const stepTimer1 = setTimeout(() => setLoadingStep(1), 1200);
        const stepTimer2 = setTimeout(() => setLoadingStep(2), 2400);

        // Create the student
        const student = await api.onboard({
          ...form,
          comfort_filters: form.comfort_filters,
          interests: form.interests
        });

        // Now enrich with real course data
        await api.updateSchedule(student.id, {
          academic_contexts: selectedCourseData,
          schedule_blocks: scheduleBlocks,
          location_patterns: [...new Set(selectedCourseData.map(c => c.building))]
        });

        localStorage.setItem('anchor_student_id', student.id);
        localStorage.setItem('anchor_student_name', student.name);

        clearTimeout(stepTimer1);
        clearTimeout(stepTimer2);
        setLoadingStep(3);

        // Short pause to show completion, then navigate
        setTimeout(() => {
          navigate('/action', { state: { studentId: student.id } });
        }, 800);
      } catch (err) {
        console.error(err);
        setError(err.message);
        setLoading(false);
      }
    } else {
      setStep(s => s + 1);
    }
  }

  function handleChip(field, value) {
    setForm(f => ({ ...f, [field]: value }));
  }

  function handleMultiChip(field, value) {
    setForm(f => {
      const currentObj = f[field] || {};
      const isCurrentlySelected = !!currentObj[value];
      const selectedCount = Object.values(currentObj).filter(Boolean).length;
      
      if (!isCurrentlySelected && selectedCount >= 4) {
        return f; // Limit to max 4 selections
      }
      
      return {
        ...f,
        [field]: { ...currentObj, [value]: !isCurrentlySelected }
      };
    });
  }

  function handleAddCustom(e, field) {
    if (e.key === 'Enter' && customInput.trim()) {
      e.preventDefault();
      const customKey = `${field}_custom`;
      setForm(f => ({
        ...f,
        [customKey]: [...(f[customKey] || []), customInput.trim()]
      }));
      setCustomInput('');
    }
  }

  function handleRemoveCustom(field, idx) {
    const customKey = `${field}_custom`;
    setForm(f => ({
      ...f,
      [customKey]: (f[customKey] || []).filter((_, i) => i !== idx)
    }));
  }

  function toggleCourse(code) {
    setForm(f => {
      const has = f.selected_courses.includes(code);
      return {
        ...f,
        selected_courses: has
          ? f.selected_courses.filter(c => c !== code)
          : [...f.selected_courses, code]
      };
    });
  }

  // Loading state with animated progress steps
  if (loading) {
    const loadingSteps = [
      'Checking your class and time overlap',
      'Finding the closest low-friction meetup',
      'Picking the best first connection'
    ];

    return (
      <div className="loading animate-in">
        <div className="loading-spinner" />
        <h3 style={{ marginTop: '16px', marginBottom: '24px' }}>Finding your easiest anchor</h3>
        <div style={{ textAlign: 'left', maxWidth: '300px' }}>
          {loadingSteps.map((text, i) => (
            <div key={i} className="placement-detail" style={{
              opacity: loadingStep >= i ? 1 : 0.3,
              transition: 'opacity 0.5s ease'
            }}>
              <span className="placement-icon">{loadingStep > i ? '✓' : loadingStep === i ? '◌' : '○'}</span>
              <span className="placement-text" style={{
                color: loadingStep > i ? 'var(--accent)' : loadingStep === i ? 'var(--text-primary)' : 'var(--text-muted)'
              }}>{text}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Error fallback — never show raw technical errors
  if (error) {
    return (
      <div className="animate-in" style={{ textAlign: 'center', marginTop: '64px' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '16px' }}>⚡</div>
        <h2 style={{ marginBottom: '8px' }}>Something went wrong on our side.</h2>
        <p style={{ color: 'var(--text-muted)', maxWidth: '280px', margin: '0 auto 24px' }}>
          Your preferences are saved. Pick a different class or try again.
        </p>
        <div className="btn-group vertical" style={{ maxWidth: '300px', margin: '0 auto' }}>
          <button className="btn btn-primary btn-block" onClick={() => { setError(null); setStep(5); }}>
            Pick a different class
          </button>
          <button className="btn btn-secondary btn-block" onClick={() => { setError(null); setLoading(false); }}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  // Button label depends on step
  function getButtonLabel() {
    if (isLast) return 'See my easiest option';
    if (currentQ.type === 'multi_chips') return 'Continue';
    if (step === 5) return 'Continue';
    return 'Continue';
  }

  function getHeaderTitle() {
    if (currentQ.field === 'selected_courses') return "Which classes are you in?";
    if (currentQ.field === 'anchor_moment') return "Almost there.";
    return "Find your campus connection.";
  }

  function getHeaderSubtitle() {
    if (currentQ.field === 'selected_courses') return currentQ.subtitle;
    if (currentQ.field === 'anchor_moment') return currentQ.subtitle;
    return "We help you find one useful recurring connection tied to your real week.";
  }

  return (
    <div className="animate-in">
      <div className="page-header" style={{ marginTop: '48px' }}>
        <h1>{getHeaderTitle()}</h1>
        <p>{getHeaderSubtitle()}</p>
      </div>

      {/* Progress */}
      <div className="progress-bar" style={{ marginBottom: '32px' }}>
        <div className="progress-fill" style={{ width: `${((step + 1) / totalSteps) * 100}%` }} />
      </div>

      {/* Question */}
      <div className="animate-in" key={step}>
        <div className="form-group">
          <label className="form-label">{currentQ.label}</label>

          {currentQ.type === 'text' && (
            <div style={{ position: 'relative' }}>
              <input
                id={`onboard-${currentQ.field}`}
                className="form-input"
                type="text"
                placeholder={currentQ.placeholder}
                value={form[currentQ.field] || ''}
                onChange={e => setForm(f => ({ ...f, [currentQ.field]: e.target.value }))}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    if (uniSuggestions.length > 0) {
                      setForm(f => ({ ...f, university: uniSuggestions[0] }));
                      setUniSuggestions([]);
                    } else if (canProceed()) {
                      handleNext();
                    }
                  }
                }}
                autoFocus
              />
              {currentQ.field === 'university' && uniSuggestions.length > 0 && (
                <div className="autocomplete-dropdown animate-in" style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  marginTop: '8px',
                  zIndex: 100,
                  maxHeight: '240px',
                  overflowY: 'auto',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
                }}>
                  {uniSuggestions.map((name, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        isSelectingUni.current = true;
                        setForm(f => ({ ...f, university: name }));
                        setUniSuggestions([]);
                      }}
                      style={{
                        padding: '12px 16px',
                        cursor: 'pointer',
                        borderBottom: idx === uniSuggestions.length - 1 ? 'none' : '1px solid var(--border)',
                        color: 'var(--text-primary)',
                        fontSize: '0.9rem'
                      }}
                      onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                      onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                    >
                      {name}
                    </div>
                  ))}
                </div>
              )}
              {currentQ.field === 'university' && hasNoResults && form.university.length >= 2 && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  padding: '12px 16px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  marginTop: '8px',
                  zIndex: 100,
                  color: 'var(--text-muted)',
                  fontSize: '0.85rem',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
                }}>
                  No universities found matching "{form.university}"
                </div>
              )}
              {currentQ.field === 'university' && uniLoading && (
                <div style={{ position: 'absolute', right: '16px', top: '14px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>Searching...</div>
              )}
            </div>
          )}

          {currentQ.type === 'chips' && (
            <div className="chip-group">
              {currentQ.options.map(opt => (
                <button
                  key={opt.value}
                  id={`onboard-chip-${opt.value}`}
                  className={`chip ${form[currentQ.field] === opt.value ? 'active' : ''}`}
                  onClick={() => handleChip(currentQ.field, opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {currentQ.type === 'multi_chips' && (
            <div className="chip-group">
              {currentQ.options.map(opt => (
                <button
                  key={opt.value}
                  id={`onboard-filter-${opt.value}`}
                  className={`chip ${form[currentQ.field]?.[opt.value] ? 'active' : ''}`}
                  onClick={() => handleMultiChip(currentQ.field, opt.value)}
                >
                  {opt.label}
                </button>
              ))}
              {currentQ.allowCustomText && (
                <div style={{ width: '100%', marginTop: '16px' }}>
                  {form[`${currentQ.field}_custom`]?.length > 0 && (
                    <div className="chip-group" style={{ marginBottom: '12px' }}>
                      {form[`${currentQ.field}_custom`].map((txt, i) => (
                        <button
                          key={i}
                          className="chip active"
                          onClick={() => handleRemoveCustom(currentQ.field, i)}
                          title="Click to remove"
                        >
                          {txt} <span style={{ color: '#ff6b6b', marginLeft: '4px' }}>✕</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Type preference and press Enter..."
                    value={customInput}
                    onChange={e => setCustomInput(e.target.value)}
                    onKeyDown={e => handleAddCustom(e, currentQ.field)}
                  />
                </div>
              )}
            </div>
          )}

          {currentQ.type === 'course_select' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ padding: '16px', background: 'var(--bg-elevated)', borderRadius: '12px', border: '1px solid var(--border)', textAlign: 'center' }}>
                <h4 style={{ marginBottom: '8px' }}>Provide your schedule</h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                  Upload your university PDF schedule, or just paste the raw text. We will extract your classes automatically.
                </p>
                
                <input
                  type="file"
                  id="schedule-upload"
                  accept="application/pdf"
                  style={{ display: 'none' }}
                  onChange={handleFileUpload}
                />
                <button
                  className="btn btn-secondary btn-block"
                  onClick={() => document.getElementById('schedule-upload').click()}
                  disabled={uploadingPdf || parsingText}
                >
                  {uploadingPdf ? 'Analyzing PDF...' : 'Upload PDF Schedule'}
                </button>

                <div style={{ margin: '16px 0', fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>OR PASTE TEXT</div>
                
                <textarea
                  className="form-input"
                  placeholder="e.g. I have CS 110 on Tue/Thu... OR paste an iCal link (https://...)"
                  rows="3"
                  value={manualScheduleText}
                  onChange={e => setManualScheduleText(e.target.value)}
                  disabled={uploadingPdf || parsingText}
                  style={{ resize: 'vertical', marginBottom: '8px', fontSize: '0.85rem' }}
                />
                <button
                  className="btn btn-primary btn-block"
                  onClick={handleTextSubmit}
                  disabled={!manualScheduleText.trim() || uploadingPdf || parsingText}
                >
                  {parsingText ? 'Analyzing text...' : 'Parse Text'}
                </button>

                {stepError && (
                  <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(255, 107, 107, 0.1)', color: '#ff6b6b', borderRadius: '8px', fontSize: '0.85rem', border: '1px solid rgba(255, 107, 107, 0.2)' }}>
                    {stepError}
                  </div>
                )}
              </div>

              {form.uploaded_courses && form.uploaded_courses.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--health-stable)', marginBottom: '4px' }}>✓ Found {form.uploaded_courses.length} classes</div>
                  {form.uploaded_courses.map((course, idx) => (
                    <div key={idx} className="tap-option selected-yes">
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{course.course}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {(course.days || []).join(', ')} · {course.time} · {course.building}
                        </div>
                      </div>
                      <div className="tap-indicator">✓</div>
                    </div>
                  ))}
                  <button className="btn btn-ghost btn-block" style={{ marginTop: '8px' }} onClick={() => setForm(f => ({ ...f, uploaded_courses: [] }))}>
                    Clear and pick manually
                  </button>
                </div>
              ) : (
                <div style={{ marginTop: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No classes found yet. Upload or paste above to continue.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="btn-group vertical" style={{ marginTop: '24px' }}>
        <button
          id="onboard-next"
          className="btn btn-primary btn-block"
          onClick={handleNext}
          disabled={!canProceed()}
        >
          {getButtonLabel()}
        </button>

        {step > 0 && (
          <button className="btn btn-ghost btn-block" onClick={() => setStep(s => s - 1)}>
            Back
          </button>
        )}

        {currentQ.type === 'multi_chips' && (
          <button className="btn btn-ghost btn-block" onClick={handleNext}>
            Skip this
          </button>
        )}
      </div>
    </div>
  );
}
