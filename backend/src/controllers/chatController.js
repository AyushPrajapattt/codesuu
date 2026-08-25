import { getChatClient } from "../lib/stream.js";

// Generates a Stream token usable for both video (Stream Video) and chat (Stream Chat).
// Both SDKs share the same API key. Token expires in 1 hour.
export async function getStreamToken(req, res) {
  try {
    const chatClient = getChatClient();
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + 60 * 60; // 1 hour
    const token = chatClient.createToken(req.user.clerkId, exp, iat);
    res.status(200).json({
      token,
      userId:    req.user.clerkId,
      userName:  req.user.name,
      userImage: req.user.profileImage || "",
    });
  } catch (error) {
    console.error("Error in getStreamToken controller:", error.message);
    if (error.message?.includes("not configured")) {
      return res.status(503).json({ message: "Stream is not configured. Set STREAM_API_KEY and STREAM_API_SECRET." });
    }
    res.status(500).json({ message: "Internal Server Error" });
  }
}
