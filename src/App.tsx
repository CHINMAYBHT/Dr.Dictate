import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, AudioLines, Check, CheckCircle2, ChevronDown, CircleHelp, Clipboard, ClipboardCheck, FileText, Languages, Mic, MicOff, Pause, Play, Plus, ShieldCheck, Sparkles, Stethoscope, Volume2 } from 'lucide-react';

type Screen = 'welcome' | 'recording' | 'processing' | 'review' | 'confirm' | 'saved';
type Language = 'en-IN' | 'hi-IN' | 'te-IN';
interface ClinicalNote { patient: string; age: string; gender: string; symptoms: string; duration: string; diagnosis: string; advice: string }
interface Medicine { medicine: string; dose: string; frequency: string; duration: string }
interface Transcript { text: string; demo: boolean }

const demoTranscript = 'Patient Ramesh, 45, male. Bukhar hai teen din se, cough bhi hai. Mild chest congestion. Diagnosis viral fever. Paracetamol 500 twice a day for three days, cough syrup at night. Review after five days.';
const demoNote: ClinicalNote = { patient: 'Ramesh', age: '45', gender: 'Male', symptoms: 'Fever, cough, mild chest congestion', duration: '3 days', diagnosis: 'Viral fever', advice: 'Review after 5 days' };
const demoMeds: Medicine[] = [
  { medicine: 'Paracetamol', dose: '500 mg', frequency: 'Twice daily', duration: '3 days' },
  { medicine: 'Cough syrup', dose: 'Not specified', frequency: 'At night', duration: 'Not specified' },
];
const summaries: Record<'hi' | 'te', string> = {
  hi: 'आपको पिछले तीन दिनों से बुखार और खांसी है। डॉक्टर ने दवा लेने और पांच दिन बाद दोबारा जांच कराने की सलाह दी है।',
  te: 'మీకు గత మూడు రోజులుగా జ్వరం మరియు దగ్గు ఉన్నాయి. మందులు తీసుకుని ఐదు రోజుల తర్వాత మళ్లీ పరీక్ష చేయించుకోవాలని డాక్టర్ సూచించారు.',
};
const emptyNote: ClinicalNote = { patient: '', age: '', gender: '', symptoms: '', duration: '', diagnosis: '', advice: '' };

function Brand() { return <div className="brand"><span className="brand-mark"><AudioLines size={19} strokeWidth={2.2} /></span><span>voice<span className="brand-light">scribe</span></span><span className="brand-beta">CLINICAL</span></div>; }
function Orb({ small = false, live = false }: { small?: boolean; live?: boolean }) { return <div className={`orb-wrap ${small ? 'orb-small' : ''} ${live ? 'orb-live' : ''}`}><div className="orb-halo"/><div className="orb-core"><span className="orb-shine"/><AudioLines size={small ? 26 : 38} strokeWidth={1.5} /></div><div className="orb-ring orb-ring-one"/><div className="orb-ring orb-ring-two"/></div>; }
function Header({ screen, onBack, onHelp }: { screen: Screen; onBack: () => void; onHelp: () => void }) { return <header className="topbar"><Brand/><div className="topbar-right">{screen !== 'welcome' && <span className="session-pill"><span className="status-dot"/> PRIVATE SESSION</span>}<button className="icon-button help" aria-label="Help" onClick={onHelp}><CircleHelp size={18}/></button><div className="avatar">DR</div></div>{screen !== 'welcome' && <button onClick={onBack} className="back-top" aria-label="Back"><ArrowLeft size={18}/></button>}</header>; }
function Stepper({ screen }: { screen: Screen }) { const steps = ['Listen', 'Review', 'Confirm']; const current = screen === 'welcome' || screen === 'recording' || screen === 'processing' ? 0 : screen === 'review' ? 1 : 2; return <div className="stepper">{steps.map((step, i) => <div className={`step ${i === current ? 'active' : ''} ${i < current ? 'done' : ''}`} key={step}><span className="step-dot">{i < current ? <Check size={12}/> : `0${i + 1}`}</span><span>{step}</span>{i < 2 && <i/>}</div>)}</div>; }

export default function App() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [language, setLanguage] = useState<Language>('en-IN');
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState<ClinicalNote>(emptyNote);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [transcript, setTranscript] = useState<Transcript>({ text: '', demo: false });
  const [elapsed, setElapsed] = useState(0);
  const [recognitionMessage, setRecognitionMessage] = useState('');
  const [listening, setListening] = useState(false);
  const [summaryLanguage, setSummaryLanguage] = useState<'hi' | 'te'>('hi');
  const [warningResolved, setWarningResolved] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const [updated, setUpdated] = useState<string[]>([]);
  const [command, setCommand] = useState('');
  const [showVoiceEdit, setShowVoiceEdit] = useState(false);
  const [manualText, setManualText] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const demoTimer = useRef<number | null>(null);
  const elapsedTimer = useRef<number | null>(null);
  const updatedTimer = useRef<number | null>(null);

  useEffect(() => () => { recognitionRef.current?.stop(); if (demoTimer.current) window.clearInterval(demoTimer.current); if (elapsedTimer.current) window.clearInterval(elapsedTimer.current); if (updatedTimer.current) window.clearTimeout(updatedTimer.current); }, []);
  useEffect(() => { if (screen === 'recording' && listening) { elapsedTimer.current = window.setInterval(() => setElapsed(s => s + 1), 1000); } else if (elapsedTimer.current) { window.clearInterval(elapsedTimer.current); elapsedTimer.current = null; } }, [screen, listening]);

  const finishProcessing = useCallback((text: string, isDemo: boolean) => {
    setScreen('processing');
    window.setTimeout(() => {
      if (isDemo) { setNote(demoNote); setMedicines(demoMeds); setWarningResolved(false); }
      else { const parsedMeds = parseMedicines(text); setNote(parseNote(text)); setMedicines(parsedMeds); setWarningResolved(!hasMedicationUncertainty(parsedMeds)); }
      setScreen('review');
    }, 1450);
  }, []);

  const startDemo = () => {
    recognitionRef.current?.stop(); setListening(false); setElapsed(0); setNote(emptyNote); setMedicines([]); setWarningResolved(false); setTranscript({ text: '', demo: true }); setScreen('recording');
    const pieces = demoTranscript.split(' '); let i = 0;
    demoTimer.current = window.setInterval(() => { i += Math.max(1, Math.ceil(pieces.length / 12)); setTranscript({ text: pieces.slice(0, i).join(' '), demo: true });
      if (i >= pieces.length) { if (demoTimer.current) window.clearInterval(demoTimer.current); demoTimer.current = null; setListening(false); finishProcessing(demoTranscript, true); }
    }, 360);
  };

  const startRecording = () => {
    if (!consent) { setRecognitionMessage('Please confirm patient consent before recording.'); return; }
    setElapsed(0); setTranscript({ text: '', demo: false }); setManualText(''); setRecognitionMessage(''); setScreen('recording');
    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) { setRecognitionMessage('Speech recognition is unavailable in this browser. Type the consultation below.'); return; }
    try {
      const recognition = new SpeechRecognitionCtor(); recognition.lang = language; recognition.continuous = true; recognition.interimResults = true; recognitionRef.current = recognition;
      recognition.onstart = () => setListening(true);
      recognition.onresult = event => { let combined = ''; for (let i = 0; i < event.results.length; i += 1) combined += `${event.results[i][0].transcript} `; setTranscript({ text: combined.trim(), demo: false }); };
      recognition.onerror = event => { setListening(false); setRecognitionMessage(event.error === 'not-allowed' ? 'Microphone permission was denied. Type your consultation below.' : `Recognition paused (${event.error}). Your transcript is preserved; continue by typing if needed.`); };
      recognition.onend = () => setListening(false); recognition.start();
    } catch { setRecognitionMessage('Could not start speech recognition. Type your consultation below.'); setListening(false); }
  };

  const stopRecording = () => { recognitionRef.current?.stop(); setListening(false); if (demoTimer.current) { window.clearInterval(demoTimer.current); demoTimer.current = null; } const text = transcript.text || manualText; if (!text.trim()) { setRecognitionMessage('No speech was captured. Add text below, then prepare your note.'); return; } finishProcessing(text, transcript.demo); };
  const prepareManualNote = () => { const text = manualText.trim() || transcript.text.trim(); if (!text) { setRecognitionMessage('Add some consultation text before preparing a note.'); return; } setTranscript({ text, demo: false }); recognitionRef.current?.stop(); setListening(false); finishProcessing(text, false); };
  const updateNote = (key: keyof ClinicalNote, value: string) => setNote(current => ({ ...current, [key]: value }));
  const updateMed = (index: number, key: keyof Medicine, value: string) => setMedicines(current => current.map((m, i) => i === index ? { ...m, [key]: value } : m));
  const highlight = (field: string) => { setUpdated(current => [...new Set([...current, field])]); if (updatedTimer.current) window.clearTimeout(updatedTimer.current); updatedTimer.current = window.setTimeout(() => setUpdated([]), 2400); };
  const runEditCommand = (raw = command) => {
    const text = raw.trim().toLowerCase(); if (!text) return;
    if (/change paracetamol to three times a day/.test(text)) { const index = medicines.findIndex(m => m.medicine.toLowerCase().includes('paracetamol')); if (index >= 0) updateMed(index, 'frequency', 'Three times a day'); highlight('med-frequency'); }
    else if (/add follow.?up in one week/.test(text)) { updateNote('advice', 'Follow-up in one week'); highlight('advice'); }
    else if (/change patient age to 50/.test(text)) { updateNote('age', '50'); highlight('age'); }
    else { setRecognitionMessage('Command not recognized. Try one of the suggested phrases.'); return; }
    setRecognitionMessage('Updated.'); setCommand('');
  };
  const listenForEdit = () => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) { setRecognitionMessage('Voice editing is not supported here. Use the text command box.'); return; }
    try { const r = new Ctor(); r.lang = language; r.continuous = false; r.interimResults = false; r.onresult = e => { const words = e.results[0][0].transcript; setCommand(words); runEditCommand(words); }; r.onerror = () => setRecognitionMessage('Voice edit was interrupted. Use the text command box.'); r.start(); } catch { setRecognitionMessage('Could not start voice edit. Use the text command box.'); }
  };
  const copySummary = async () => { try { await navigator.clipboard.writeText(summaries[summaryLanguage]); setSummaryCopied(true); window.setTimeout(() => setSummaryCopied(false), 1800); } catch { setRecognitionMessage('Clipboard access is unavailable. Select and copy the summary text.'); } };
  const confirmSave = () => { setScreen('saved'); try { const utterance = new SpeechSynthesisUtterance('Saved.'); window.speechSynthesis?.speak(utterance); } catch { /* speech synthesis is optional */ } };
  const shareSummary = async () => { const shareData = { title: 'Voice Scribe — Patient Summary', text: summaries[summaryLanguage] }; try { if (navigator.share) await navigator.share(shareData); else { await navigator.clipboard.writeText(shareData.text); setSummaryCopied(true); window.setTimeout(() => setSummaryCopied(false), 1800); } } catch { try { await navigator.clipboard.writeText(shareData.text); setSummaryCopied(true); window.setTimeout(() => setSummaryCopied(false), 1800); } catch { setRecognitionMessage('Could not share or copy. Please select the summary text.'); } } };
  const back = () => { if (screen === 'recording') { recognitionRef.current?.stop(); if (demoTimer.current) window.clearInterval(demoTimer.current); setListening(false); } setScreen(screen === 'review' ? 'recording' : screen === 'confirm' ? 'review' : 'welcome'); };
  const reset = () => { setScreen('welcome'); setConsent(false); setElapsed(0); setNote(emptyNote); setMedicines([]); setTranscript({ text: '', demo: false }); setWarningResolved(false); setRecognitionMessage(''); setShowVoiceEdit(false); };

  return <div className="app-shell"><div className="ambient ambient-left"/><div className="ambient ambient-right"/><Header screen={screen} onBack={back} onHelp={() => setShowHelp(true)}/><main className={`main-content screen-${screen}`}>
    {screen !== 'welcome' && <Stepper screen={screen}/ >}
    <AnimatePresence mode="wait">
      {screen === 'welcome' && <motion.section key="welcome" className="welcome-view" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
        <div className="welcome-copy"><div className="eyebrow"><span className="eyebrow-icon"><Sparkles size={13}/></span> YOUR CLINICAL VOICE ASSISTANT</div><h1>Your consultations.<br/><span>Documented effortlessly.</span></h1><p className="hero-sub">Stay present with your patient. We’ll take care of the notes.</p><div className="hero-actions"><button className="btn btn-primary" onClick={startRecording} disabled={!consent}><Mic size={17}/> Start consultation <ArrowRight size={16}/></button><button className="btn btn-secondary" onClick={startDemo}><Play size={15} fill="currentColor"/> Try demo consultation</button></div><div className="language-select"><Languages size={15}/><span>Consultation language</span><div className="select-wrap"><select value={language} onChange={e => setLanguage(e.target.value as Language)} aria-label="Consultation language"><option value="en-IN">English</option><option value="hi-IN">हिन्दी · Hindi</option><option value="te-IN">తెలుగు · Telugu</option></select><ChevronDown size={13}/></div></div></div>
        <div className="hero-visual"><div className="visual-grid"/><div className="visual-label visual-top"><span className="pulse-dot"/> READY WHEN YOU ARE</div><div className="orb-stage"><div className="stage-wave wave-a"/><div className="stage-wave wave-b"/><div className="stage-wave wave-c"/><Orb/></div><div className="visual-caption"><span className="caption-line"/><span>Just speak naturally</span><span className="caption-line"/></div><div className="visual-bottom"><div className="wave-bars">{Array.from({length: 29}, (_, i) => <i key={i} style={{ '--bar': `${9 + Math.abs(Math.sin(i * 1.7)) * (i % 7 === 0 ? 25 : 16)}px`, '--delay': `${i * -0.07}s` } as React.CSSProperties}/>)}</div><span>VOICE CAPTURE · ENCRYPTED</span></div></div>
        <div className="welcome-footer"><div className="consent-check"><input type="checkbox" id="consent" checked={consent} onChange={e => { setConsent(e.target.checked); setRecognitionMessage(''); if (!e.target.checked && listening) { recognitionRef.current?.stop(); setListening(false); setRecognitionMessage("Recording stopped because consent was withdrawn."); } }}/><label htmlFor="consent">I have informed the patient and received their consent to record.</label></div><div className="privacy-note"><ShieldCheck size={14}/> Your session stays on this device <span className="privacy-separator">·</span> Nothing saved without your confirmation</div></div>
      </motion.section>}

      {screen === 'recording' && <motion.section key="recording" className="recording-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <div className="record-head"><div><div className="eyebrow"><span className="pulse-dot"/>{transcript.demo ? ' DEMO CONSULTATION' : listening ? ' LIVE CONSULTATION' : ' CONSULTATION'}</div><h1>{transcript.demo ? 'Watch the note take shape.' : listening ? 'Listening...' : 'Ready to listen.'}</h1><p>{transcript.demo ? 'A sample consultation is being transcribed in real time.' : listening ? 'Speak naturally. Your words appear as you go.' : 'Start speaking, or type your consultation below.'}</p></div><div className="timer-box"><span className={listening ? 'timer-live' : ''}><span/> REC</span><strong>{formatTime(elapsed)}</strong></div></div>
        <div className="record-workspace"><div className="listen-panel"><div className="record-orb-wrap"><div className="record-ripple ripple-one"/><div className="record-ripple ripple-two"/><Orb live={listening || transcript.demo}/></div><div className="listen-state"><span className="state-dot"/>{transcript.demo ? 'DEMO IN PROGRESS' : listening ? 'LISTENING' : 'MICROPHONE READY'}</div><div className="sound-bars">{Array.from({length: 35}, (_, i) => <i key={i} className={(listening || transcript.demo) ? 'is-active' : ''} style={{ '--bar': `${6 + Math.abs(Math.sin(i * 1.2)) * (i % 4 === 0 ? 27 : 16)}px`, '--delay': `${i * -0.06}s` } as React.CSSProperties}/>)}</div><div className="language-chip"><Languages size={13}/>{language === 'en-IN' ? 'English' : language === 'hi-IN' ? 'Hindi' : 'Telugu'} <span>·</span> speech recognition</div></div>
          <div className="transcript-panel"><div className="panel-head"><div><span className="panel-kicker">LIVE TRANSCRIPT</span><h2>Consultation notes</h2></div><span className="transcript-count">{transcript.text.trim() ? transcript.text.trim().split(/\s+/).length : 0} words</span></div><div className="transcript-body">{transcript.text ? <p>{transcript.text}{(listening || transcript.demo) && <i className="typing-cursor"/>}</p> : <div className="transcript-empty"><AudioLines size={20}/><span>Your words will appear here as you speak.</span></div>}</div><div className="manual-entry"><label htmlFor="manual-text">TEXT INPUT FALLBACK</label><textarea id="manual-text" value={manualText} onChange={e => setManualText(e.target.value)} placeholder="Type or paste consultation notes here..." rows={2}/></div><div className="transcript-foot"><label className="record-consent"><input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setRecognitionMessage(''); if (!e.target.checked && listening) { recognitionRef.current?.stop(); setListening(false); setRecognitionMessage("Recording stopped because consent was withdrawn."); } }}/><ShieldCheck size={13}/> Patient consent</label><button className="stop-button" onClick={transcript.demo ? stopRecording : prepareManualNote}><Pause size={15} fill="currentColor"/> {transcript.demo ? 'Stop demo' : 'Prepare note'} <ArrowRight size={15}/></button></div></div></div>
        {recognitionMessage && <div className="inline-message"><CircleHelp size={15}/>{recognitionMessage}</div>}
        {!transcript.demo && listening && <button className="btn btn-secondary stop-secondary" onClick={stopRecording}><MicOff size={15}/> Stop recording</button>}
      </motion.section>}

      {screen === 'processing' && <motion.section key="processing" className="processing-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><div className="processing-orb"><Orb live/></div><div className="eyebrow"><span className="pulse-dot"/> ONE MOMENT</div><h1>Preparing your note<span className="ellipsis">...</span></h1><p>Organizing what you shared into a clear clinical note.</p><div className="process-track"><i/></div><span className="processing-caption"><ShieldCheck size={13}/> Your words stay on this device</span></motion.section>}

      {screen === 'review' && <motion.section key="review" className="review-view" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><div className="review-heading"><div><div className="eyebrow"><FileText size={13}/> NOTE READY FOR REVIEW</div><h1>Review consultation</h1><p>Review and edit every detail before confirming.</p></div><button className="btn btn-quiet" onClick={() => setScreen('recording')}><Mic size={15}/> Add to transcript</button></div>
        <div className="review-grid"><div className="review-left"><section className="card note-card"><div className="card-title"><div className="section-icon"><Stethoscope size={16}/></div><div><h2>Clinical note</h2><p>Structured from the consultation</p></div><span className="editable-tag">EDITABLE</span></div><div className="fields-grid">{([['patient','Patient'],['age','Age'],['gender','Gender'],['duration','Duration'],['symptoms','Symptoms'],['diagnosis','Diagnosis'],['advice','Advice']] as [keyof ClinicalNote,string][]).map(([key,label]) => <label key={key} className={`field ${['symptoms','diagnosis','advice'].includes(key) ? 'field-wide' : ''} ${updated.includes(key) ? 'field-updated' : ''}`}><span>{label}</span><input value={note[key]} onChange={e => updateNote(key, e.target.value)} placeholder="Not mentioned"/></label>)}</div><div className="source-note"><span className="source-dot"/> Extracted from your transcript <span>·</span> Please verify before saving</div></section>
          <section className="card prescription-card"><div className="card-title"><div className="section-icon"><Clipboard size={16}/></div><div><h2>Prescription draft</h2><p>Only details spoken in the consultation</p></div><span className="draft-tag">DRAFT</span></div><div className="medicine-table-wrap"><table className="medicine-table"><thead><tr><th>MEDICINE</th><th>DOSE</th><th>FREQUENCY</th><th>DURATION</th></tr></thead><tbody>{medicines.length ? medicines.map((med, i) => <tr key={`${i}-${med.medicine}`}><td><input aria-label="Medicine" className={updated.includes('medicine') && i === 0 ? 'field-updated' : ''} value={med.medicine} onChange={e => updateMed(i, 'medicine', e.target.value)}/></td><td><input aria-label="Dose" className={med.dose === 'Not specified' || !med.dose ? 'uncertain-field' : ''} value={med.dose} onChange={e => updateMed(i, 'dose', e.target.value)}/></td><td><input aria-label="Frequency" className={updated.includes('med-frequency') && i === 0 ? 'field-updated' : ''} value={med.frequency} onChange={e => updateMed(i, 'frequency', e.target.value)}/></td><td><input aria-label="Duration" className={med.duration === 'Not specified' || !med.duration ? 'uncertain-field' : ''} value={med.duration} onChange={e => updateMed(i, 'duration', e.target.value)}/></td></tr>) : <tr><td colSpan={4} className="empty-medicine">No medicines identified in the transcript.</td></tr>}</tbody></table></div>{medicines.length === 0 && <button className="add-med" onClick={() => { setMedicines(m => [...m, { medicine: '', dose: '', frequency: '', duration: '' }]); setWarningResolved(false); }}><Plus size={14}/> Add medicine spoken in consultation</button>}
            {medicines.length > 0 && !warningResolved && hasMedicationUncertainty(medicines) && <div className="med-warning"><span className="warning-icon">!</span><div><strong>Medication detail needs your review</strong><p>{transcript.demo ? 'Cough syrup dose and duration were not specified. Confirm they were not provided before continuing.' : 'One or more medicine details are missing. Verify the transcript and confirm any values that were not provided.'}</p><button onClick={() => setWarningResolved(true)}><Check size={13}/> Confirm missing details are unspecified</button></div></div>}
            {warningResolved && hasMedicationUncertainty(medicines) && <div className="resolved-note"><CheckCircle2 size={14}/> Medication detail reviewed — unspecified values preserved.</div>}
          </section></div>
          <div className="review-right"><section className="card summary-card"><div className="card-title"><div className="section-icon"><Volume2 size={16}/></div><div><h2>Patient summary</h2><p>A simple explanation to share</p></div></div><div className="summary-lang"><button className={summaryLanguage === 'hi' ? 'selected' : ''} onClick={() => setSummaryLanguage('hi')}>हिन्दी <span>Hindi</span></button><button className={summaryLanguage === 'te' ? 'selected' : ''} onClick={() => setSummaryLanguage('te')}>తెలుగు <span>Telugu</span></button></div><p className="summary-text" lang={summaryLanguage === 'hi' ? 'hi' : 'te'}>{transcript.demo ? summaries[summaryLanguage] : makeSummary(note, summaryLanguage)}</p><button className="copy-button" onClick={copySummary}>{summaryCopied ? <ClipboardCheck size={14}/> : <Clipboard size={14}/>} {summaryCopied ? 'Copied to clipboard' : 'Copy patient summary'}</button><div className="summary-foot"><ShieldCheck size={13}/> Patient-friendly language · Review before sharing</div></section>
            <section className="card voice-edit-card"><div className="edit-title"><div className="section-icon"><AudioLines size={16}/></div><div><h2>Edit with voice</h2><p>Make quick changes naturally</p></div></div><button className="voice-edit-button" onClick={() => { setShowVoiceEdit(!showVoiceEdit); setRecognitionMessage(''); }}><Mic size={15}/>{showVoiceEdit ? 'Close voice edit' : 'Speak an edit command'}<ArrowRight size={14}/></button>{showVoiceEdit && <div className="edit-command"><button className="command-mic" onClick={listenForEdit}><Mic size={14}/></button><input value={command} onChange={e => setCommand(e.target.value)} onKeyDown={e => e.key === 'Enter' && runEditCommand()} placeholder="e.g. Change patient age to 50" aria-label="Voice edit command"/><button className="command-go" onClick={() => runEditCommand()}>Update</button><div className="command-hints"><span onClick={() => {setCommand('Change paracetamol to three times a day.'); runEditCommand('Change paracetamol to three times a day.');}}>“Change paracetamol to three times a day”</span><span onClick={() => {setCommand('Add follow-up in one week.'); runEditCommand('Add follow-up in one week.');}}>“Add follow-up in one week”</span><span onClick={() => {setCommand('Change patient age to 50.'); runEditCommand('Change patient age to 50.');}}>“Change patient age to 50”</span></div></div>}{recognitionMessage && <p className="edit-message">{recognitionMessage}</p>}</section>
          </div></div><div className="review-bottom"><div className="review-source"><span className="source-dot"/> Source transcript <button onClick={() => setScreen('recording')}>View / edit transcript</button></div><button className="btn btn-primary" onClick={() => setScreen('confirm')} disabled={hasMedicationUncertainty(medicines) && !warningResolved}>Continue to confirmation <ArrowRight size={16}/></button></div>
      </motion.section>}

      {screen === 'confirm' && <motion.section key="confirm" className="confirm-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><div className="confirm-icon"><ShieldCheck size={27}/></div><div className="eyebrow">FINAL REVIEW</div><h1>Ready to save?</h1><p className="confirm-lead">Your consultation is stored only in this session. Confirm to finish.</p><div className="confirm-summary"><div><span>PATIENT</span><strong>{note.patient || 'Patient not specified'}{note.age ? ` · ${note.age}` : ''}</strong></div><div><span>DIAGNOSIS</span><strong>{note.diagnosis || 'Not specified'}</strong></div><div><span>MEDICATIONS</span><strong>{medicines.length ? medicines.map(m => m.medicine || 'Medicine').join(', ') : 'None noted'}</strong></div></div>{hasMedicationUncertainty(medicines) && !warningResolved && <div className="inline-message"><CircleHelp size={15}/>Resolve medication details in review before saving.</div>}<div className="confirm-actions"><button className="btn btn-secondary" onClick={() => setScreen('review')}><ArrowLeft size={15}/> Continue editing</button><button className="btn btn-primary" onClick={confirmSave} disabled={hasMedicationUncertainty(medicines) && !warningResolved}><Check size={16}/> Confirm &amp; save</button></div><div className="confirm-privacy"><ShieldCheck size={14}/> Your confirmation is required. Nothing is saved before this step.</div></motion.section>}

      {screen === 'saved' && <motion.section key="saved" className="saved-view" initial={{ opacity: 0, scale: .98 }} animate={{ opacity: 1, scale: 1 }}><div className="saved-check"><Check size={30}/></div><div className="eyebrow">CONSULTATION COMPLETE</div><h1>Saved successfully.</h1><p>Your consultation is saved in this session.</p><div className="saved-patient"><span className="saved-avatar">{(note.patient || 'P').slice(0,1).toUpperCase()}</span><div><strong>{note.patient || 'Patient not specified'}</strong><span>{note.diagnosis || 'Consultation note'} · Today</span></div><CheckCircle2 size={17}/></div><div className="saved-summary"><span>PATIENT SUMMARY · {summaryLanguage === 'hi' ? 'हिन्दी' : 'తెలుగు'}</span><p lang={summaryLanguage === 'hi' ? 'hi' : 'te'}>{transcript.demo ? summaries[summaryLanguage] : makeSummary(note, summaryLanguage)}</p><div><button className="copy-button" onClick={copySummary}>{summaryCopied ? <ClipboardCheck size={14}/> : <Clipboard size={14}/>} {summaryCopied ? 'Copied' : 'Copy summary'}</button><button className="share-button" onClick={shareSummary}><ArrowRight size={14}/> Share summary</button></div></div><button className="new-consult" onClick={reset}><Plus size={15}/> Start a new consultation</button></motion.section>}
    </AnimatePresence>
  </main><footer className="app-footer"><span>VOICE SCRIBE <i/> CLINICAL NOTE ASSISTANT</span><span><ShieldCheck size={13}/> PRIVATE BY DESIGN</span>{showHelp && <div className="help-backdrop" role="presentation" onClick={() => setShowHelp(false)}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={e => e.stopPropagation()}><button className="help-close" aria-label="Close help" onClick={() => setShowHelp(false)}>×</button><div className="section-icon"><CircleHelp size={17}/></div><h2 id="help-title">Using Voice Scribe</h2><p>Start a consultation after confirming patient consent, or try the sample demo without a microphone. Review every generated field and medication detail before confirming.</p><p>Speech recognition varies by browser and may not reliably understand mixed-language speech. Your transcript is preserved on this page, and you can use the text entry whenever needed.</p><button className="btn btn-primary" onClick={() => setShowHelp(false)}>Got it <Check size={14}/></button></section></div>}</footer></div>;
}

function formatTime(seconds: number) { return `${String(Math.floor(seconds / 60)).padStart(2,'0')}:${String(seconds % 60).padStart(2,'0')}`; }
function parseNote(text: string): ClinicalNote {
  const note = { ...emptyNote }; const age = text.match(/\b(\d{1,3})\s*(?:year|yr|years|yo)?\b/i); if (age && Number(age[1]) < 120) note.age = age[1];
  const patient = text.match(/patient\s+([A-Z][a-z]+)/i); if (patient) note.patient = patient[1];
  if (/\bmale\b/i.test(text)) note.gender = 'Male'; else if (/\bfemale\b/i.test(text)) note.gender = 'Female';
  const duration = text.match(/(?:for|since|past)\s+(\w+(?:\s+\w+)?)\s+(days?|weeks?|months?)/i); if (duration) note.duration = `${duration[1]} ${duration[2]}`;
  const diagnosis = text.match(/diagnosis(?: is|:)?\s+([^.,;]+)/i); if (diagnosis) note.diagnosis = diagnosis[1].trim();
  const advice = text.match(/(?:review|follow.?up|advised to)\s+([^.,;]+)/i); if (advice) note.advice = `${text.match(/review|follow.?up/i)?.[0] ?? 'Review'} ${advice[1]}`.trim();
  const symptoms = text.match(/(?:symptoms?(?: are| include)?|complains? of|presenting with)\s+([^.;]+)/i); if (symptoms) note.symptoms = symptoms[1].trim();
  return note;
}
function parseMedicines(text: string): Medicine[] {
  const results: Medicine[] = []; const rx = /\b(paracetamol|acetaminophen|amoxicillin|ibuprofen|azithromycin|cough syrup)\b([^.;]*)/ig; let match: RegExpExecArray | null;
  while ((match = rx.exec(text)) !== null) { const tail = match[2]; const doseMatch = tail.match(/\b(\d+(?:\.\d+)?\s*(?:mg|ml|g|mcg))\b/i); const frequencyMatch = tail.match(/\b(once|twice|thrice|three times|four times|at night|daily|every \w+)\b(?:\s+(?:a|per)\s+day)?/i); const durationMatch = tail.match(/\b(?:for\s+)?(\d+\s*(?:days?|weeks?))\b/i); results.push({ medicine: match[1], dose: doseMatch?.[1] || 'Not specified', frequency: frequencyMatch ? frequencyMatch[0].replace(/\ba day\b/i,'daily') : 'Not specified', duration: durationMatch?.[1] || 'Not specified' }); }
  return results;
}
function hasMedicationUncertainty(medicines: Medicine[]) { return medicines.some(m => !m.medicine.trim() || !m.dose.trim() || !m.frequency.trim() || !m.duration.trim() || [m.dose, m.frequency, m.duration].some(value => value.toLowerCase() === 'not specified')); }
function makeSummary(note: ClinicalNote, lang: 'hi' | 'te') { const symptom = note.symptoms || (lang === 'hi' ? 'आपकी बताई तकलीफ़' : 'మీరు తెలిపిన లక్షణాలు'); const duration = note.duration || (lang === 'hi' ? 'कुछ समय' : 'కొంతకాలంగా'); const advice = note.advice || (lang === 'hi' ? 'अपने डॉक्टर से सलाह लें' : 'మీ వైద్యుడి సలహా పాటించండి'); return lang === 'hi' ? `आपको ${duration} से ${symptom} की शिकायत है। ${advice}। अपने डॉक्टर की सलाह का पालन करें।` : `మీకు ${duration}గా ${symptom} ఉన్నాయి. ${advice}. మీ డాక్టర్ సూచనలను పాటించండి.`; }

interface SpeechResultEvent { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface SpeechRecognitionLike { lang: string; continuous: boolean; interimResults: boolean; onstart: (() => void) | null; onresult: ((event: SpeechResultEvent) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void }
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
declare global { interface Window { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor } }
