"use client";
import React, { useEffect, useState, useRef } from "react";
import {
  Panel,
  PanelGroup,
  PanelResizeHandle,
  ImperativePanelHandle,
} from "react-resizable-panels";
import { X, Paperclip, Send, MessageCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TbLayoutSidebarLeftCollapseFilled,
  TbLayoutSidebarLeftCollapse,
} from "react-icons/tb";
import { LuSparkles } from "react-icons/lu";

function Orb() {
  return (
    <div className="relative w-28 h-28 mx-auto mb-6 select-none">
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: "radial-gradient(circle at 38% 35%, #c084fc 0%, #7c3aed 38%, #4c1d95 68%, #1e0a3c 100%)",
          boxShadow: "0 0 60px rgba(139,92,246,0.45), 0 0 120px rgba(109,40,217,0.2), inset 0 1px 1px rgba(255,255,255,0.25)",
          animation: "orbFloat 4s ease-in-out infinite",
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          top: "14%", left: "22%", width: "30%", height: "18%",
          background: "radial-gradient(ellipse, rgba(255,255,255,0.55) 0%, transparent 80%)",
          transform: "rotate(-20deg)",
        }}
      />
    </div>
  );
}

function Background() {
  return (
    <div
      className="absolute inset-0 z-0"
      style={{
        background: `
          radial-gradient(ellipse 80% 55% at 50% 0%, rgba(109,40,217,0.2) 0%, transparent 65%),
          radial-gradient(ellipse 45% 35% at 85% 85%, rgba(76,29,149,0.12) 0%, transparent 55%),
          linear-gradient(180deg, #0e0818 0%, #0b0b16 45%, #080810 100%)
        `,
      }}
    />
  );
}

function Pill({ label }: { label: string }) {
  return (
    <button
      className="px-4 py-2 rounded-full text-sm transition-all cursor-pointer"
      style={{
        background: "rgba(255,255,255,0.05)",
        border: "1px solid rgba(255,255,255,0.09)",
        color: "rgba(210,195,235,0.75)",
      }}
    >
      {label}
    </button>
  );
}

export default function Vault() {
  const [messages, setMessages] = useState<
    { id: string; role: "user" | "assistant"; text: string; fileName?: string }[]
  >([]);
  const [inputValue, setInputValue] = useState("");
  const historyPanelRef = useRef<ImperativePanelHandle>(null);
  const [showPopup, setShowPopup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [currentSession, setCurrentSession] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  type Session = { id: string; title: string; createdAt?: string; updatedAt?: string };
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const createNewSession = () => {
    setCurrentSession(null);
    setMessages([]);
  };

  const loadSession = async (sessionId: string) => {
    setCurrentSession(sessionId);
    const res = await fetch(`http://127.0.0.1:8000/sessions/${sessionId}/messages`);
    const data = await res.json();
    console.log("messages from backend:", data);
    setMessages(
      data.map((m: { role: "user" | "assistant"; text: string }) => ({
        id: crypto.randomUUID(),
        role: m.role,
        text: m.text,
      }))
    );
  };

  useEffect(() => {
    const fetchSessions = async () => {
      const res = await fetch("http://127.0.0.1:8000/sessions");
      const data = await res.json();
      setSessions(data);
    };
    fetchSessions();
  }, []);

  const triggerFileInput = () => fileInputRef.current?.click();

  const uploadFileToBackend = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("http://localhost:8000/upload", { method: "POST", body: formData });
    const data = await res.json();
    console.log(data);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setUploadedFiles((prev) => [...prev, file]);
      await uploadFileToBackend(file);
    }
  };

  const handleSend = async () => {
    if (!inputValue.trim()) return;
    const userMessage = { id: crypto.randomUUID(), role: "user" as const, text: inputValue };
    let sessionId = currentSession;

    if (!sessionId) {
      const res = await fetch("http://127.0.0.1:8000/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: userMessage.text }),
      });
      const data = await res.json();
      sessionId = data.sessionId;
      setCurrentSession(sessionId);
    }

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      await fetch("http://127.0.0.1:8000/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, role: "user", text: userMessage.text }),
      });

      const res = await fetch("http://127.0.0.1:8000/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: userMessage.text }),
      });

      if (!res.ok) throw new Error("API request failed");
      const data = await res.json();

      const assistantMessage = {
        id: crypto.randomUUID(),
        role: "assistant" as const,
        text: data.answer,
      };

      await fetch("http://127.0.0.1:8000/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, role: "assistant", text: data.answer }),
      });

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      console.error("Fetch error:", err);
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "assistant" as const, text: "Server error. Check backend." },
      ]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <>
      <style>{`
        @keyframes orbFloat {
          0%, 100% { transform: translateY(0px); }
          50%       { transform: translateY(-9px); }
        }
        .hide-scroll::-webkit-scrollbar { display: none; }
        .hide-scroll { scrollbar-width: none; }
      `}</style>

      <PanelGroup autoSaveId="vault" direction="horizontal">

        {/* SIDEBAR */}
        <Panel
          ref={historyPanelRef}
          defaultSize={20}
          minSize={20}
          collapsible
          onCollapse={() => setIsHistoryOpen(false)}
          onExpand={() => setIsHistoryOpen(true)}
          className="relative h-screen"
        >
          <AnimatePresence initial={false}>
            {isHistoryOpen && (
              <motion.div
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: "100%", opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="h-full overflow-hidden"
                style={{
                  background: "rgba(10, 6, 20, 0.97)",
                  borderRight: "1px solid rgba(139,92,246,0.1)",
                }}
              >
                <div className="flex flex-col h-full min-w-[240px]">

                  {/* Logo */}
                  <div
                    className="flex items-center justify-between px-5 pt-5 pb-4"
                    style={{ borderBottom: "1px solid rgba(139,92,246,0.08)" }}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ background: "linear-gradient(135deg,#7c3aed,#4c1d95)" }}
                      >
                        <LuSparkles size={13} color="white" />
                      </div>
                      <span className="font-semibold text-base tracking-wide" style={{ color: "#e2d9f3" }}>
                        GRuX
                      </span>
                    </div>
                    <button
                      onClick={() => historyPanelRef.current?.collapse()}
                      className="transition-colors cursor-pointer"
                      style={{ color: "rgba(180,160,220,0.38)" }}
                    >
                      <TbLayoutSidebarLeftCollapse size={19} />
                    </button>
                  </div>

                  {/* New Chat */}
                  <div className="px-3 pt-4 pb-2">
                    <button
                      onClick={createNewSession}
                      className="flex items-center gap-2.5 w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer"
                      style={{
                        background: "rgba(139,92,246,0.15)",
                        border: "1px solid rgba(139,92,246,0.25)",
                        color: "#c4b5fd",
                      }}
                    >
                      <MessageCircle size={14} />
                      New Chat
                    </button>
                  </div>

                  {/* Session history */}
                  <div className="flex-1 overflow-y-auto px-3 pt-3 flex flex-col gap-1.5 hide-scroll">
                    <p
                      className="text-[10px] px-1 pb-2 uppercase tracking-widest font-medium"
                      style={{ color: "rgba(180,160,220,0.38)" }}
                    >
                      Recent Chats
                    </p>
                    {sessions.length === 0 && (
                      <p className="text-xs px-2 py-1" style={{ color: "rgba(180,160,220,0.3)" }}>
                        No chats yet
                      </p>
                    )}
                    {sessions.map((session) => {
                      const isActive = currentSession === session.id;
                      return (
                        <div
                          key={session.id}
                          onClick={() => loadSession(session.id)}
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl cursor-pointer transition-all"
                          style={{
                            background: isActive
                              ? "rgba(139,92,246,0.2)"
                              : "rgba(255,255,255,0.04)",
                            border: isActive
                              ? "1px solid rgba(139,92,246,0.32)"
                              : "1px solid rgba(255,255,255,0.06)",
                          }}
                          onMouseEnter={(e) => {
                            if (!isActive)
                              e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                          }}
                          onMouseLeave={(e) => {
                            if (!isActive)
                              e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                          }}
                        >
                          <MessageCircle
                            size={13}
                            style={{
                              flexShrink: 0,
                              color: isActive ? "#c4b5fd" : "rgba(180,160,220,0.5)",
                            }}
                          />
                          <span
                            className="text-[13px] truncate leading-snug"
                            style={{
                              color: isActive ? "#ddd6fe" : "#c4b8df",
                              fontWeight: isActive ? 500 : 400,
                            }}
                          >
                            {session.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* User profile */}
                  <div
                    className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all"
                    style={{
                      borderTop: "1px solid rgba(139,92,246,0.08)",
                      background: "rgba(255,255,255,0.01)",
                    }}
                    id="user"
                  >
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white flex-shrink-0 relative"
                      style={{ background: "linear-gradient(135deg,#7c3aed,#9d4edd)" }}
                    >
                      VG
                      <div
                        className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
                        style={{ background: "#22c55e", borderColor: "rgba(10,6,20,0.97)" }}
                      />
                    </div>
                    <span className="text-sm" style={{ color: "rgba(210,195,235,0.6)" }}>
                      Vineet Gupta
                    </span>
                  </div>

                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Panel>

        {/* Resize handle */}
        <PanelResizeHandle
          onDragging={setIsDragging}
          className={!isHistoryOpen ? "opacity-0 w-0 pointer-events-none" : ""}
        >
          <div className="h-full w-px" style={{ background: "rgba(139,92,246,0.1)" }} />
        </PanelResizeHandle>

        {/* MAIN AREA */}
        <Panel defaultSize={80} minSize={60}>
          <div className="h-full w-full relative flex flex-col overflow-hidden">
            <Background />

            <div className="relative z-10 flex flex-col h-full w-full">

              {!isHistoryOpen && (
                <button
                  onClick={() => historyPanelRef.current?.expand()}
                  className="absolute top-4 left-4 transition-colors cursor-pointer"
                  style={{ color: "rgba(180,160,220,0.45)" }}
                >
                  <TbLayoutSidebarLeftCollapseFilled size={22} />
                </button>
              )}

              <div className="flex flex-col h-screen w-full max-w-3xl mx-auto">

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-5 flex flex-col hide-scroll">
                  {isEmpty ? (
                    <div className="flex flex-col items-center justify-center h-full pb-10">
                      <Orb />
                      <h2 className="text-2xl font-semibold mb-2 text-center" style={{ color: "#e2d9f3" }}>
                        Ready to Fetch Something New?
                      </h2>
                      <p className="text-sm mb-8 text-center" style={{ color: "rgba(180,160,220,0.4)" }}>
                        Ask anything.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-5 pt-6 pb-2">
                      {messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex flex-col max-w-[80%] ${
                            msg.role === "user" ? "self-end items-end" : "self-start"
                          }`}
                        >
                          <div
                            className="px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words"
                            style={
                              msg.role === "user"
                                ? {
                                    background: "rgba(109,40,217,0.22)",
                                    border: "1px solid rgba(139,92,246,0.28)",
                                    color: "#e2d9f3",
                                  }
                                : {
                                    background: "rgba(255,255,255,0.04)",
                                    border: "1px solid rgba(255,255,255,0.07)",
                                    color: "rgba(210,195,235,0.85)",
                                  }
                            }
                          >
                            {msg.text}
                          </div>
                        </div>
                      ))}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                {/* Input bar */}
                <div
                  className={`w-full px-2 transition-all duration-500 ${
                    isEmpty ? "mb-[42vh]" : "mb-6"
                  }`}
                >
                  <div
                    className="flex items-end gap-3 px-5 py-4 rounded-2xl"
                    style={{
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(139,92,246,0.18)",
                      backdropFilter: "blur(24px)",
                    }}
                  >
                    <LuSparkles
                      size={15}
                      style={{ color: "#7c3aed", flexShrink: 0, marginBottom: "3px" }}
                    />

                    <textarea
                      ref={textareaRef}
                      rows={1}
                      value={inputValue}
                      placeholder="Ask Anything..."
                      onChange={(e) => {
                        setInputValue(e.target.value);
                        e.currentTarget.style.height = "auto";
                        e.currentTarget.style.height = e.currentTarget.scrollHeight + "px";
                      }}
                      onKeyDown={handleKeyDown}
                      className="flex-1 bg-transparent border-none outline-none resize-none text-sm max-h-48 hide-scroll"
                      style={{ color: "#e2d9f3", lineHeight: "1.65", paddingTop: "1px" }}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPopup(true)}
                      className="flex-shrink-0 transition-colors cursor-pointer"
                      style={{ color: "rgba(180,160,220,0.45)", marginBottom: "2px" }}
                    >
                      <Paperclip size={15} />
                    </button>

                    <button
                      onClick={handleSend}
                      className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                      style={{
                        background: inputValue.trim()
                          ? "linear-gradient(135deg,#7c3aed,#5b21b6)"
                          : "rgba(255,255,255,0.06)",
                        border: "1px solid rgba(139,92,246,0.28)",
                        boxShadow: inputValue.trim() ? "0 0 18px rgba(124,58,237,0.45)" : "none",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <Send
                        size={13}
                        style={{ color: inputValue.trim() ? "white" : "rgba(180,160,220,0.35)" }}
                      />
                    </button>
                  </div>
                </div>

              </div>
            </div>

            {/* FILE UPLOAD POPUP */}
            <AnimatePresence>
              {showPopup && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 flex items-center justify-center"
                  style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(14px)" }}
                >
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 8 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 8 }}
                    transition={{ duration: 0.2 }}
                    className="w-full max-w-md mx-4 rounded-2xl p-6"
                    style={{
                      background: "rgba(12, 7, 22, 0.98)",
                      border: "1px solid rgba(139,92,246,0.18)",
                    }}
                  >
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="text-sm font-medium" style={{ color: "#e2d9f3" }}>
                        Uploaded Files
                      </h2>
                      <button
                        onClick={() => setShowPopup(false)}
                        className="transition-colors cursor-pointer"
                        style={{ color: "rgba(180,160,220,0.45)" }}
                      >
                        <X size={17} />
                      </button>
                    </div>

                    <div className="flex flex-col gap-2 mb-5 max-h-60 overflow-y-auto hide-scroll">
                      {uploadedFiles.length === 0 ? (
                        <p className="text-sm text-center py-10" style={{ color: "rgba(180,160,220,0.28)" }}>
                          No files uploaded yet
                        </p>
                      ) : (
                        uploadedFiles.map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl"
                            style={{
                              background: "rgba(255,255,255,0.03)",
                              border: "1px solid rgba(139,92,246,0.12)",
                            }}
                          >
                            <Paperclip size={13} style={{ color: "#7c3aed", flexShrink: 0 }} />
                            <div className="min-w-0">
                              <div className="text-sm truncate" style={{ color: "#c4b5fd" }}>
                                {file.name}
                              </div>
                              <div className="text-xs" style={{ color: "rgba(180,160,220,0.38)" }}>
                                {(file.size / 1024).toFixed(2)} KB
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <button
                      onClick={triggerFileInput}
                      className="w-full py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer"
                      style={{
                        background: "rgba(124,58,237,0.18)",
                        border: "1px solid rgba(139,92,246,0.28)",
                        color: "#c4b5fd",
                      }}
                    >
                      Upload File
                    </button>

                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                      hidden
                    />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        </Panel>
      </PanelGroup>
    </>
  );
}