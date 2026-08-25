/**
 * codesuu Video & Audio Content Scanner — FULLY OPERATIONAL
 *
 * Video scanning: captures frames from live video elements every 15s,
 *   sends to backend Claude Vision API for analysis.
 *
 * Audio scanning: uses the browser's built-in Web Speech Recognition API
 *   for zero-cost, real-time speech-to-text, then sends transcripts to the
 *   backend Claude text analysis endpoint. Works in Chrome and Edge.
 *
 * Both scanners auto-report critical violations to the backend.
 */

import axiosInstance from "./axios";
import { THREAT_LEVEL, THREAT_CATEGORY } from "./aiContentAnalyzer";

// ── Scanning configuration ────────────────────────────────────────────────────
const CONFIG = {
  // Video scanning
  VIDEO_FRAME_INTERVAL: 15000,   // Capture frame every 15 seconds
  VIDEO_FRAME_QUALITY: 0.7,      // JPEG quality
  VIDEO_MAX_DIMENSION: 800,      // Max pixel dimension

  // Audio scanning (speech recognition)
  SPEECH_LANG: "en-US",
  SPEECH_BATCH_DELAY: 3000,      // Wait 3s after last word before sending batch
  SPEECH_MAX_BATCH: 300,         // Max characters per batch sent to AI
};

// ── Video Frame Scanner ───────────────────────────────────────────────────────
export class VideoFrameScanner {
  constructor(sessionId, onViolationDetected) {
    this.sessionId = sessionId;
    this.onViolationDetected = onViolationDetected;
    this.isScanning = false;
    this.scanInterval = null;
    this.violationCount = 0;
    this.lastScanTime = null;
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d");
  }

  start(videoElements) {
    if (this.isScanning) return;
    this.isScanning = true;
    this.videoElements = videoElements;
    console.log(`[VideoScanner] Started for session ${this.sessionId}`);

    // First scan after 3s (let video settle)
    setTimeout(() => this.scanAllFrames(), 3000);

    this.scanInterval = setInterval(() => {
      this.scanAllFrames();
    }, CONFIG.VIDEO_FRAME_INTERVAL);
  }

  stop() {
    if (!this.isScanning) return;
    this.isScanning = false;
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
    console.log(`[VideoScanner] Stopped. Violations: ${this.violationCount}`);
  }

  async scanAllFrames() {
    if (!this.isScanning) return;

    const videos = typeof this.videoElements === "function"
      ? this.videoElements()
      : this.videoElements || [];

    if (!videos.length) return;
    this.lastScanTime = Date.now();

    for (const video of videos) {
      // readyState >= 2 = HAVE_CURRENT_DATA
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        await this.scanVideoElement(video);
      }
    }
  }

  async scanVideoElement(video) {
    try {
      const frame = this.captureFrame(video);
      if (!frame) return;

      const result = await this.analyzeFrame(frame);
      if (result && result.level !== THREAT_LEVEL.SAFE) {
        this.violationCount++;
        this.onViolationDetected({ type: "video", ...result, timestamp: Date.now() });
      }
    } catch (err) {
      console.error("[VideoScanner] Scan error:", err);
    }
  }

  captureFrame(video) {
    try {
      const { videoWidth, videoHeight } = video;
      if (!videoWidth || !videoHeight) return null;

      const scale = Math.min(
        CONFIG.VIDEO_MAX_DIMENSION / videoWidth,
        CONFIG.VIDEO_MAX_DIMENSION / videoHeight,
        1
      );

      this.canvas.width  = Math.floor(videoWidth  * scale);
      this.canvas.height = Math.floor(videoHeight * scale);
      this.ctx.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);

      return this.canvas.toDataURL("image/jpeg", CONFIG.VIDEO_FRAME_QUALITY);
    } catch (err) {
      console.error("[VideoScanner] Frame capture error:", err);
      return null;
    }
  }

  async analyzeFrame(frameDataUrl) {
    try {
      // FIX: removed duplicate /api/ prefix — axiosInstance already adds the base
      const { data } = await axiosInstance.post("/moderation/analyze-video-frame", {
        sessionId: this.sessionId,
        frame: frameDataUrl,
        timestamp: Date.now(),
      });
      return data;
    } catch (err) {
      console.error("[VideoScanner] API error:", err.message);
      return null;
    }
  }

  getStats() {
    return {
      isScanning: this.isScanning,
      violationCount: this.violationCount,
      lastScanTime: this.lastScanTime,
    };
  }
}

// ── Speech Recognition Audio Scanner ─────────────────────────────────────────
/**
 * Uses the browser's built-in SpeechRecognition API (Chrome / Edge) for
 * real-time transcription — no additional API key required.
 *
 * Flow: speech → transcript → batch → /moderation/analyze-text?context=audio_transcript
 *
 * Falls back to "unavailable" gracefully in Firefox / Safari (no SpeechRecognition).
 */
export class AudioStreamScanner {
  constructor(sessionId, onViolationDetected, onTranscriptUpdate) {
    this.sessionId = sessionId;
    this.onViolationDetected = onViolationDetected;
    this.onTranscriptUpdate = onTranscriptUpdate || null;
    this.isScanning = false;
    this.recognition = null;
    this.violationCount = 0;
    this.lastTranscriptTime = null;
    this.pendingWords = [];
    this.batchTimer = null;
    this.supported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  async start() {
    if (this.isScanning) return;

    if (!this.supported) {
      console.warn("[AudioScanner] Web Speech API not supported in this browser. Audio scanning disabled.");
      return;
    }

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true; // show interim for UI
      this.recognition.lang = CONFIG.SPEECH_LANG;
      this.recognition.maxAlternatives = 1;

      this.recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript.trim();
          if (!transcript) continue;

          if (event.results[i].isFinal) {
            // Final transcript — add to pending batch
            this.pendingWords.push(transcript);
            this.lastTranscriptTime = Date.now();
            if (this.onTranscriptUpdate) {
              this.onTranscriptUpdate({ text: transcript, isFinal: true });
            }
            this.scheduleBatch();
          } else {
            // Interim — just update UI
            if (this.onTranscriptUpdate) {
              this.onTranscriptUpdate({ text: transcript, isFinal: false });
            }
          }
        }
      };

      this.recognition.onerror = (e) => {
        // no-speech is normal (silence), don't log it
        if (e.error !== "no-speech" && e.error !== "aborted") {
          console.warn("[AudioScanner] Speech recognition error:", e.error);
        }
      };

      this.recognition.onend = () => {
        // Auto-restart if still supposed to be scanning
        if (this.isScanning) {
          try {
            this.recognition.start();
          } catch (startError) {
            console.debug("[AudioScanner] Recognition restart skipped:", startError?.message || startError);
          }
        }
      };

      this.recognition.start();
      this.isScanning = true;
      console.log(`[AudioScanner] Speech recognition started for session ${this.sessionId}`);
    } catch (err) {
      console.error("[AudioScanner] Failed to start:", err);
    }
  }

  /**
   * Schedule a batch analysis after SPEECH_BATCH_DELAY ms of silence
   */
  scheduleBatch() {
    if (this.batchTimer) clearTimeout(this.batchTimer);
    this.batchTimer = setTimeout(() => this.flushBatch(), CONFIG.SPEECH_BATCH_DELAY);
  }

  /**
   * Send accumulated transcript text to AI for analysis
   */
  async flushBatch() {
    if (!this.pendingWords.length) return;

    // Join words, cap at max chars
    const text = this.pendingWords.join(" ").slice(0, CONFIG.SPEECH_MAX_BATCH);
    this.pendingWords = [];

    if (text.trim().length < 5) return; // Too short to analyze

    try {
      // Reuse the text analysis endpoint with audio_transcript context
      const { data } = await axiosInstance.post("/moderation/analyze-text", {
        text,
        context: "audio_transcript",
        sessionId: this.sessionId,
      });

      if (data && data.level !== THREAT_LEVEL.SAFE) {
        this.violationCount++;
        this.onViolationDetected({
          type: "audio",
          transcript: text,
          ...data,
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      console.error("[AudioScanner] Analysis error:", err.message);
    }
  }

  stop() {
    if (!this.isScanning) return;
    this.isScanning = false;

    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }

    // Flush anything still pending
    if (this.pendingWords.length) {
      this.flushBatch().catch(() => {});
    }

    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (stopError) {
        console.debug("[AudioScanner] Recognition stop skipped:", stopError?.message || stopError);
      }
      this.recognition = null;
    }

    console.log(`[AudioScanner] Stopped. Violations: ${this.violationCount}`);
  }

  isSupported() {
    return this.supported;
  }

  getStats() {
    return {
      isScanning: this.isScanning,
      violationCount: this.violationCount,
      lastTranscriptTime: this.lastTranscriptTime,
      supported: this.supported,
    };
  }
}

// ── Unified Session Monitor ───────────────────────────────────────────────────
export class SessionMonitor {
  constructor(sessionId) {
    this.sessionId = sessionId;
    this.videoScanner = null;
    this.audioScanner = null;
    this.violations = [];
    this.listeners = new Set();
    this.transcriptListeners = new Set();
    this.stats = {
      totalScans: 0,
      totalViolations: 0,
      videoViolations: 0,
      audioViolations: 0,
      startTime: null,
    };
  }

  /**
   * Start monitoring.
   * @param {Object} opts
   * @param {Function|HTMLVideoElement[]} opts.videoElements - getter fn or array of <video>
   * @param {Function} [opts.onTranscriptUpdate] - callback(text, isFinal) for UI
   */
  start({ videoElements, onTranscriptUpdate } = {}) {
    this.stats.startTime = Date.now();

    if (videoElements) {
      this.videoScanner = new VideoFrameScanner(
        this.sessionId,
        this.handleViolation.bind(this)
      );
      this.videoScanner.start(videoElements);
    }

    // Audio scanner — no mediaStream needed, uses Web Speech API directly
    this.audioScanner = new AudioStreamScanner(
      this.sessionId,
      this.handleViolation.bind(this),
      (transcript) => {
        // Notify UI of transcript updates
        this.transcriptListeners.forEach(fn => {
          try {
            fn(transcript);
          } catch (listenerError) {
            console.debug("[SessionMonitor] Transcript listener error:", listenerError?.message || listenerError);
          }
        });
        if (onTranscriptUpdate) onTranscriptUpdate(transcript);
      }
    );
    this.audioScanner.start();

    console.log(`[SessionMonitor] Monitoring started for session ${this.sessionId}`);
  }

  stop() {
    if (this.videoScanner) { this.videoScanner.stop(); this.videoScanner = null; }
    if (this.audioScanner) { this.audioScanner.stop(); this.audioScanner = null; }
    console.log(`[SessionMonitor] Stopped. Stats:`, this.stats);
  }

  handleViolation(violation) {
    this.violations.push(violation);
    this.stats.totalViolations++;
    if (violation.type === "video")  this.stats.videoViolations++;
    if (violation.type === "audio")  this.stats.audioViolations++;

    this.listeners.forEach(fn => {
      try {
        fn(violation);
      } catch (listenerError) {
        console.debug("[SessionMonitor] Violation listener error:", listenerError?.message || listenerError);
      }
    });

    // Auto-report critical and blocked violations
    if (violation.autoReport || violation.level === THREAT_LEVEL.CRITICAL || violation.level === THREAT_LEVEL.BLOCKED) {
      this.reportViolation(violation);
    }
  }

  async reportViolation(violation) {
    try {
      // FIX: removed duplicate /api/ prefix
      await axiosInstance.post("/moderation/report", {
        sessionId:      this.sessionId,
        context:        violation.type === "video" ? "video_frame" : "audio_transcription",
        threatLevel:    violation.level,
        category:       violation.category,
        reason:         violation.reason,
        contentPreview: (violation.transcript || violation.description || "").slice(0, 300),
        detectedBy:     "ai",
        aiConfidence:   violation.confidence,
        actionTaken:    "auto_reported",
        autoReported:   true,
      });
      console.log(`[SessionMonitor] Violation reported:`, violation.category, violation.level);
    } catch (err) {
      console.error("[SessionMonitor] Failed to report:", err.message);
    }
  }

  onViolation(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  onTranscript(callback) {
    this.transcriptListeners.add(callback);
    return () => this.transcriptListeners.delete(callback);
  }

  getStats() {
    return {
      ...this.stats,
      uptime:            this.stats.startTime ? Date.now() - this.stats.startTime : 0,
      video:             this.videoScanner?.getStats() || { isScanning: false },
      audio:             this.audioScanner?.getStats() || { isScanning: false },
      audioSupported:    this.audioScanner?.isSupported() ?? false,
      recentViolations:  this.violations.slice(-10),
    };
  }

  getViolations() { return [...this.violations]; }
  clearViolations() {
    this.violations = [];
    this.stats.totalViolations = 0;
    this.stats.videoViolations = 0;
    this.stats.audioViolations = 0;
  }
}

export { CONFIG };
