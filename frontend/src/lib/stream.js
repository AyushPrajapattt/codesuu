import { StreamVideoClient } from "@stream-io/video-react-sdk";

const apiKey = import.meta.env.VITE_STREAM_API_KEY;

let client    = null;
let clientUID = null; // track which userId the client was created for

function isRealKey(key) {
  if (!key) return false;
  const fakes = ["your_stream_api_key_here", "your_stream_key", "placeholder", "YOUR_KEY"];
  return !fakes.some((f) => key.toLowerCase().includes(f.toLowerCase()));
}

export const initializeStreamClient = async (user, token) => {
  if (!isRealKey(apiKey)) {
    throw new Error(
      "Stream API key is missing or is a placeholder. " +
      "Get your key at https://getstream.io → Dashboard → App → API Keys " +
      "and set VITE_STREAM_API_KEY in frontend/.env"
    );
  }

  // Reuse existing client if it was created for the same user
  if (client && clientUID === user.id) return client;

  // Different user or first time — disconnect previous client if any
  if (client) {
    await disconnectStreamClient();
  }

  client    = new StreamVideoClient({ apiKey, user, token });
  clientUID = user.id;
  return client;
};

export const disconnectStreamClient = async () => {
  if (client) {
    try {
      await client.disconnectUser();
    } catch (error) {
      console.warn("Stream disconnect warning:", error.message);
    } finally {
      client    = null;
      clientUID = null;
    }
  }
};
