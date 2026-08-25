import { useState, useEffect, useRef } from "react";
import { StreamChat } from "stream-chat";
import toast from "react-hot-toast";
import { initializeStreamClient, disconnectStreamClient } from "../lib/stream";
import { sessionApi } from "../api/sessions";

function useStreamClient(session, loadingSession, isHost, isParticipant) {
  const [streamClient,       setStreamClient]       = useState(null);
  const [call,               setCall]               = useState(null);
  const [chatClient,         setChatClient]         = useState(null);
  const [channel,            setChannel]            = useState(null);
  const [isInitializingCall, setIsInitializingCall] = useState(true);
  const [streamError,        setStreamError]        = useState(null);

  const cancelledRef = useRef(false);
  const videoCallRef = useRef(null);
  const chatClientRef = useRef(null);

  useEffect(() => {
    cancelledRef.current = false;

    const initCall = async () => {
      if (!session?.callId) {
        setIsInitializingCall(false);
        return;
      }
      if (!isHost && !isParticipant) {
        setIsInitializingCall(false);
        return;
      }
      if (session.status === "completed") {
        setIsInitializingCall(false);
        return;
      }

      try {
        // Fetch token from backend
        const { token, userId, userName, userImage } = await sessionApi.getStreamToken();
        if (cancelledRef.current) return;

        // ── Stream Video ──────────────────────────────────────────────────────
        const videoClient = await initializeStreamClient(
          { id: userId, name: userName, image: userImage },
          token
        );
        if (cancelledRef.current) return;
        setStreamClient(videoClient);

        const videoCall = videoClient.call("default", session.callId);
        videoCallRef.current = videoCall;
        await videoCall.join({ create: true });
        if (cancelledRef.current) return;
        setCall(videoCall);

        // ── Stream Chat ───────────────────────────────────────────────────────
        const streamApiKey = import.meta.env.VITE_STREAM_API_KEY;
        if (streamApiKey && !streamApiKey.includes("your_stream") && !streamApiKey.includes("placeholder")) {
          let chatClientInstance = StreamChat.getInstance(streamApiKey);

          // Only reconnect if not already connected as the correct user
          if (chatClientInstance.userID && chatClientInstance.userID !== userId) {
            // Connected as wrong user — disconnect first
            try {
              await chatClientInstance.disconnectUser();
            } catch (disconnectError) {
              console.debug("[useStreamClient] Chat disconnect retry:", disconnectError?.message || disconnectError);
            }
          }

          if (!chatClientInstance.userID) {
            // Not yet connected — connect now
            await chatClientInstance.connectUser(
              { id: userId, name: userName, image: userImage || "" },
              token
            );
          }

          chatClientRef.current = chatClientInstance;
          if (cancelledRef.current) return;
          setChatClient(chatClientInstance);

          const chatChannel = chatClientInstance.channel("messaging", session.callId);
          await chatChannel.watch();
          if (cancelledRef.current) return;
          setChannel(chatChannel);
        }

        if (!cancelledRef.current) setStreamError(null);
      } catch (error) {
        if (cancelledRef.current) return;
        console.error("Stream init error:", error);
        setStreamError(error.message);

        if (error.message?.includes("placeholder") || error.message?.includes("missing") || error.message?.includes("API key")) {
          toast.error("⚠️ Stream API key not configured — video disabled", { duration: 6000, id: "stream-key-error" });
        } else if (error.message?.includes("Invalid token") || error.message?.includes("unauthorized")) {
          toast.error("Stream auth failed — check STREAM_API_KEY and STREAM_API_SECRET in backend/.env", { duration: 6000, id: "stream-auth-error" });
        } else {
          toast.error("Video call setup failed: " + (error.message || "unknown error"), { id: "stream-error" });
        }
      } finally {
        if (!cancelledRef.current) setIsInitializingCall(false);
      }
    };

    if (session && !loadingSession) initCall();

    return () => {
      cancelledRef.current = true;
      (async () => {
        try {
          if (videoCallRef.current) {
            await videoCallRef.current.leave();
            videoCallRef.current = null;
          }
          if (chatClientRef.current) {
            await chatClientRef.current.disconnectUser();
            chatClientRef.current = null;
          }
          await disconnectStreamClient();
        } catch (e) {
          console.warn("Stream cleanup:", e.message);
        }
      })();
    };
  }, [session?.callId, session?.status, loadingSession, isHost, isParticipant]);

  return { streamClient, call, chatClient, channel, isInitializingCall, streamError };
}

export default useStreamClient;
