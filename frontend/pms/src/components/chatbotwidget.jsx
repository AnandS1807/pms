// src/components/ChatbotWidget.jsx
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useWorkspace } from "../contexts/WorkspaceContexts";

const getViewport = () => {
  if (typeof window === "undefined") return { width: 1024, height: 768 };
  return { width: window.innerWidth, height: window.innerHeight };
};

/* ── Structured message renderer ── */
const MessageBubble = ({ msg }) => {
  const isUser = msg.sender === "user";

  // Parse numbered-list task previews into cards
  const renderBotContent = (text) => {
    const taskListRegex = /^I generated (\d+) tasks\. Review them and confirm:/i;
    if (taskListRegex.test(text)) {
      const [header, ...rest] = text.split("\n");
      const taskLines = rest.filter((l) => /^\d+\./.test(l.trim()));
      const tasks = taskLines.map((line) => {
        const pairs = {};
        line.replace(/^\d+\.\s*/, "").split("|").forEach((part) => {
          const [k, ...v] = part.split(":");
          if (k && v.length) pairs[k.trim().toLowerCase()] = v.join(":").trim();
        });
        return pairs;
      });

      const priorityColor = (p) => {
        const k = (p || "").toLowerCase();
        if (k === "high") return "#ef4444";
        if (k === "medium") return "#f59e0b";
        if (k === "low") return "#22c55e";
        return "#6b7280";
      };

      const statusBg = (s) => {
        const k = (s || "").toLowerCase().replace(/\s/g, "_");
        if (k === "done") return { bg: "#dcfce7", color: "#166534" };
        if (k === "in_progress") return { bg: "#dbeafe", color: "#1e40af" };
        if (k === "review") return { bg: "#fef9c3", color: "#854d0e" };
        if (k === "stuck") return { bg: "#fee2e2", color: "#991b1b" };
        return { bg: "#f1f5f9", color: "#475569" };
      };

      return (
        <div>
          <p style={{ fontSize: 13, color: "#1e3a5f", fontWeight: 600, marginBottom: 10 }}>
            ✦ {header}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {tasks.map((task, i) => {
              const sc = statusBg(task.status);
              return (
                <div
                  key={i}
                  style={{
                    background: "#f8faff",
                    border: "1px solid #dce8f8",
                    borderLeft: `3px solid ${priorityColor(task.priority)}`,
                    borderRadius: 8,
                    padding: "8px 10px",
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: 700, color: "#1e3a5f", marginBottom: 4 }}>
                    {i + 1}. {task.name || "Untitled"}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    {task.type && (
                      <span style={{ background: "#e0eaff", color: "#3b5fc0", borderRadius: 4, padding: "1px 7px", fontSize: 11 }}>
                        {task.type}
                      </span>
                    )}
                    {task.status && (
                      <span style={{ background: sc.bg, color: sc.color, borderRadius: 4, padding: "1px 7px", fontSize: 11 }}>
                        {task.status}
                      </span>
                    )}
                    {task.priority && (
                      <span style={{ color: priorityColor(task.priority), fontWeight: 700, fontSize: 11 }}>
                        ● {task.priority}
                      </span>
                    )}
                    {task.due && (
                      <span style={{ color: "#64748b", fontSize: 11 }}>📅 {task.due}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Created N tasks confirmation
    if (/^Created \d+ tasks/.test(text.trim())) {
      const count = text.match(/\d+/)?.[0];
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 20 }}>✅</span>
          <div>
            <div style={{ fontWeight: 700, color: "#166534", fontSize: 13 }}>Tasks Created Successfully</div>
            <div style={{ color: "#374151", fontSize: 12 }}>{count} tasks added to your sprint.</div>
          </div>
        </div>
      );
    }

    // Error messages
    if (msg.isError) {
      return (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <span style={{ fontSize: 16 }}>⚠️</span>
          <span style={{ color: "#991b1b", fontSize: 13 }}>{text}</span>
        </div>
      );
    }

    return <span style={{ fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>{text}</span>;
  };

  if (isUser) {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
        <div
          style={{
            background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
            color: "#fff",
            borderRadius: "16px 16px 4px 16px",
            padding: "9px 14px",
            maxWidth: "78%",
            fontSize: 13,
            lineHeight: 1.6,
            boxShadow: "0 2px 8px rgba(37,99,235,0.25)",
          }}
        >
          {msg.text}
          <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4, textAlign: "right" }}>
            {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 10 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8, maxWidth: "88%" }}>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #1e40af, #3b82f6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            marginTop: 2,
            fontSize: 13,
          }}
        >
          🤖
        </div>
        <div
          style={{
            background: msg.isError ? "#fff5f5" : "#ffffff",
            border: msg.isError ? "1px solid #fecaca" : "1px solid #e2eaf6",
            borderRadius: "4px 16px 16px 16px",
            padding: "10px 14px",
            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
          }}
        >
          {renderBotContent(msg.text)}
          <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 5, textAlign: "right" }}>
            {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ── Main component ── */
const ChatbotWidget = ({ onTasksGenerated }) => {
  const navigate = useNavigate();
  const { workspaces = [], currentWorkspace, refreshWorkspaces } = useWorkspace();
  const token = localStorage.getItem("token");

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("chat"); // "chat" | "generate"
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem("chatMessages");
    return saved ? JSON.parse(saved) : [];
  });
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatorError, setGeneratorError] = useState("");
  const [pendingTasks, setPendingTasks] = useState([]);

  const [projects, setProjects] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedSprintId, setSelectedSprintId] = useState("");
  const [projectOverview, setProjectOverview] = useState("");
  const [userPrompt, setUserPrompt] = useState("");

  const [size, setSize] = useState({ width: 400, height: 580 });
  const [position, setPosition] = useState({ x: 24, y: 24 });
  const [viewport, setViewport] = useState(getViewport());

  const containerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const dragStateRef = useRef({ dragging: false, offsetX: 0, offsetY: 0 });

  const isMobile = viewport.width < 640;

  const quickLinks = [
    { label: "Dashboard", path: "/dashboard" },
    { label: "Tasks", path: "/project/1/taskdashboard" },
    { label: "Sprints", path: "/project/1/sprintspage" },
    { label: "Bugs Queue", path: "/project/1/bugsqueue" },
    { label: "Retrospective", path: "/project/1/retrospective" },
  ];

  useEffect(() => { localStorage.setItem("chatMessages", JSON.stringify(messages)); }, [messages]);
  useEffect(() => {
    const h = () => setViewport(getViewport());
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);
  useEffect(() => { if (isOpen) refreshWorkspaces(); }, [isOpen, refreshWorkspaces]);
  useEffect(() => {
    if (!selectedWorkspaceId && currentWorkspace?.id)
      setSelectedWorkspaceId(currentWorkspace.id.toString());
  }, [currentWorkspace, selectedWorkspaceId]);

  useEffect(() => {
    const load = async () => {
      if (!selectedWorkspaceId || !token) { setProjects([]); return; }
      try {
        const res = await fetch("http://localhost:8000/api/projects/", {
          headers: { Authorization: `Token ${token}`, "X-Workspace-ID": selectedWorkspaceId },
        });
        const data = await res.json();
        const items = Array.isArray(data) ? data : data.results || data.data || data.projects || [];
        setProjects(items);
        if (!selectedProjectId && items.length > 0) setSelectedProjectId(items[0].id.toString());
      } catch { setProjects([]); }
    };
    load();
  }, [selectedWorkspaceId, token, selectedProjectId]);

  useEffect(() => {
    const load = async () => {
      if (!selectedProjectId || !token) { setSprints([]); return; }
      try {
        const res = await fetch("http://localhost:8000/api/sprints/", {
          headers: { Authorization: `Token ${token}`, "X-Project-ID": selectedProjectId },
        });
        const data = await res.json();
        const items = Array.isArray(data) ? data : data.results || data.data || data.sprints || [];
        setSprints(items);
        if (!selectedSprintId && items.length > 0) setSelectedSprintId(items[0].id.toString());
      } catch { setSprints([]); }
    };
    load();
  }, [selectedProjectId, token, selectedSprintId]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const clampPosition = useCallback((x, y) => {
    const w = containerRef.current?.offsetWidth || size.width;
    const h = containerRef.current?.offsetHeight || size.height;
    return {
      x: Math.min(Math.max(8, x), Math.max(0, viewport.width - w - 8)),
      y: Math.min(Math.max(8, y), Math.max(0, viewport.height - h - 8)),
    };
  }, [size, viewport]);

  useEffect(() => {
    if (!isOpen) return;
    setPosition((p) => clampPosition(p.x, p.y));
  }, [isOpen, viewport, clampPosition]);

  const startDrag = (cx, cy) => {
    const rect = containerRef.current?.getBoundingClientRect();
    dragStateRef.current = { dragging: true, offsetX: rect ? cx - rect.left : 0, offsetY: rect ? cy - rect.top : 0 };
  };

  const handleMove = useCallback((cx, cy) => {
    if (!dragStateRef.current.dragging) return;
    setPosition(clampPosition(cx - dragStateRef.current.offsetX, cy - dragStateRef.current.offsetY));
  }, [clampPosition]);

  const stopDrag = useCallback(() => { dragStateRef.current.dragging = false; }, []);

  useEffect(() => {
    const mm = (e) => handleMove(e.clientX, e.clientY);
    const tm = (e) => { const t = e.touches[0]; if (t) handleMove(t.clientX, t.clientY); };
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", stopDrag);
    window.addEventListener("touchmove", tm, { passive: false });
    window.addEventListener("touchend", stopDrag);
    return () => {
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("mouseup", stopDrag);
      window.removeEventListener("touchmove", tm);
      window.removeEventListener("touchend", stopDrag);
    };
  }, [handleMove, stopDrag]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg = { text: input, sender: "user", timestamp: new Date().toISOString() };
    setMessages((p) => [...p, userMsg]);
    setInput("");
    setIsLoading(true);
    try {
      const res = await fetch("http://localhost:8000/api/chatbot/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: input }),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setMessages((p) => [...p, { text: data.reply, sender: "bot", timestamp: new Date().toISOString() }]);
    } catch {
      setMessages((p) => [...p, { text: "Sorry, I couldn't process your request. Please try again later.", sender: "bot", timestamp: new Date().toISOString(), isError: true }]);
    } finally { setIsLoading(false); }
  };

  const extractJson = (text) => {
    const t = text.trim();
    const tryP = (s) => JSON.parse(s);
    try { if (t.startsWith("{") || t.startsWith("[")) return tryP(t); } catch {}
    const clean = t.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "").trim();
    try { if (clean.startsWith("{") || clean.startsWith("[")) return tryP(clean); } catch {}
    const s = clean.indexOf("{"), e = clean.lastIndexOf("}");
    if (s === -1 || e <= s) throw new Error("No JSON found");
    return tryP(clean.slice(s, e + 1));
  };

  const formatPreview = (tasks) =>
    tasks.map((t, i) => {
      const p = [
        t.name ? `name: ${t.name}` : "name: Untitled",
        t.role ? `type: ${t.role}` : null,
        t.status ? `status: ${t.status}` : null,
        t.priority ? `priority: ${t.priority}` : null,
        t.due_date ? `due: ${t.due_date}` : null,
      ].filter(Boolean);
      return `${i + 1}. ${p.join(" | ")}`;
    }).join("\n");

  const normalizeStatus = (v) => {
    const k = (v || "").toString().toLowerCase().replace(/[\s-]/g, "_");
    if (k === "waiting_for_review" || k === "review") return "review";
    if (k === "in_progress") return "in_progress";
    if (k === "ready" || k === "ready_to_start") return "ready";
    if (k === "done") return "done";
    if (k === "stuck") return "stuck";
    return "backlog";
  };
  const normalizePriority = (v) => { const k = (v || "").toString().toLowerCase(); return ["high","medium","low"].includes(k) ? k : "medium"; };
  const normalizeRole = (v) => (v || "").toString().toLowerCase();

  const handleGenerateTasks = async () => {
    if (!projectOverview.trim() || !userPrompt.trim()) { setGeneratorError("Please fill in the project overview and prompt."); return; }
    if (!selectedWorkspaceId || !selectedProjectId || !selectedSprintId) { setGeneratorError("Please select a workspace, project, and sprint."); return; }
    setGeneratorError("");
    setIsGenerating(true);
    setActiveTab("chat");
    try {
      const schema = 'Return STRICT JSON only: {"tasks":[{"name":"string","description":"string","status":"string","priority":"string","role":"string","due_date":"YYYY-MM-DD"}]}. No markdown or commentary.';
      const res = await fetch("http://localhost:11434/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "tinyllama:latest",
          prompt: `You are a project planner. ${schema}\n\nProject overview:\n${projectOverview}\n\nUser prompt:\n${userPrompt}`,
          stream: false,
        }),
      });
      if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
      const data = await res.json();
      const parsed = extractJson(data?.response || "");
      const taskItems = Array.isArray(parsed?.tasks) ? parsed.tasks : [];
      if (!taskItems.length) throw new Error("No tasks returned");
      setPendingTasks(taskItems);
      setMessages((p) => [...p, {
        text: `I generated ${taskItems.length} tasks. Review them and confirm:\n${formatPreview(taskItems)}`,
        sender: "bot",
        timestamp: new Date().toISOString(),
      }]);
    } catch (err) {
      setGeneratorError(err.message || "Failed to generate tasks");
      setActiveTab("generate");
    } finally { setIsGenerating(false); }
  };

  const handleConfirmTasks = async () => {
    if (!pendingTasks.length || !token) return;
    setIsGenerating(true);
    try {
      const results = await Promise.allSettled(pendingTasks.map((task) =>
        fetch("http://localhost:8000/api/tasks/", {
          method: "POST",
          headers: { Authorization: `Token ${token}`, "Content-Type": "application/json", "X-Project-ID": selectedProjectId, "X-Workspace-ID": selectedWorkspaceId },
          body: JSON.stringify({
            name: task.name || "Untitled task",
            description: task.description || "",
            project: Number(selectedProjectId),
            sprint: selectedSprintId ? Number(selectedSprintId) : null,
            status: normalizeStatus(task.status),
            priority: normalizePriority(task.priority),
            role: normalizeRole(task.role),
            due_date: task.due_date || null,
          }),
        }).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
      ));
      const ok = results.filter((r) => r.status === "fulfilled").length;
      const fail = results.length - ok;
      setMessages((p) => [...p, { text: `Created ${ok} tasks.${fail ? ` ${fail} failed.` : ""}`, sender: "bot", timestamp: new Date().toISOString() }]);
      setPendingTasks([]);
      window.dispatchEvent(new CustomEvent("tasks:updated"));
      if (typeof onTasksGenerated === "function") onTasksGenerated();
    } catch (err) {
      setMessages((p) => [...p, { text: err.message, sender: "bot", timestamp: new Date().toISOString(), isError: true }]);
    } finally { setIsGenerating(false); }
  };

  const handleCancelTasks = () => {
    setPendingTasks([]);
    setMessages((p) => [...p, { text: "Task creation cancelled. Update your prompt if you want a new plan.", sender: "bot", timestamp: new Date().toISOString() }]);
  };

  /* ── Styles ── */
  const S = {
    wrap: {
      position: "fixed",
      zIndex: 9999,
      left: isOpen ? position.x : "auto",
      top: isOpen ? position.y : "auto",
      right: isOpen ? "auto" : 24,
      bottom: isOpen ? "auto" : 24,
    },
    panel: {
      display: "flex",
      flexDirection: "column",
      width: isMobile ? "90vw" : size.width,
      height: isMobile ? "78vh" : size.height,
      minWidth: 320,
      minHeight: 420,
      maxWidth: "95vw",
      maxHeight: "88vh",
      borderRadius: 16,
      overflow: "hidden",
      boxShadow: "0 20px 60px rgba(15,40,100,0.22), 0 4px 16px rgba(0,0,0,0.1)",
      border: "1px solid rgba(255,255,255,0.15)",
      background: "#f0f4ff",
      resize: "both",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
    },
    header: {
      background: "linear-gradient(135deg, #1e40af 0%, #2563eb 60%, #3b82f6 100%)",
      padding: "12px 14px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      cursor: "move",
      flexShrink: 0,
    },
    headerLeft: { display: "flex", alignItems: "center", gap: 10 },
    avatar: {
      width: 34, height: 34, borderRadius: "50%",
      background: "rgba(255,255,255,0.2)",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 16, border: "2px solid rgba(255,255,255,0.35)",
    },
    headerTitle: { color: "#fff", fontWeight: 700, fontSize: 14, lineHeight: 1.2 },
    headerSub: { color: "rgba(255,255,255,0.75)", fontSize: 11 },
    headerBtns: { display: "flex", gap: 6 },
    tabBar: {
      display: "flex",
      background: "#fff",
      borderBottom: "1px solid #e2eaf6",
      flexShrink: 0,
    },
    tab: (active) => ({
      flex: 1,
      padding: "10px 0",
      fontSize: 12,
      fontWeight: active ? 700 : 500,
      color: active ? "#2563eb" : "#64748b",
      borderBottom: active ? "2px solid #2563eb" : "2px solid transparent",
      background: "none",
      border: "none",
      borderBottom: active ? "2px solid #2563eb" : "2px solid transparent",
      cursor: "pointer",
      transition: "all 0.15s",
    }),
    progressBar: {
      height: 3,
      background: "#e0eaff",
      flexShrink: 0,
    },
    progressFill: {
      height: "100%",
      width: "40%",
      background: "linear-gradient(90deg, #2563eb, #60a5fa)",
      animation: "pulse 1.2s ease-in-out infinite",
      borderRadius: 2,
    },
    chatArea: {
      flex: 1,
      overflowY: "auto",
      padding: "14px 12px",
      display: "flex",
      flexDirection: "column",
    },
    emptyState: { textAlign: "center", padding: "20px 0 10px" },
    quickLinkBtn: {
      width: "100%",
      textAlign: "left",
      padding: "9px 12px",
      marginBottom: 6,
      background: "#fff",
      border: "1px solid #dce8f8",
      borderRadius: 8,
      fontSize: 13,
      color: "#1e40af",
      fontWeight: 500,
      cursor: "pointer",
      transition: "background 0.12s",
    },
    confirmCard: {
      background: "#fff",
      border: "1px solid #dce8f8",
      borderRadius: 12,
      padding: 14,
      margin: "8px 0",
      boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
    },
    inputRow: {
      display: "flex",
      gap: 8,
      padding: "10px 12px",
      background: "#fff",
      borderTop: "1px solid #e2eaf6",
      flexShrink: 0,
    },
    input: {
      flex: 1,
      border: "1.5px solid #dce8f8",
      borderRadius: 10,
      padding: "8px 12px",
      fontSize: 13,
      outline: "none",
      color: "#1e293b",
      background: "#f8faff",
      transition: "border-color 0.15s",
    },
    sendBtn: (loading) => ({
      background: loading ? "#93c5fd" : "linear-gradient(135deg, #2563eb, #1d4ed8)",
      color: "#fff",
      border: "none",
      borderRadius: 10,
      padding: "8px 16px",
      fontSize: 13,
      fontWeight: 600,
      cursor: loading ? "not-allowed" : "pointer",
      display: "flex",
      alignItems: "center",
      gap: 5,
      boxShadow: loading ? "none" : "0 2px 8px rgba(37,99,235,0.3)",
      transition: "all 0.15s",
    }),
    /* Generate tab */
    genArea: {
      flex: 1,
      overflowY: "auto",
      padding: "14px 12px",
      background: "#f8faff",
    },
    formLabel: { display: "block", fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.05em" },
    formSelect: {
      width: "100%",
      border: "1.5px solid #dce8f8",
      borderRadius: 8,
      padding: "7px 10px",
      fontSize: 13,
      marginBottom: 12,
      background: "#fff",
      color: "#1e293b",
      outline: "none",
    },
    formTextarea: {
      width: "100%",
      border: "1.5px solid #dce8f8",
      borderRadius: 8,
      padding: "7px 10px",
      fontSize: 13,
      marginBottom: 12,
      background: "#fff",
      color: "#1e293b",
      outline: "none",
      resize: "vertical",
      fontFamily: "inherit",
      boxSizing: "border-box",
    },
    genBtn: (disabled) => ({
      width: "100%",
      background: disabled ? "#93c5fd" : "linear-gradient(135deg, #2563eb, #1d4ed8)",
      color: "#fff",
      border: "none",
      borderRadius: 10,
      padding: "11px",
      fontSize: 13,
      fontWeight: 700,
      cursor: disabled ? "not-allowed" : "pointer",
      boxShadow: disabled ? "none" : "0 2px 8px rgba(37,99,235,0.25)",
      letterSpacing: "0.02em",
    }),
    fab: {
      background: "linear-gradient(135deg, #1e40af, #2563eb)",
      color: "#fff",
      border: "none",
      borderRadius: "50%",
      width: 52,
      height: 52,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 22,
      cursor: "pointer",
      boxShadow: "0 6px 20px rgba(37,99,235,0.4)",
      position: "relative",
      transition: "transform 0.15s",
    },
    badge: {
      position: "absolute",
      top: -2,
      right: -2,
      background: "#ef4444",
      color: "#fff",
      borderRadius: "50%",
      width: 18,
      height: 18,
      fontSize: 10,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontWeight: 700,
      border: "2px solid #fff",
    },
    headerIconBtn: {
      background: "rgba(255,255,255,0.18)",
      border: "none",
      borderRadius: 7,
      color: "#fff",
      fontSize: 12,
      padding: "5px 9px",
      cursor: "pointer",
      fontWeight: 600,
      transition: "background 0.12s",
    },
  };

  const unreadCount = messages.filter((m) => m.sender === "bot" && !m.read).length;

  return (
    <div style={S.wrap}>
      {isOpen && (
        <div
          ref={containerRef}
          style={S.panel}
          onMouseUp={() => {
            const r = containerRef.current?.getBoundingClientRect();
            if (r) { setSize({ width: r.width, height: r.height }); setPosition((p) => clampPosition(p.x, p.y)); }
          }}
        >
          {/* Header */}
          <div
            style={S.header}
            onMouseDown={(e) => { e.preventDefault(); const r = containerRef.current?.getBoundingClientRect(); dragStateRef.current = { dragging: true, offsetX: r ? e.clientX - r.left : 0, offsetY: r ? e.clientY - r.top : 0 }; }}
            onTouchStart={(e) => { const t = e.touches[0]; if (t) { const r = containerRef.current?.getBoundingClientRect(); dragStateRef.current = { dragging: true, offsetX: r ? t.clientX - r.left : 0, offsetY: r ? t.clientY - r.top : 0 }; } }}
          >
            <div style={S.headerLeft}>
              <div style={S.avatar}>🤖</div>
              <div>
                <div style={S.headerTitle}>AI Assistant</div>
                <div style={S.headerSub}>PMS dev · Always here to help</div>
              </div>
            </div>
            <div style={S.headerBtns}>
              <button
                style={S.headerIconBtn}
                onClick={() => { if (window.confirm("Clear this conversation?")) { setMessages([]); localStorage.removeItem("chatMessages"); } }}
                title="Clear"
              >
                🗑
              </button>
              <button style={S.headerIconBtn} onClick={() => setIsOpen(false)} title="Close">✕</button>
            </div>
          </div>

          {/* Tab Bar */}
          <div style={S.tabBar}>
            <button style={S.tab(activeTab === "chat")} onClick={() => setActiveTab("chat")}>Chat</button>
            <button style={S.tab(activeTab === "generate")} onClick={() => setActiveTab("generate")}>Generate Tasks</button>
          </div>

          {/* Progress */}
          {isGenerating && (
            <div style={S.progressBar}>
              <div style={S.progressFill} />
            </div>
          )}

          {/* Chat Tab */}
          {activeTab === "chat" && (
            <>
              <div style={S.chatArea}>
                {messages.length === 0 ? (
                  <div style={S.emptyState}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>👋</div>
                    <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14, marginBottom: 4 }}>Hi, I'm your AI Assistant</div>
                    <div style={{ color: "#64748b", fontSize: 12, marginBottom: 18 }}>Ask me anything or jump to a section:</div>
                    {quickLinks.map((link) => (
                      <button
                        key={link.path}
                        style={S.quickLinkBtn}
                        onClick={() => { navigate(link.path); setIsOpen(false); }}
                        onMouseEnter={(e) => e.target.style.background = "#eef4ff"}
                        onMouseLeave={(e) => e.target.style.background = "#fff"}
                      >
                        {link.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  messages.map((msg, i) => <MessageBubble key={i} msg={msg} />)
                )}

                {/* Pending task confirm card */}
                {pendingTasks.length > 0 && (
                  <div style={S.confirmCard}>
                    <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 13, marginBottom: 4 }}>
                      ✦ Ready to create {pendingTasks.length} tasks
                    </div>
                    <div style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
                      Tasks will be saved to the selected sprint. This cannot be undone.
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={handleConfirmTasks}
                        disabled={isGenerating}
                        style={{ flex: 1, background: "linear-gradient(135deg, #16a34a, #15803d)", color: "#fff", border: "none", borderRadius: 8, padding: "9px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                      >
                        ✓ Confirm & Create
                      </button>
                      <button
                        onClick={handleCancelTasks}
                        disabled={isGenerating}
                        style={{ flex: 1, background: "#fff", color: "#64748b", border: "1.5px solid #e2eaf6", borderRadius: 8, padding: "9px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                      >
                        ✕ Cancel
                      </button>
                    </div>
                  </div>
                )}

                {isLoading && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <div style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg,#1e40af,#3b82f6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>🤖</div>
                    <div style={{ background: "#fff", border: "1px solid #e2eaf6", borderRadius: "4px 16px 16px 16px", padding: "10px 14px", display: "flex", gap: 5, alignItems: "center" }}>
                      {[0, 0.2, 0.4].map((d, i) => (
                        <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: "#3b82f6", animation: `bounce 1.1s ${d}s ease-in-out infinite` }} />
                      ))}
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div style={S.inputRow}>
                <input
                  style={S.input}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder="Ask something…"
                  disabled={isLoading}
                  onFocus={(e) => e.target.style.borderColor = "#2563eb"}
                  onBlur={(e) => e.target.style.borderColor = "#dce8f8"}
                />
                <button style={S.sendBtn(isLoading)} onClick={handleSend} disabled={isLoading}>
                  {isLoading ? "…" : "Send →"}
                </button>
              </div>
            </>
          )}

          {/* Generate Tab */}
          {activeTab === "generate" && (
            <div style={S.genArea}>
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14, marginBottom: 4 }}>AI Task Generator</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>Describe your project and let AI create a full task plan.</div>
              </div>

              <label style={S.formLabel}>Workspace</label>
              <select style={S.formSelect} value={selectedWorkspaceId} onChange={(e) => setSelectedWorkspaceId(e.target.value)}>
                <option value="">Select workspace…</option>
                {workspaces.map((ws) => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
              </select>

              <label style={S.formLabel}>Project</label>
              <select style={S.formSelect} value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
                <option value="">Select project…</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>

              <label style={S.formLabel}>Sprint</label>
              <select style={S.formSelect} value={selectedSprintId} onChange={(e) => setSelectedSprintId(e.target.value)}>
                <option value="">Select sprint…</option>
                {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>

              <label style={S.formLabel}>Project Overview</label>
              <textarea
                style={S.formTextarea}
                rows={3}
                value={projectOverview}
                onChange={(e) => setProjectOverview(e.target.value)}
                placeholder="Paste your project description or context here…"
                onFocus={(e) => e.target.style.borderColor = "#2563eb"}
                onBlur={(e) => e.target.style.borderColor = "#dce8f8"}
              />

              <label style={S.formLabel}>Generation Prompt</label>
              <textarea
                style={S.formTextarea}
                rows={2}
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                placeholder="e.g. Generate tasks with timelines for a 4-week build sprint"
                onFocus={(e) => e.target.style.borderColor = "#2563eb"}
                onBlur={(e) => e.target.style.borderColor = "#dce8f8"}
              />

              {generatorError && (
                <div style={{ background: "#fff5f5", border: "1px solid #fecaca", borderRadius: 8, padding: "8px 12px", fontSize: 12, color: "#991b1b", marginBottom: 12 }}>
                  ⚠ {generatorError}
                </div>
              )}

              <button style={S.genBtn(isGenerating)} onClick={handleGenerateTasks} disabled={isGenerating}>
                {isGenerating ? "⏳ Generating tasks…" : "⚡ Generate Tasks"}
              </button>

              <div style={{ textAlign: "center", fontSize: 11, color: "#94a3b8", marginTop: 10 }}>
                Powered by local AI model · Results will appear in Chat
              </div>
            </div>
          )}
        </div>
      )}

      {/* FAB */}
      <button
        style={S.fab}
        onClick={() => setIsOpen(!isOpen)}
        onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.08)"}
        onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
        aria-label="Toggle AI Assistant"
      >
        {isOpen ? "✕" : "💬"}
        {!isOpen && unreadCount > 0 && (
          <span style={S.badge}>{unreadCount}</span>
        )}
      </button>

      <style>{`
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.55; }
        }
      `}</style>
    </div>
  );
};

export default ChatbotWidget;