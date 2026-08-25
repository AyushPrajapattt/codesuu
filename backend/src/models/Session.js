import mongoose from "mongoose";
import crypto from "crypto";

const waitingRoomEntrySchema = new mongoose.Schema({
  userId:    { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  clerkId:   { type: String },
  name:      { type: String },
  image:     { type: String },
  joinedAt:  { type: Date, default: Date.now },
  status:    { type: String, enum: ["waiting", "admitted", "denied"], default: "waiting" },
}, { _id: false });

const sessionSchema = new mongoose.Schema({
  problem:    { type: String, required: true },
  difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "easy" },
  language:   { type: String, default: "javascript" },
  host:       { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

  participants: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    default: [],
  },

  maxParticipants: { type: Number, default: 10, min: 2, max: 100 },
  status:          { type: String, enum: ["active", "completed"], default: "active" },
  callId:          { type: String, default: "" },

  // ── Security features ───────────────────────────────────────────────────
  // Meeting password (hashed)
  passwordHash:    { type: String, default: null },
  passwordEnabled: { type: Boolean, default: false },

  // Waiting room
  waitingRoomEnabled: { type: Boolean, default: false },
  waitingRoom:        { type: [waitingRoomEntrySchema], default: [] },

  // Friendly meeting ID (e.g. "ABC-123-XYZ")
  meetingCode: {
    type: String,
    default: () => {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const seg = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
      return `${seg(3)}-${seg(3)}-${seg(3)}`;
    },
    unique: true,
    sparse: true,
  },

  // E2E encryption: session-level public key hint for clients
  e2eEnabled:     { type: Boolean, default: false },
  encryptionSalt: { type: String, default: () => crypto.randomBytes(16).toString("hex") },

  // Geo restriction
  geoRestriction: {
    enabled:          { type: Boolean, default: false },
    allowedCountries: { type: [String], default: [] }, // ISO 3166-1 alpha-2
  },

  hostControls: {
    lockEditor:        { type: Boolean, default: false },
    participantCanRun: { type: Boolean, default: true },
    shareOutput:       { type: Boolean, default: true },
    lockLanguage:      { type: Boolean, default: false },
  },

  // Host settings
  sessionType: { type: String, enum: ["meeting", "playground"], default: "meeting" },
  description: { type: String, default: "", maxLength: 300 },
  tags:        { type: [String], default: [] },
}, { timestamps: true });

sessionSchema.index({ status: 1, createdAt: -1 });

const Session = mongoose.model("Session", sessionSchema);
export default Session;
