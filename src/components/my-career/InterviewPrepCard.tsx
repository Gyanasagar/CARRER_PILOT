import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  Play,
  Sparkles,
  Square,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useCareerStore } from '../../store/useCareerStore';
import {
  evaluateInterviewAnswerViaAI,
  generateInterviewPrepViaAI,
} from '../../services/aiService';
import type {
  InterviewEvaluationResult,
  InterviewPrepResult,
} from '../../types/career';

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const FILLER_REGEX = /\b(um|uh|er|ah|like|basically|actually|literally|you know|sort of|kind of)\b/gi;

function countFillers(text: string): number {
  const m = text.match(FILLER_REGEX);
  return m ? m.length : 0;
}

export function InterviewPrepCard() {
  const {
    profile,
    milestones,
    scoredJobs,
    applications,
    interviewTargetAppId,
    setInterviewTargetAppId,
  } = useCareerStore();

  const targetOptions = useMemo(() => {
    const appTargets = applications
      .filter((a) => a.approvalStatus !== 'Discovered' && a.approvalStatus !== 'Rejected')
      .map((a) => {
        const matched = scoredJobs.find((s) => s.job.id === a.jobId);
        return {
          key: `app:${a.id}`,
          company: a.company,
          role: a.role,
          stage: a.stage,
          requiredSkills: matched?.job.requiredSkills ?? profile.coreSkills.slice(0, 5),
          jdSummary: matched?.job.jdSummary ?? a.tailoredSummary,
        };
      });
    const jobTargets = scoredJobs.slice(0, 12).map(({ job }) => ({
      key: `job:${job.id}`,
      company: job.company,
      role: job.role,
      stage: 'Discovery',
      requiredSkills: job.requiredSkills || [],
      jdSummary: job.jdSummary || '',
    }));
    return [...appTargets, ...jobTargets];
  }, [applications, scoredJobs, profile.coreSkills]);

  const [selectedKey, setSelectedKey] = useState<string>(() => {
    if (interviewTargetAppId) return `app:${interviewTargetAppId}`;
    return targetOptions[0]?.key ?? '';
  });

  const selectedTarget = useMemo(
    () => targetOptions.find((t) => t.key === selectedKey) ?? targetOptions[0] ?? null,
    [targetOptions, selectedKey]
  );

  const [busy, setBusy] = useState(false);
  const [prep, setPrep] = useState<InterviewPrepResult | null>(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);

  // Voice & Webcam practice state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const coachRef = useRef<number | null>(null);
  const prevFrameRef = useRef<number | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [recording, setRecording] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lightingLabel, setLightingLabel] = useState<'Good' | 'Dim' | 'Bright'>('Good');
  const [framingLabel, setFramingLabel] = useState<'Centered' | 'Check angle'>('Centered');
  const [stabilityLabel, setStabilityLabel] = useState<'Steady' | 'Restless'>('Steady');

  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<InterviewEvaluationResult | null>(null);

  const stopAllMedia = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (coachRef.current) {
      window.clearInterval(coachRef.current);
      coachRef.current = null;
    }
    if (recogRef.current) {
      try {
        recogRef.current.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      recogRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      stopAllMedia();
    };
  }, []);

  // Automatically load interview prep when opened from an Approved/Interview application card
  useEffect(() => {
    if (!interviewTargetAppId) return;
    const key = `app:${interviewTargetAppId}`;
    setSelectedKey(key);
    setPrep(null);
    setEvaluation(null);
    setInterviewTargetAppId(null);
  }, [interviewTargetAppId, setInterviewTargetAppId]);

  const handleGenerate = async () => {
    if (!selectedTarget || busy) return;
    setBusy(true);
    setEvaluation(null);
    setTranscript('');
    setInterimText('');
    setActiveQuestionIdx(0);
    try {
      const res = await generateInterviewPrepViaAI({
        job: {
          company: selectedTarget.company,
          role: selectedTarget.role,
          requiredSkills: selectedTarget.requiredSkills,
          jdSummary: selectedTarget.jdSummary,
        },
        profile,
        milestones,
      });
      setPrep(res);
    } finally {
      setBusy(false);
    }
  };

  const startWebcam = async () => {
    setMediaNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('Webcam is unavailable in this browser — you can still practice with voice or text.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 40);

      // Lightweight on-device visual coach (zero video uploaded)
      coachRef.current = window.setInterval(() => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || video.readyState < 2) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const w = 64;
        const h = 48;
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);
        const frame = ctx.getImageData(0, 0, w, h).data;

        let totalLum = 0;
        let leftLum = 0;
        let rightLum = 0;
        let upperCenterLum = 0;
        let upperCount = 0;

        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            const idx = (y * w + x) * 4;
            const lum = frame[idx] * 0.299 + frame[idx + 1] * 0.587 + frame[idx + 2] * 0.114;
            totalLum += lum;
            if (x < w / 2) leftLum += lum;
            else rightLum += lum;
            if (y >= h * 0.15 && y <= h * 0.6 && x >= w * 0.25 && x <= w * 0.75) {
              upperCenterLum += lum;
              upperCount += 1;
            }
          }
        }
        const avgLum = totalLum / (w * h);
        setLightingLabel(avgLum < 60 ? 'Dim' : avgLum > 215 ? 'Bright' : 'Good');

        const balanceDiff = Math.abs(leftLum - rightLum) / (w * h * 0.5);
        const centerMean = upperCount > 0 ? upperCenterLum / upperCount : avgLum;
        setFramingLabel(balanceDiff < 38 && centerMean > 35 ? 'Centered' : 'Check angle');

        if (prevFrameRef.current !== null) {
          const motionDelta = Math.abs(avgLum - prevFrameRef.current);
          setStabilityLabel(motionDelta < 9 ? 'Steady' : 'Restless');
        }
        prevFrameRef.current = avgLum;
      }, 650);
    } catch {
      setMediaNotice('Camera permission declined — switch to voice or type your answer below.');
      setCameraOn(false);
    }
  };

  const stopWebcam = () => {
    if (coachRef.current) {
      window.clearInterval(coachRef.current);
      coachRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  };

  const startVoiceAnswer = () => {
    setMediaNotice(null);
    setEvaluation(null);
    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechCtor) {
      setMediaNotice('Live speech transcription is unavailable in this browser — type or paste your answer below to get full AI feedback.');
      return;
    }

    try {
      const recog = new SpeechCtor();
      recog.continuous = true;
      recog.interimResults = true;
      recog.lang = 'en-US';
      recog.onresult = (ev) => {
        let finalChunk = '';
        let interim = '';
        for (let i = 0; i < ev.results.length; i += 1) {
          const res = ev.results[i];
          if (res.isFinal) finalChunk += `${res[0].transcript} `;
          else interim += res[0].transcript;
        }
        setTranscript(finalChunk.trim());
        setInterimText(interim);
      };
      recog.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setMediaNotice('Microphone permission was blocked — allow mic access or type your answer.');
        }
        setRecording(false);
      };
      recog.onend = () => {
        setRecording(false);
        setInterimText('');
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
      };

      setTranscript('');
      setInterimText('');
      setElapsedSec(0);
      setRecording(true);
      recogRef.current = recog;
      recog.start();
      timerRef.current = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    } catch {
      setMediaNotice('Could not start microphone transcription — try typing your answer below.');
      setRecording(false);
    }
  };

  const stopVoiceAnswer = () => {
    if (recogRef.current) {
      try {
        recogRef.current.stop();
      } catch {
        // Ignore
      }
      recogRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    setInterimText('');
  };

  const combinedAnswer = `${transcript}${interimText ? ` ${interimText}` : ''}`.trim();
  const wordCount = combinedAnswer ? combinedAnswer.split(/\s+/).filter(Boolean).length : 0;
  const fillerCount = countFillers(combinedAnswer);
  const wpm = elapsedSec >= 4 ? Math.round((wordCount / elapsedSec) * 60) : null;

  const currentQuestion = prep?.questions[activeQuestionIdx] ?? null;

  const handleEvaluate = async () => {
    if (!currentQuestion || !selectedTarget || combinedAnswer.length < 10 || evaluating) return;
    if (recording) stopVoiceAnswer();
    setEvaluating(true);
    try {
      const res = await evaluateInterviewAnswerViaAI({
        question: currentQuestion.question,
        answer: combinedAnswer,
        company: selectedTarget.company,
        role: selectedTarget.role,
        wpm,
        fillerCount,
      });
      setEvaluation(res);
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#101827]/82 p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">AI Interview Studio</h2>
          <p className="text-xs text-slate-400">
            Practice out loud with optional webcam framing checks, live voice transcript, speaking pace, and instant AI answer scoring.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#55E6A5]">
          <Camera className="h-3.5 w-3.5" />
          <span>Video stays 100% on-device</span>
        </span>
      </div>

      {/* Role Selector + Generate */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          value={selectedTarget?.key ?? ''}
          onChange={(e) => {
            setSelectedKey(e.target.value);
            setPrep(null);
            setEvaluation(null);
            stopVoiceAnswer();
          }}
          className="h-10 flex-1 rounded-xl border border-white/10 bg-[#070B14] px-3 text-xs text-white focus:border-[#55E6A5] focus:outline-none"
        >
          {targetOptions.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.company} — {opt.role} ({opt.stage})
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy || !selectedTarget}
          onClick={() => void handleGenerate()}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#55E6A5] px-5 text-xs font-bold text-[#060A14] hover:bg-[#73EBB5] disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{busy ? 'Generating…' : prep ? 'Refresh Questions' : 'Load Interview Questions'}</span>
        </button>
      </div>

      {!prep && (
        <div className="rounded-xl border border-white/[0.06] bg-[#070B14]/70 p-6 text-center">
          <MessageSquareText className="mx-auto h-6 w-6 text-[#55E6A5]" />
          <p className="mt-2 font-display text-sm font-semibold text-white">
            Ready to rehearse for {selectedTarget?.company ?? 'your next interview'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Load 5 role-specific questions first, then answer by voice, webcam, or text to get structured feedback.
          </p>
        </div>
      )}

      {prep && (
        <div className="space-y-5">
          {/* Focus Tip */}
          <div className="rounded-xl border border-[#55E6A5]/25 bg-[#55E6A5]/8 px-4 py-2.5 text-xs text-emerald-100">
            <strong className="text-[#55E6A5]">Focus Tip: </strong>
            {prep.focusTip}
          </div>

          {/* Question Picker Strip */}
          <div className="flex flex-wrap gap-1.5">
            {prep.questions.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setActiveQuestionIdx(idx);
                  setEvaluation(null);
                  setTranscript('');
                  setInterimText('');
                  setElapsedSec(0);
                  if (recording) stopVoiceAnswer();
                }}
                className={`h-8 rounded-lg px-3 font-mono text-[11px] font-semibold transition-colors ${
                  idx === activeQuestionIdx
                    ? 'bg-[#4DA3FF] text-[#060A14]'
                    : 'border border-white/10 bg-[#070B14] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                Q{idx + 1} · {item.type}
              </button>
            ))}
          </div>

          {currentQuestion && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
              {/* Left: Optional Webcam Coaching Preview */}
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#070B14]/85 p-3.5">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-white/10 bg-[#0B1220]">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className={`h-full w-full -scale-x-100 object-cover ${cameraOn ? 'opacity-100' : 'opacity-0'}`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {cameraOn ? (
                    <div className="pointer-events-none absolute inset-4 rounded-md border border-dashed border-[#55E6A5]/35">
                      <span className="sr-only">Eye-line framing guide</span>
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                      <CameraOff className="h-6 w-6 text-slate-500" />
                      <p className="mt-2 text-xs font-medium text-slate-300">Camera off (optional)</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Turn on for local framing, lighting &amp; posture checks.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => (cameraOn ? stopWebcam() : void startWebcam())}
                    className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      cameraOn
                        ? 'border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
                        : 'bg-[#4DA3FF] text-[#060A14] hover:bg-[#6CB5FF]'
                    }`}
                  >
                    {cameraOn ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
                    <span>{cameraOn ? 'Stop Camera' : 'Enable Webcam'}</span>
                  </button>
                </div>

                {cameraOn && (
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                    <div className="rounded-md bg-[#0E1626] p-2">
                      <Sun className={`mx-auto h-3.5 w-3.5 ${lightingLabel === 'Good' ? 'text-[#55E6A5]' : 'text-amber-300'}`} />
                      <p className="mt-1 font-mono font-semibold text-white">{lightingLabel}</p>
                      <p className="text-slate-500">Light</p>
                    </div>
                    <div className="rounded-md bg-[#0E1626] p-2">
                      <UserCheck className={`mx-auto h-3.5 w-3.5 ${framingLabel === 'Centered' ? 'text-[#55E6A5]' : 'text-amber-300'}`} />
                      <p className="mt-1 font-mono font-semibold text-white">{framingLabel}</p>
                      <p className="text-slate-500">Frame</p>
                    </div>
                    <div className="rounded-md bg-[#0E1626] p-2">
                      <CheckCircle2 className={`mx-auto h-3.5 w-3.5 ${stabilityLabel === 'Steady' ? 'text-[#55E6A5]' : 'text-amber-300'}`} />
                      <p className="mt-1 font-mono font-semibold text-white">{stabilityLabel}</p>
                      <p className="text-slate-500">Posture</p>
                    </div>
                  </div>
                )}

                {mediaNotice && (
                  <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-2.5 py-2 text-[11px] leading-snug text-amber-200">
                    {mediaNotice}
                  </p>
                )}
              </div>

              {/* Right: Active Question + Voice Controls + Answer Box + AI Evaluation */}
              <div className="flex flex-col gap-3.5">
                <div className="rounded-xl border border-white/[0.08] bg-[#070B14]/85 p-4">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#36E0D0]">
                    Question {activeQuestionIdx + 1} of {prep.questions.length} · {currentQuestion.type}
                  </p>
                  <p className="mt-1.5 font-display text-base font-bold leading-snug text-white">
                    {currentQuestion.question}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                    <strong className="text-slate-300">Coaching Angle:</strong> {currentQuestion.answerAngle}
                  </p>
                </div>

                {/* Voice Recorder + Live Delivery Metrics */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => (recording ? stopVoiceAnswer() : startVoiceAnswer())}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors ${
                        recording
                          ? 'bg-rose-500 text-white hover:bg-rose-400'
                          : 'bg-[#9275FF] text-white hover:bg-[#A68EFF]'
                      }`}
                    >
                      {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      <span>{recording ? 'Stop Recording' : 'Start Voice Answer'}</span>
                    </button>
                    {!recording && transcript && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <MicOff className="h-3 w-3" /> Captured
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-slate-300">
                    <span>{elapsedSec}s</span>
                    <span className="text-slate-600">·</span>
                    <span>{wpm ? `${wpm} WPM` : '— WPM'}</span>
                    <span className="text-slate-600">·</span>
                    <span className={fillerCount >= 3 ? 'text-amber-300' : 'text-slate-300'}>
                      {fillerCount} filler{fillerCount === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                {/* Transcript / Typed Answer Box */}
                <textarea
                  rows={4}
                  value={recording ? combinedAnswer : transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Speak with Start Voice Answer above, or type your answer here to get scored feedback…"
                  className="w-full rounded-xl border border-white/10 bg-[#070B14] px-3.5 py-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-[#4DA3FF] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    {wordCount} words · Target 40–150 words using Situation → Action → Result.
                  </span>
                  <button
                    type="button"
                    disabled={evaluating || combinedAnswer.length < 10}
                    onClick={() => void handleEvaluate()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#55E6A5] px-4 text-xs font-bold text-[#060A14] hover:bg-[#73EBB5] disabled:opacity-50"
                  >
                    {evaluating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{evaluating ? 'Scoring Answer…' : 'Get AI Answer Feedback'}</span>
                  </button>
                </div>

                {/* Evaluation Feedback Card */}
                {evaluation && (
                  <div className="space-y-3 rounded-xl border border-[#55E6A5]/30 bg-[#0B1B1D] p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-bold text-white">{evaluation.verdict}</p>
                        <p className="text-[10px] text-slate-400">
                          {evaluation.source === 'gemini' ? 'Gemini AI Evaluation' : 'Structured Local Rubric'}
                        </p>
                      </div>
                      <span className="font-mono text-2xl font-extrabold text-[#55E6A5]">
                        {evaluation.overallScore}/100
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                      {[
                        { label: 'Relevance', val: evaluation.relevanceScore },
                        { label: 'STAR Structure', val: evaluation.structureScore },
                        { label: 'Clarity & Pace', val: evaluation.clarityScore },
                      ].map((m) => (
                        <div key={m.label} className="rounded-lg bg-[#070B14]/70 px-3 py-2 text-center">
                          <p className="text-sm font-bold text-white">{m.val}</p>
                          <p className="text-[10px] text-slate-400">{m.label}</p>
                        </div>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-[11px] font-semibold text-[#55E6A5]">What worked</p>
                        <ul className="space-y-1 text-[11px] text-slate-200">
                          {evaluation.strengths.map((s, i) => (
                            <li key={i}>• {s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="mb-1 text-[11px] font-semibold text-amber-300">How to sharpen</p>
                        <ul className="space-y-1 text-[11px] text-slate-200">
                          {evaluation.improvements.map((s, i) => (
                            <li key={i}>• {s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-lg border border-white/10 bg-[#070B14]/75 p-3">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#4DA3FF]">
                        Tighter Rewrite Example
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-200">
                        {evaluation.suggestedRewrite}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
