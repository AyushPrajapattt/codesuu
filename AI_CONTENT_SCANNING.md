# AI Content Scanning Feature

## Overview

The AI Content Scanning feature provides real-time monitoring and detection of suspicious activities, inappropriate content, terrorism planning, sexual content, violence, and other safety violations in meetings and coding sessions. This system analyzes video frames, audio streams, and chat messages to ensure a safe and professional environment.

## Features

### 1. **Real-Time Video Frame Analysis**
- Captures video frames every 15 seconds from all participants
- Analyzes frames using AI vision models to detect:
  - Nudity and sexual content
  - Violence and weapons
  - Drugs and drug paraphernalia
  - Hate symbols and terrorist symbols
  - Self-harm content
  - Child exploitation indicators
  
### 2. **Audio Stream Monitoring**
- Continuously monitors audio streams from all participants
- Transcribes audio to text in real-time
- Analyzes transcriptions for:
  - Terrorism planning and extremist content
  - Violence planning and threats
  - Hate speech and harassment
  - Sexual harassment
  - Drug trafficking discussions
  - Weapons discussions
  - Human trafficking indicators
  - Illegal activity planning

### 3. **Chat Message Scanning**
- Pre-existing feature enhanced with the new monitoring system
- Scans all chat messages before they are sent
- Blocks messages containing threats or violations
- Auto-reports critical violations

### 4. **Automated Threat Response**
- **Critical violations**: Automatically reported to moderators
- **High-confidence threats**: Flagged for immediate review
- **Visual alerts**: Real-time notifications to session participants
- **Admin dashboard**: Live monitoring feed for administrators

## Architecture

### Frontend Components

#### `videoAudioScanner.js`
Core scanning engine with three main classes:

- **VideoFrameScanner**: Captures and analyzes video frames
  - Configurable scan interval (default: 15 seconds)
  - Automatic frame quality optimization
  - Batch processing for multiple participants

- **AudioStreamScanner**: Processes audio streams
  - Real-time audio buffering
  - Configurable chunk duration (default: 10 seconds)
  - PCM encoding for transcription

- **SessionMonitor**: Unified monitoring coordinator
  - Manages both video and audio scanners
  - Tracks violation statistics
  - Handles violation callbacks and reporting

#### `AIScannerBadge.jsx`
UI components for displaying scanning status:

- **AIScannerBadge**: Compact badge showing active scanning
- **ScanningStatsPanel**: Detailed stats dropdown
- **ScanningIndicator**: Animated scanning activity indicator
- **ViolationAlert**: Real-time violation notifications

#### `SessionMonitoringDashboard.jsx`
Admin dashboard panel featuring:

- Real-time violation feed
- Scanning statistics by type (video/audio/chat)
- Category-based filtering
- Auto-refresh capability
- Detailed violation reports with context

### Backend Components

#### Moderation Controller (`moderationController.js`)

New endpoints added:

1. **POST `/api/moderation/analyze-video-frame`**
   - Accepts base64-encoded video frame
   - Returns AI analysis result
   - Logs scan activity

2. **POST `/api/moderation/analyze-audio`**
   - Accepts base64-encoded audio data
   - Transcribes audio to text
   - Analyzes transcript for threats
   - Returns combined result

#### AI Analysis Functions

- `analyzeImageWithClaude()`: Vision API integration
- `analyzeTextWithClaude()`: Text analysis API integration
- `transcribeAudio()`: Speech-to-text integration

#### Database Schema Updates

Enhanced `ModerationReport` model to include:
- New context types: `video_frame`, `audio_transcription`
- AI confidence scores
- Detection source tracking
- Auto-report flags

## Configuration

### Frontend Configuration

Edit `frontend/src/lib/videoAudioScanner.js`:

```javascript
const CONFIG = {
  // Video scanning
  VIDEO_FRAME_INTERVAL: 15000,      // ms between frame captures
  VIDEO_FRAME_QUALITY: 0.7,         // JPEG quality (0-1)
  VIDEO_MAX_DIMENSION: 800,         // Max resolution for analysis
  
  // Audio scanning
  AUDIO_CHUNK_DURATION: 10000,      // ms of audio per analysis
  AUDIO_SAMPLE_RATE: 16000,         // Hz for speech recognition
  
  // Detection thresholds
  MIN_CONFIDENCE: 0.6,              // Minimum AI confidence
  AUTO_REPORT_THRESHOLD: 0.85,      // Auto-report threshold
};
```

### Backend Configuration

#### Environment Variables

Add to `backend/.env`:

```env
# AI Content Scanning Configuration

# Claude API (for AI analysis)
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# OpenAI Whisper (for audio transcription)
OPENAI_API_KEY=your_openai_api_key_here

# Alternative: AssemblyAI for transcription
ASSEMBLYAI_API_KEY=your_assemblyai_key_here

# Google Cloud Vision (alternative for image analysis)
GOOGLE_CLOUD_VISION_KEY=your_google_vision_key_here
```

#### API Integration Setup

**Option 1: Claude API (Anthropic)**

Install the SDK:
```bash
cd backend
npm install @anthropic-ai/sdk
```

Update `moderationController.js`:
```javascript
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

async function callClaudeVisionAPI(systemPrompt, base64Image) {
  const response = await anthropic.messages.create({
    model: 'claude-3-opus-20240229',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: 'image/jpeg',
            data: base64Image,
          },
        },
        {
          type: 'text',
          text: systemPrompt,
        },
      ],
    }],
  });
  
  return JSON.parse(response.content[0].text);
}
```

**Option 2: OpenAI Whisper (for audio transcription)**

Install the SDK:
```bash
cd backend
npm install openai
```

Update `moderationController.js`:
```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function transcribeAudio(base64Audio, sampleRate) {
  // Decode base64 to buffer
  const audioBuffer = Buffer.from(base64Audio, 'base64');
  
  // Create a temporary file or use a stream
  const transcription = await openai.audio.transcriptions.create({
    file: audioBuffer,
    model: 'whisper-1',
    language: 'en',
  });
  
  return transcription.text;
}
```

## Usage

### In Video Calls

The scanning is **automatically activated** when users join a video call session. No manual intervention required.

**User Experience:**
1. User joins session
2. Scanner badge appears (green shield icon)
3. Scanning runs silently in background
4. If violation detected:
   - User sees alert notification
   - Message is blocked (for chat)
   - Violation is logged
   - Critical violations auto-reported

**Clicking the scanner badge** reveals detailed stats:
- Active scan status (video/audio)
- Violation count
- Uptime
- Last scan times

### Admin Monitoring

Administrators can access the monitoring dashboard:

1. Navigate to Admin Dashboard
2. Click "AI Content Safety" in sidebar
3. View real-time scanning activity
4. Filter by type: all, video, audio, chat
5. Review violations and take action

**Dashboard Features:**
- Total violations count
- Video vs audio violations breakdown
- Recent violations feed with details
- Auto-refresh every 30 seconds
- Filter and search capabilities

## Security & Privacy

### Data Handling

- **Video frames**: Analyzed in real-time, not stored permanently
- **Audio transcriptions**: Temporarily buffered, discarded after analysis
- **Violation reports**: Stored with truncated content previews (max 500 chars)
- **False positives**: Can be marked and auto-deleted after 30 days

### User Privacy

- Scanning is **transparent**: Users see active scanning badge
- Only threat-relevant content is flagged
- Normal coding discussions are safe
- Legitimate security research is allowed

### Compliance

The system is designed to comply with:
- **COPPA**: Child safety violations are auto-reported
- **GDPR**: Data minimization and user consent
- **Platform Safety Laws**: Proactive threat detection

## Threat Categories

### Visual Threats (Video)
- Nudity
- Sexual content
- Violence
- Weapons
- Drugs
- Hate symbols
- Terrorist symbols
- Self-harm
- Child exploitation

### Audio Threats
- Terrorism planning
- Violence planning
- Hate speech
- Sexual harassment
- Drug trafficking
- Weapons discussion
- Human trafficking
- Illegal activity planning

### Severity Levels

1. **SAFE**: No violations detected
2. **WARN**: Borderline content, needs review
3. **BLOCKED**: Clear violation, content blocked
4. **CRITICAL**: Severe threat, auto-reported to authorities

## Performance Considerations

### Resource Usage

- **CPU**: Minimal impact, periodic scanning only
- **Memory**: ~50MB per active session
- **Network**: 
  - Video: ~100KB per scan (15s interval)
  - Audio: ~50KB per chunk (10s interval)
- **Total bandwidth**: ~15KB/s per session

### Optimization Tips

1. **Adjust scan intervals** for lower-priority sessions
2. **Reduce frame quality** if bandwidth limited
3. **Disable audio scanning** for text-only sessions
4. **Use edge caching** for repeated pattern detection

## Testing

### Manual Testing

1. **Test video scanning**:
   - Join a session
   - Verify scanner badge appears
   - Check stats panel shows video scanning active

2. **Test violation detection**:
   - Send a message with flagged keywords
   - Verify message is blocked
   - Check admin dashboard shows violation

3. **Test admin dashboard**:
   - Login as admin
   - Navigate to AI Content Safety
   - Verify real-time updates work

### Automated Testing

Run backend tests:
```bash
cd backend
npm test -- --grep "moderation"
```

Run frontend tests:
```bash
cd frontend
npm test -- AIScannerBadge
```

## Troubleshooting

### Scanner Not Starting

**Issue**: Scanner badge not appearing

**Solutions**:
1. Check browser permissions for camera/microphone
2. Verify session is in JOINED state
3. Check console for errors
4. Ensure video elements are loaded

### High False Positive Rate

**Issue**: Too many false violations

**Solutions**:
1. Increase `MIN_CONFIDENCE` threshold
2. Review and update detection patterns
3. Train AI model with your dataset
4. Add whitelist patterns for legitimate terms

### API Rate Limits

**Issue**: AI analysis failing due to rate limits

**Solutions**:
1. Implement request queuing
2. Add caching for repeated content
3. Use multiple API keys with rotation
4. Increase scan intervals

### Audio Transcription Errors

**Issue**: Audio not being transcribed

**Solutions**:
1. Check microphone permissions
2. Verify audio stream is active
3. Test with different sample rates
4. Check API credentials

## Future Enhancements

### Planned Features

- [ ] **Screen sharing analysis**: Detect inappropriate content in shared screens
- [ ] **Behavioral analysis**: Track patterns over time
- [ ] **Multi-language support**: Transcription and analysis in multiple languages
- [ ] **Custom training**: Organization-specific threat models
- [ ] **Webhook integrations**: Real-time alerts to external systems
- [ ] **Machine learning improvements**: Reduce false positives over time

### Advanced Configuration

Coming soon:
- Per-organization thresholds
- Custom threat categories
- Scheduled scanning (specific times only)
- Compliance reporting exports

## Support

For issues or questions:

1. Check the troubleshooting section above
2. Review console logs for errors
3. Contact your system administrator
4. File a GitHub issue with details

## License

This feature is part of the codesuu platform and follows the same license terms.
