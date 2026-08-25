import mongoose from "mongoose";

const moderationReportSchema = new mongoose.Schema({
  userId:       { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  clerkId:      { type: String, index: true },
  userName:     { type: String },
  ip:           { type: String },
  sessionId:    { type: mongoose.Schema.Types.ObjectId, ref: "Session" },
  context: {
    type: String,
    enum: ["chat_message","session_name","description","code","general","video_frame","audio_transcription","user_kicked","ban_request","audio_transcript"],
    default: "chat_message",
  },
  threatLevel:    { type: String, enum: ["warn","blocked","critical"], required: true },
  category:       { type: String, required: true },
  reason:         { type: String },
  contentPreview: { type: String, maxlength: 500 },
  detectedBy:     { type: String, enum: ["prefilter","dictionary","ai","fallback","manual"], default: "prefilter" },
  aiConfidence:   { type: Number, min: 0, max: 1 },
  actionTaken: {
    type: String,
    enum: ["blocked","warned","reported","auto_reported","user_kicked","ban_requested"],
    default: "blocked",
  },
  autoReported:   { type: Boolean, default: false },
  // Kick/ban fields
  kickedUserId:   { type: String },
  kickedClerkId:  { type: String, index: true },
  kickedUserName: { type: String },
  violationCount: { type: Number },
  banRequested:   { type: Boolean, default: false },
  banExecuted:    { type: Boolean, default: false },
  banExecutedAt:  { type: Date },
  banExecutedBy:  { type: String },
  // Admin resolution
  resolved:      { type: Boolean, default: false, index: true },
  resolvedBy:    { type: String },
  resolvedAt:    { type: Date },
  resolvedNote:  { type: String },
  falsePositive: { type: Boolean, default: false },
}, { timestamps: true });

moderationReportSchema.index({ createdAt: -1 });
moderationReportSchema.index({ threatLevel: 1, createdAt: -1 });
moderationReportSchema.index({ category: 1, createdAt: -1 });
moderationReportSchema.index({ clerkId: 1, createdAt: -1 });
moderationReportSchema.index({ resolved: 1, createdAt: -1 });
moderationReportSchema.index({ banRequested: 1, banExecuted: 1 });

const ModerationReport = mongoose.model("ModerationReport", moderationReportSchema);
export default ModerationReport;
