import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema({
  // Who
  userId:   { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  clerkId:  { type: String, index: true },
  userName: { type: String },

  // What
  action: {
    type: String,
    required: true,
    enum: [
      "login", "logout", "signup",
      "session_create", "session_join", "session_leave", "session_end",
      "code_execute", "file_upload", "message_send",
      "participant_remove", "participant_mute",
      "waiting_room_admit", "waiting_room_deny",
      "password_fail", "captcha_fail", "captcha_pass",
      "geo_blocked", "rate_limited",
      "content_violation", "session_report", "session_terminate",
      "video_frame_scan", "audio_scan", "ban_request",
      "admin_action", "suspicious_activity",
      "admin_role_change", "admin_user_ban", "admin_user_unban", "admin_user_delete",
      "otp_send", "otp_verify", "otp_fail",
      "auth_activity",
    ],
  },

  // Severity
  severity: {
    type: String,
    enum: ["info", "warn", "critical"],
    default: "info",
  },

  // Where
  ip:         { type: String },
  userAgent:  { type: String },
  country:    { type: String },
  city:       { type: String },

  // Context
  sessionId:  { type: mongoose.Schema.Types.ObjectId, ref: "Session" },
  metadata:   { type: mongoose.Schema.Types.Mixed, default: {} },

  // Suspicious score (0-100)
  riskScore:  { type: Number, default: 0 },

  // For session reports: admin can mark as resolved
  resolved:       { type: Boolean, default: false },
  resolvedBy:     { type: String },  // clerkId of admin who resolved it
  resolvedAt:     { type: Date },
  resolvedNote:   { type: String },
}, {
  timestamps: true,
});

// Indexes for fast admin queries
activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });
activityLogSchema.index({ severity: 1, createdAt: -1 });
activityLogSchema.index({ clerkId: 1, createdAt: -1 });
activityLogSchema.index({ ip: 1, createdAt: -1 });

// Auto-delete logs older than 90 days
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);
export default ActivityLog;
