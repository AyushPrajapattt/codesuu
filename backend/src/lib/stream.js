import { StreamChat }   from "stream-chat";
import { StreamClient } from "@stream-io/node-sdk";
import { ENV }          from "./env.js";

const apiKey    = ENV.STREAM_API_KEY    || "";
const apiSecret = ENV.STREAM_API_SECRET || "";

const streamConfigured = Boolean(apiKey && apiSecret);

if (!streamConfigured) {
  console.warn(
    "⚠️  STREAM_API_KEY or STREAM_API_SECRET not set — " +
    "video calls and chat will be unavailable until these are configured."
  );
}

// Lazily-created clients so a missing key doesn't crash the module on import
let _chatClient   = null;
let _streamClient = null;

export function getChatClient() {
  if (!streamConfigured) throw new Error("Stream is not configured (missing API key/secret).");
  if (!_chatClient) _chatClient = StreamChat.getInstance(apiKey, apiSecret);
  return _chatClient;
}

export function getStreamClient() {
  if (!streamConfigured) throw new Error("Stream is not configured (missing API key/secret).");
  if (!_streamClient) _streamClient = new StreamClient(apiKey, apiSecret);
  return _streamClient;
}

// Back-compat named exports used in other files
export const chatClient   = new Proxy({}, {
  get(_, prop) { return getChatClient()[prop]; },
});
export const streamClient = new Proxy({}, {
  get(_, prop) { return getStreamClient()[prop]; },
});

export const upsertStreamUser = async (userData) => {
  try {
    if (!streamConfigured) { console.warn("Stream not configured, skipping upsertStreamUser"); return; }
    await getChatClient().upsertUser(userData);
  } catch (error) {
    console.error("Error upserting Stream user:", error.message);
  }
};

export const deleteStreamUser = async (userId) => {
  try {
    if (!streamConfigured) { console.warn("Stream not configured, skipping deleteStreamUser"); return; }
    await getChatClient().deleteUser(userId);
  } catch (error) {
    console.error("Error deleting Stream user:", error.message);
  }
};
