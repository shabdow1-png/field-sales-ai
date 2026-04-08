import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Mic,
  Square,
  Save,
  Search,
  Plus,
  Settings,
  Users,
  LayoutDashboard,
  Phone,
  Mail,
  MapPin,
  Trash2,
  Sparkles,
  CheckCircle2,
  Clock3,
  AlertCircle,
  Upload,
  Download,
  FileText,
  Briefcase,
  UserRound,
  Bell,
  ChevronLeft,
  Home,
  X
} from "lucide-react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";

const STORAGE_KEY = "solo-field-sales-final-v1";

const defaultState = {
  settings: {
    aiServerUrl: "",
    autoCreateClient: true,
    autoCreateSchedule: true,
    notifications: false,
    autoSummary: true,
    userName: "나"
  },
  clients: [
    {
      id: 1,
      company: "A상사",
      contact: "김민수 과장",
      phone: "010-1234-5678",
      email: "minsu@acorp.kr",
      address: "서울 강남구 테헤란로 123",
      stage: "견적 협의중",
      memo: "샘플 검토 중",
      createdAt: "2026-04-08T10:00:00.000Z"
    }
  ],
  schedules: [
    {
      id: 101,
      clientId: 1,
      date: "2026-04-08",
      time: "10:00",
      type: "방문",
      status: "완료",
      summary: "신제품 관심 높음, 견적 요청",
      nextAction: "4/9 견적서 발송",
      createdAt: "2026-04-08T10:00:00.000Z"
    }
  ],
  visits: [
    {
      id: 201,
      clientId: 1,
      scheduleId: 101,
      date: "2026-04-08",
      title: "A상사 방문",
      transcript: "고객: 가격이 조금 부담됩니다. 영업: 조정안을 드리겠습니다. 고객: 다음 주 다시 이야기하시죠.",
      summary: "신제품 관심 높음, 가격 협의 필요, 다음 주 재논의 예정",
      needs: ["가격 조정 요청", "샘플 확인 원함"],
      nextActions: ["견적서 발송", "다음 주 재방문"],
      contacts: {
        name: "김민수",
        role: "구매팀 과장",
        phone: "010-1234-5678",
        email: "minsu@acorp.kr"
      },
      audioUrl: "",
      createdAt: "2026-04-08T10:40:00.000Z"
    }
  ]
};

const statusClass = {
  완료: "bg-emerald-100 text-emerald-700 border-emerald-200",
  예정: "bg-sky-100 text-sky-700 border-sky-200",
  후속필요: "bg-amber-100 text-amber-700 border-amber-200",
  취소: "bg-rose-100 text-rose-700 border-rose-200"
};

function setupPWA() {
  if (typeof window === "undefined") return;
  if (!document.querySelector('meta[name="theme-color"]')) {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = "#0f172a";
    document.head.appendChild(meta);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : defaultState;
  } catch {
    return defaultState;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore localStorage write errors
  }
}

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function toKoreanDate(dateStr) {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${weekdays[date.getDay()]})`;
}

function normalizePhone(text) {
  if (!text) return "";
  const digits = text.replace(/[^0-9]/g, "");
  if (digits.length === 11) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return text;
}

function inferVisitTitle(client) {
  return client ? `${client.company} 방문` : "상담 기록";
}

function simpleLocalAnalyze(text) {
  const transcript = text.trim();
  const phoneMatch = transcript.match(/01[016789]-?\d{3,4}-?\d{4}/);
  const emailMatch = transcript.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const nameRoleMatch = transcript.match(/([가-힣]{2,4})\s*(과장|대리|팀장|부장|대표|사장|매니저)/);

  const nextActions = [];
  if (/견적/.test(transcript)) nextActions.push("견적서 발송");
  if (/다음 주|재방문|다시/.test(transcript)) nextActions.push("재방문 일정 등록");
  if (/샘플/.test(transcript)) nextActions.push("샘플 전달");
  if (nextActions.length === 0) nextActions.push("후속 연락 필요");

  const needs = [];
  if (/가격|단가/.test(transcript)) needs.push("가격 검토 요청");
  if (/납기/.test(transcript)) needs.push("납기 확인 요청");
  if (/샘플/.test(transcript)) needs.push("샘플 요청");
  if (needs.length === 0) needs.push("추가 확인 필요");

  const summaryBits = [];
  if (/관심|도입/.test(transcript)) summaryBits.push("도입 관심 있음");
  if (/가격|단가/.test(transcript)) summaryBits.push("가격 협의 필요");
  if (/다음 주|재방문|다시/.test(transcript)) summaryBits.push("후속 미팅 필요");
  if (summaryBits.length === 0) summaryBits.push("상담 내용 검토 필요");

  return {
    transcript,
    ai: {
      summary: summaryBits.join(", "),
      contacts: {
        name: nameRoleMatch?.[1] || "",
        role: nameRoleMatch?.[2] || "",
        phone: normalizePhone(phoneMatch?.[0] || ""),
        email: emailMatch?.[0] || ""
      },
      needs,
      next_actions: nextActions
    }
  };
}

async function uploadAudioBlob(serverUrl, blob) {
  const formData = new FormData();
  formData.append("audio", blob, "recording.webm");

  const res = await fetch(`${serverUrl.replace(/\/$/, "")}/analyze`, {
    method: "POST",
    body: formData
  });

  if (!res.ok) throw new Error("AI 서버 업로드 실패");
  return res.json();
}

function MonthCalendar({ selectedDate, schedules, onSelect }) {
  const current = new Date(selectedDate);
  const year = current.getFullYear();
  const month = current.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= lastDate; d += 1) cells.push(d);

  const dotsForDate = (dateStr) => {
    const items = schedules.filter((s) => s.date === dateStr);
    return [...new Set(items.map((item) => item.status))];
  };

  return (
    <Card className="rounded-[28px] border-0 shadow-sm">
      <CardContent className="p-4">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">월간 일정</div>
            <div className="text-xl font-bold">{year}년 {month + 1}월</div>
          </div>
          <CalendarDays className="h-5 w-5 text-slate-400" />
        </div>
        <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs text-slate-400">
          {["일", "월", "화", "수", "목", "금", "토"].map((day) => <div key={day}>{day}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="h-14 rounded-2xl" />;
            const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const selected = selectedDate === dateStr;
            const dots = dotsForDate(dateStr);
            return (
              <button
                key={dateStr}
                onClick={() => onSelect(dateStr)}
                className={`h-14 rounded-2xl border text-sm transition ${selected ? "bg-slate-900 text-white border-slate-900" : "border-slate-200 bg-white hover:border-slate-400"}`}
              >
                <div className="font-semibold">{day}</div>
                <div className="mt-1 flex justify-center gap-1">
                  {dots.slice(0, 3).map((dot) => (
                    <span
                      key={dot}
                      className={`h-1.5 w-1.5 rounded-full ${dot === "완료" ? "bg-emerald-500" : dot === "후속필요" ? "bg-amber-500" : dot === "취소" ? "bg-rose-500" : "bg-sky-500"}`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function ScreenShell({ title, subtitle, children, tab, setTab, action }) {
  const items = [
    ["home", Home, "홈"],
    ["calendar", CalendarDays, "캘린더"],
    ["clients", Users, "고객"],
    ["settings", Settings, "설정"]
  ];

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#e2e8f0,white_45%,#f8fafc)] text-slate-900">
      <div className="mx-auto max-w-md min-h-screen bg-white shadow-2xl flex flex-col border-x border-slate-200">
        <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-xl border-b border-slate-100 px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-lg font-bold">{title}</div>
              {subtitle ? <div className="text-xs text-slate-500">{subtitle}</div> : null}
            </div>
            {action}
          </div>
        </div>

        <div className="flex-1 overflow-auto pb-24">{children}</div>

        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md border-t border-slate-200 bg-white/95 backdrop-blur-xl px-2 pb-[max(env(safe-area-inset-bottom),0.6rem)] pt-2 z-20">
          <div className="grid grid-cols-4 gap-1">
            {items.map(([key, Icon, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`rounded-2xl py-2 text-center transition ${tab === key ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-100"}`}
              >
                <Icon className="h-4 w-4 mx-auto mb-1" />
                <div className="text-[11px]">{label}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const initial = loadState();
  const [tab, setTab] = useState("home");
  const [settings, setSettings] = useState(initial.settings);
  const [clients, setClients] = useState(initial.clients);
  const [schedules, setSchedules] = useState(initial.schedules);
  const [visits, setVisits] = useState(initial.visits);
  const [selectedDate, setSelectedDate] = useState(todayString());
  const [query, setQuery] = useState("");
  const [showClientDialog, setShowClientDialog] = useState(false);
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [showVisitDialog, setShowVisitDialog] = useState(false);
  const [activeVisit, setActiveVisit] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [manualTranscript, setManualTranscript] = useState("");
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [toast, setToast] = useState("");
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const [clientForm, setClientForm] = useState({
    company: "",
    contact: "",
    phone: "",
    email: "",
    address: "",
    stage: "신규",
    memo: ""
  });

  const [scheduleForm, setScheduleForm] = useState({
    clientId: "",
    date: todayString(),
    time: "10:00",
    type: "방문",
    status: "예정",
    summary: "",
    nextAction: ""
  });

  useEffect(() => {
    setupPWA();
  }, []);

  useEffect(() => {
    saveState({ settings, clients, schedules, visits });
  }, [settings, clients, schedules, visits]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const dashboard = useMemo(() => {
    const total = schedules.length;
    const done = schedules.filter((s) => s.status === "완료").length;
    const upcoming = schedules.filter((s) => s.status === "예정").length;
    const follow = schedules.filter((s) => s.status === "후속필요").length;
    return {
      total,
      done,
      upcoming,
      follow,
      completionRate: total ? Math.round((done / total) * 100) : 0
    };
  }, [schedules]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((client) =>
      [client.company, client.contact, client.phone, client.email, client.stage].join(" ").toLowerCase().includes(q)
    );
  }, [clients, query]);

  const daySchedules = useMemo(() => {
    return schedules.filter((item) => item.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time));
  }, [schedules, selectedDate]);

  const recentVisits = useMemo(() => {
    return [...visits].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);
  }, [visits]);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ settings, clients, schedules, visits }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `field-sales-backup-${todayString()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const parsed = JSON.parse(text);
      if (parsed.settings && parsed.clients && parsed.schedules && parsed.visits) {
        setSettings(parsed.settings);
        setClients(parsed.clients);
        setSchedules(parsed.schedules);
        setVisits(parsed.visits);
        setToast("백업 불러오기 완료");
      }
    } catch {
      setToast("백업 파일 형식이 올바르지 않습니다");
    }
  };

  const saveClient = () => {
    if (!clientForm.company.trim()) return;
    const newClient = {
      id: Date.now(),
      ...clientForm,
      phone: normalizePhone(clientForm.phone),
      createdAt: new Date().toISOString()
    };
    setClients((prev) => [newClient, ...prev]);
    setClientForm({ company: "", contact: "", phone: "", email: "", address: "", stage: "신규", memo: "" });
    setShowClientDialog(false);
    setToast("고객 저장 완료");
  };

  const saveSchedule = () => {
    if (!scheduleForm.date || !scheduleForm.time) return;
    const newSchedule = {
      id: Date.now(),
      clientId: scheduleForm.clientId ? Number(scheduleForm.clientId) : null,
      date: scheduleForm.date,
      time: scheduleForm.time,
      type: scheduleForm.type,
      status: scheduleForm.status,
      summary: scheduleForm.summary || `${scheduleForm.type} 일정`,
      nextAction: scheduleForm.nextAction || "-",
      createdAt: new Date().toISOString()
    };
    setSchedules((prev) => [...prev, newSchedule].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)));
    setScheduleForm({ clientId: "", date: todayString(), time: "10:00", type: "방문", status: "예정", summary: "", nextAction: "" });
    setShowScheduleDialog(false);
    setToast("일정 저장 완료");
  };

  const removeClient = (id) => {
    setClients((prev) => prev.filter((client) => client.id !== id));
    setSchedules((prev) => prev.filter((schedule) => schedule.clientId !== id));
    setVisits((prev) => prev.filter((visit) => visit.clientId !== id));
  };

  const removeSchedule = (id) => {
    setSchedules((prev) => prev.filter((schedule) => schedule.id !== id));
  };

  const removeVisit = (id) => {
    setVisits((prev) => prev.filter((visit) => visit.id !== id));
    setActiveVisit(null);
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setToast("이 브라우저에서는 녹음이 지원되지 않습니다");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorderRef.current = { recorder, stream };
      chunksRef.current = chunks;
      recorder.start();
      setRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
      setToast("녹음을 시작했습니다");
    } catch {
      setToast("마이크 권한을 확인해주세요");
    }
  };

  const stopRecording = async () => {
    const current = recorderRef.current;
    if (!current) return;

    const blob = await new Promise((resolve) => {
      current.recorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, { type: "audio/webm" });
        resolve(audioBlob);
      };
      current.recorder.stop();
    });

    current.stream.getTracks().forEach((track) => track.stop());
    recorderRef.current = null;
    chunksRef.current = [];
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);

    const audioUrl = URL.createObjectURL(blob);
    const visit = {
      id: Date.now(),
      clientId: scheduleForm.clientId ? Number(scheduleForm.clientId) : null,
      scheduleId: null,
      date: selectedDate,
      title: inferVisitTitle(clients.find((c) => c.id === Number(scheduleForm.clientId))) || "현장 녹음",
      transcript: "",
      summary: "",
      needs: [],
      nextActions: [],
      contacts: { name: "", role: "", phone: "", email: "" },
      audioUrl,
      createdAt: new Date().toISOString()
    };
    setActiveVisit(visit);
    setManualTranscript("");
    setShowVisitDialog(true);
    setToast("녹음을 종료했습니다");
  };

  const analyzeVisit = async () => {
    if (!activeVisit) return;
    setAnalysisLoading(true);
    try {
      let response;
      if (activeVisit.audioUrl && settings.aiServerUrl.trim()) {
        const blob = await fetch(activeVisit.audioUrl).then((r) => r.blob());
        response = await uploadAudioBlob(settings.aiServerUrl, blob);
      } else {
        response = simpleLocalAnalyze(manualTranscript || "상담 메모 없음");
      }

      const ai = response.ai || {};
      const summary = ai.summary || "상담 내용 요약 없음";
      const contacts = ai.contacts || { name: "", role: "", phone: "", email: "" };
      const needs = Array.isArray(ai.needs) ? ai.needs : [];
      const nextActions = Array.isArray(ai.next_actions) ? ai.next_actions : [];

      const finalizedVisit = {
        ...activeVisit,
        transcript: response.transcript || manualTranscript,
        summary,
        needs,
        nextActions,
        contacts: {
          ...contacts,
          phone: normalizePhone(contacts.phone || "")
        }
      };

      setActiveVisit(finalizedVisit);
      setVisits((prev) => [finalizedVisit, ...prev]);

      if (settings.autoCreateClient && (contacts.name || contacts.phone || contacts.email)) {
        const clientExists = clients.some((client) => {
          return (contacts.phone && client.phone === normalizePhone(contacts.phone)) || (contacts.email && client.email === contacts.email);
        });

        if (!clientExists) {
          const newClient = {
            id: Date.now() + 1,
            company: contacts.name ? `${contacts.name} 거래처` : "신규 거래처",
            contact: [contacts.name, contacts.role].filter(Boolean).join(" ") || "담당자 미정",
            phone: normalizePhone(contacts.phone || ""),
            email: contacts.email || "",
            address: "",
            stage: "상담 진행중",
            memo: summary,
            createdAt: new Date().toISOString()
          };
          setClients((prev) => [newClient, ...prev]);
        }
      }

      if (settings.autoCreateSchedule && nextActions.length > 0) {
        const autoSchedule = {
          id: Date.now() + 2,
          clientId: null,
          date: todayString(),
          time: "09:00",
          type: "후속조치",
          status: "후속필요",
          summary,
          nextAction: nextActions.join(", "),
          createdAt: new Date().toISOString()
        };
        setSchedules((prev) => [autoSchedule, ...prev]);
      }

      setToast("AI 정리 완료");
    } catch {
      setToast("AI 분석 중 오류가 발생했습니다");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const recordingTimeLabel = `${String(Math.floor(recordingSeconds / 60)).padStart(2, "0")}:${String(recordingSeconds % 60).padStart(2, "0")}`;

  const HomeScreen = () => (
    <div className="p-4 space-y-4">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="rounded-[28px] border-0 shadow-sm overflow-hidden bg-slate-900 text-white">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-slate-300">{settings.userName}님의 영업 현황</div>
                <div className="text-3xl font-bold mt-1">{dashboard.completionRate}%</div>
              </div>
              <LayoutDashboard className="h-6 w-6 text-amber-300" />
            </div>
            <Progress value={dashboard.completionRate} className="bg-white/20" />
            <div className="grid grid-cols-3 gap-2">
              <StatChip icon={CheckCircle2} label="완료" value={dashboard.done} dark />
              <StatChip icon={Clock3} label="예정" value={dashboard.upcoming} dark />
              <StatChip icon={AlertCircle} label="후속" value={dashboard.follow} dark />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-2 gap-3">
        <QuickButton icon={Plus} label="일정 추가" onClick={() => setShowScheduleDialog(true)} />
        <QuickButton icon={Users} label="고객 추가" onClick={() => setShowClientDialog(true)} />
        <QuickButton icon={recording ? Square : Mic} label={recording ? `녹음중 ${recordingTimeLabel}` : "녹음 시작"} onClick={recording ? stopRecording : startRecording} />
        <QuickButton icon={Sparkles} label="최근 기록 보기" onClick={() => { const visit = recentVisits[0]; if (visit) { setActiveVisit(visit); setShowVisitDialog(true); } }} />
      </div>

      <SectionTitle title="오늘 일정" />
      <div className="space-y-3">
        {daySchedules.length ? daySchedules.map((item) => {
          const client = clients.find((c) => c.id === item.clientId);
          return <ScheduleCard key={item.id} item={item} client={client} onDelete={() => removeSchedule(item.id)} />;
        }) : <EmptyCard text="오늘 등록된 일정이 없습니다." />}
      </div>

      <SectionTitle title="최근 상담 기록" />
      <div className="space-y-3">
        {recentVisits.length ? recentVisits.map((visit) => (
          <button key={visit.id} onClick={() => { setActiveVisit(visit); setShowVisitDialog(true); }} className="w-full text-left">
            <Card className="rounded-[24px] border-0 shadow-sm">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-semibold">{visit.title}</div>
                  <Badge className="bg-slate-100 text-slate-700">{visit.date}</Badge>
                </div>
                <div className="text-sm text-slate-600">{visit.summary || "요약 전"}</div>
              </CardContent>
            </Card>
          </button>
        )) : <EmptyCard text="상담 기록이 아직 없습니다." />}
      </div>
    </div>
  );

  const CalendarScreen = () => (
    <div className="p-4 space-y-4">
      <MonthCalendar selectedDate={selectedDate} schedules={schedules} onSelect={setSelectedDate} />
      <div className="grid grid-cols-3 gap-2 text-xs">
        <Legend label="예정" color="bg-sky-500" />
        <Legend label="완료" color="bg-emerald-500" />
        <Legend label="후속" color="bg-amber-500" />
      </div>
      <Card className="rounded-[28px] border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{toKoreanDate(selectedDate)}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {daySchedules.length ? daySchedules.map((item) => {
            const client = clients.find((c) => c.id === item.clientId);
            return <ScheduleCard key={item.id} item={item} client={client} onDelete={() => removeSchedule(item.id)} />;
          }) : <EmptyCard text="이 날짜에는 일정이 없습니다." />}
        </CardContent>
      </Card>
    </div>
  );

  const ClientsScreen = () => (
    <div className="p-4 space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="업체명, 담당자, 연락처 검색" className="pl-9 rounded-2xl h-12" />
      </div>
      <div className="space-y-3">
        {filteredClients.length ? filteredClients.map((client) => (
          <Card key={client.id} className="rounded-[28px] border-0 shadow-sm">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-lg font-bold">{client.company}</div>
                  <div className="text-sm text-slate-500">{client.contact}</div>
                </div>
                <Badge className="bg-slate-100 text-slate-700">{client.stage}</Badge>
              </div>
              <InfoRow icon={Phone} text={client.phone || "전화번호 없음"} />
              <InfoRow icon={Mail} text={client.email || "이메일 없음"} />
              <InfoRow icon={MapPin} text={client.address || "주소 없음"} />
              {client.memo ? <div className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-600">{client.memo}</div> : null}
              <div className="flex justify-end">
                <Button variant="outline" className="rounded-2xl text-rose-600" onClick={() => removeClient(client.id)}>
                  <Trash2 className="mr-2 h-4 w-4" />삭제
                </Button>
              </div>
            </CardContent>
          </Card>
        )) : <EmptyCard text="고객이 없습니다." />}
      </div>
    </div>
  );

  const SettingsScreen = () => (
    <div className="p-4 space-y-4">
      <SettingCard
        title="이름"
        description="홈 화면 요약에 표시됩니다."
        control={<Input value={settings.userName} onChange={(e) => setSettings((prev) => ({ ...prev, userName: e.target.value }))} className="w-32 rounded-xl h-10" />}
      />
      <SettingCard
        title="AI 서버 URL"
        description="비워두면 서버 없이 직접 메모 기반 로컬 분석을 사용합니다. 혼자 쓸 때는 비워둬도 됩니다."
        control={<Input value={settings.aiServerUrl} onChange={(e) => setSettings((prev) => ({ ...prev, aiServerUrl: e.target.value }))} placeholder="https://example.com" className="w-40 rounded-xl h-10" />}
      />
      <SettingCard
        title="고객 자동 생성"
        description="AI 분석 후 연락처가 있으면 고객을 자동 저장합니다."
        control={<Switch checked={settings.autoCreateClient} onCheckedChange={(v) => setSettings((prev) => ({ ...prev, autoCreateClient: v }))} />}
      />
      <SettingCard
        title="후속 일정 자동 생성"
        description="AI가 다음 액션을 만들면 캘린더에 자동 추가합니다."
        control={<Switch checked={settings.autoCreateSchedule} onCheckedChange={(v) => setSettings((prev) => ({ ...prev, autoCreateSchedule: v }))} />}
      />
      <SettingCard
        title="알림 표시"
        description="현재는 UI 설정값만 저장합니다."
        control={<Switch checked={settings.notifications} onCheckedChange={(v) => setSettings((prev) => ({ ...prev, notifications: v }))} />}
      />
      <Card className="rounded-[28px] border-0 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="font-semibold">데이터 백업</div>
          <div className="grid grid-cols-2 gap-3">
            <Button className="rounded-2xl" onClick={exportBackup}><Download className="mr-2 h-4 w-4" />내보내기</Button>
            <label className="inline-flex">
              <input type="file" accept="application/json" className="hidden" onChange={importBackup} />
              <span className="inline-flex items-center justify-center rounded-2xl border px-4 py-2 text-sm font-medium cursor-pointer w-full">
                <Upload className="mr-2 h-4 w-4" />불러오기
              </span>
            </label>
          </div>
        </CardContent>
      </Card>
      <Card className="rounded-[28px] border-0 shadow-sm">
        <CardContent className="p-4 space-y-2 text-sm text-slate-600 leading-6">
          <div className="font-semibold text-slate-900">혼자 쓰는 최종본 안내</div>
          <div>이 버전은 혼자 사용하기 좋게 로컬 저장 중심으로 설계되어 있습니다.</div>
          <div>AI 서버 URL을 비우면 서버 없이 직접 메모 분석으로도 사용할 수 있습니다.</div>
          <div>아이폰에서는 Safari로 열고 홈 화면에 추가하면 앱처럼 쓸 수 있습니다.</div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <>
      <ScreenShell
        title={tab === "home" ? "현장 영업 AI" : tab === "calendar" ? "캘린더" : tab === "clients" ? "고객" : "설정"}
        subtitle={tab === "home" ? "혼자 쓰는 최종본" : tab === "calendar" ? "날짜별 일정 관리" : tab === "clients" ? "고객·연락처 관리" : "백업·AI 설정"}
        tab={tab}
        setTab={setTab}
        action={tab === "calendar"
          ? <Button size="icon" className="rounded-full" onClick={() => setShowScheduleDialog(true)}><Plus className="h-4 w-4" /></Button>
          : tab === "clients"
            ? <Button size="icon" className="rounded-full" onClick={() => setShowClientDialog(true)}><Plus className="h-4 w-4" /></Button>
            : null}
      >
        {tab === "home" && <HomeScreen />}
        {tab === "calendar" && <CalendarScreen />}
        {tab === "clients" && <ClientsScreen />}
        {tab === "settings" && <SettingsScreen />}
      </ScreenShell>

      <Dialog open={showClientDialog} onOpenChange={setShowClientDialog}>
        <DialogContent className="max-w-md rounded-[28px]">
          <DialogHeader>
            <DialogTitle>고객 추가</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="업체명" value={clientForm.company} onChange={(e) => setClientForm((prev) => ({ ...prev, company: e.target.value }))} className="rounded-2xl h-12" />
            <Input placeholder="담당자명" value={clientForm.contact} onChange={(e) => setClientForm((prev) => ({ ...prev, contact: e.target.value }))} className="rounded-2xl h-12" />
            <Input placeholder="전화번호" value={clientForm.phone} onChange={(e) => setClientForm((prev) => ({ ...prev, phone: e.target.value }))} className="rounded-2xl h-12" />
            <Input placeholder="이메일" value={clientForm.email} onChange={(e) => setClientForm((prev) => ({ ...prev, email: e.target.value }))} className="rounded-2xl h-12" />
            <Input placeholder="주소" value={clientForm.address} onChange={(e) => setClientForm((prev) => ({ ...prev, address: e.target.value }))} className="rounded-2xl h-12" />
            <Textarea placeholder="메모" value={clientForm.memo} onChange={(e) => setClientForm((prev) => ({ ...prev, memo: e.target.value }))} className="rounded-2xl min-h-[90px]" />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-2xl" onClick={() => setShowClientDialog(false)}>취소</Button>
            <Button className="rounded-2xl" onClick={saveClient}><Save className="mr-2 h-4 w-4" />저장</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showScheduleDialog} onOpenChange={setShowScheduleDialog}>
        <DialogContent className="max-w-md rounded-[28px]">
          <DialogHeader>
            <DialogTitle>일정 추가</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <select value={scheduleForm.clientId} onChange={(e) => setScheduleForm((prev) => ({ ...prev, clientId: e.target.value }))} className="w-full rounded-2xl border px-3 h-12 bg-white">
              <option value="">고객 선택 안 함</option>
              {clients.map((client) => <option key={client.id} value={client.id}>{client.company}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <Input type="date" value={scheduleForm.date} onChange={(e) => setScheduleForm((prev) => ({ ...prev, date: e.target.value }))} className="rounded-2xl h-12" />
              <Input type="time" value={scheduleForm.time} onChange={(e) => setScheduleForm((prev) => ({ ...prev, time: e.target.value }))} className="rounded-2xl h-12" />
            </div>
            <Input placeholder="유형 (방문/전화/후속조치)" value={scheduleForm.type} onChange={(e) => setScheduleForm((prev) => ({ ...prev, type: e.target.value }))} className="rounded-2xl h-12" />
            <Input placeholder="요약" value={scheduleForm.summary} onChange={(e) => setScheduleForm((prev) => ({ ...prev, summary: e.target.value }))} className="rounded-2xl h-12" />
            <Input placeholder="다음 액션" value={scheduleForm.nextAction} onChange={(e) => setScheduleForm((prev) => ({ ...prev, nextAction: e.target.value }))} className="rounded-2xl h-12" />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-2xl" onClick={() => setShowScheduleDialog(false)}>취소</Button>
            <Button className="rounded-2xl" onClick={saveSchedule}><Save className="mr-2 h-4 w-4" />저장</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showVisitDialog} onOpenChange={setShowVisitDialog}>
        <DialogContent className="max-w-md rounded-[28px] p-0 overflow-hidden">
          <DialogHeader className="p-5 border-b bg-slate-50">
            <DialogTitle>{activeVisit?.title || "상담 기록"}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[80vh] overflow-auto p-4">
            <Tabs defaultValue="summary">
              <TabsList className="grid grid-cols-4 w-full rounded-2xl">
                <TabsTrigger value="summary">요약</TabsTrigger>
                <TabsTrigger value="note">메모</TabsTrigger>
                <TabsTrigger value="contact">연락처</TabsTrigger>
                <TabsTrigger value="audio">녹음</TabsTrigger>
              </TabsList>

              <TabsContent value="summary" className="mt-4 space-y-4">
                {!activeVisit?.summary ? (
                  <Card className="rounded-[24px] border-0 bg-slate-50">
                    <CardContent className="p-4 space-y-3">
                      <div className="font-semibold">상담 내용을 입력하거나 AI 분석을 실행하세요.</div>
                      <Textarea value={manualTranscript} onChange={(e) => setManualTranscript(e.target.value)} placeholder="예: 김민수 과장님이고, 가격이 중요하다고 했고 다음 주에 다시 미팅하기로 했습니다." className="rounded-2xl min-h-[140px]" />
                      <Button className="rounded-2xl w-full" onClick={analyzeVisit} disabled={analysisLoading}>
                        <Sparkles className="mr-2 h-4 w-4" />{analysisLoading ? "분석 중..." : "AI 정리 실행"}
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <>
                    <InfoPanel icon={Sparkles} title="AI 요약">{activeVisit.summary}</InfoPanel>
                    <InfoPanel icon={Briefcase} title="고객 요구사항">
                      {activeVisit.needs?.length ? activeVisit.needs.map((item, idx) => <div key={idx}>• {item}</div>) : "없음"}
                    </InfoPanel>
                    <InfoPanel icon={Bell} title="다음 액션">
                      {activeVisit.nextActions?.length ? activeVisit.nextActions.map((item, idx) => <div key={idx}>• {item}</div>) : "없음"}
                    </InfoPanel>
                  </>
                )}
              </TabsContent>

              <TabsContent value="note" className="mt-4 space-y-4">
                <InfoPanel icon={FileText} title="대화 텍스트">
                  {activeVisit?.transcript || "아직 없음"}
                </InfoPanel>
                {activeVisit?.summary ? (
                  <Button className="rounded-2xl w-full" onClick={() => setManualTranscript(activeVisit.transcript || "")}>텍스트 다시 편집</Button>
                ) : null}
              </TabsContent>

              <TabsContent value="contact" className="mt-4 space-y-4">
                <InfoPanel icon={UserRound} title="추출 연락처">
                  <div>이름: {activeVisit?.contacts?.name || ""}</div>
                  <div>직책: {activeVisit?.contacts?.role || ""}</div>
                  <div>전화: {activeVisit?.contacts?.phone || ""}</div>
                  <div>이메일: {activeVisit?.contacts?.email || ""}</div>
                </InfoPanel>
              </TabsContent>

              <TabsContent value="audio" className="mt-4 space-y-4">
                <InfoPanel icon={Mic} title="녹음 파일">
                  {activeVisit?.audioUrl ? <audio controls src={activeVisit.audioUrl} className="w-full" /> : "녹음 파일 없음"}
                </InfoPanel>
              </TabsContent>
            </Tabs>

            <div className="grid grid-cols-2 gap-3 mt-4">
              <Button variant="outline" className="rounded-2xl" onClick={() => setShowVisitDialog(false)}>
                <X className="mr-2 h-4 w-4" />닫기
              </Button>
              <Button variant="outline" className="rounded-2xl text-rose-600" onClick={() => activeVisit && removeVisit(activeVisit.id)}>
                <Trash2 className="mr-2 h-4 w-4" />삭제
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {toast ? (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-slate-900 text-white px-4 py-2 text-sm shadow-xl">
          {toast}
        </div>
      ) : null}
    </>
  );
}

function SectionTitle({ title }) {
  return <div className="text-sm font-semibold text-slate-500">{title}</div>;
}

function Legend({ label, color }) {
  return <div className="flex items-center gap-2 rounded-2xl bg-white p-2 text-xs border"><span className={`h-2 w-2 rounded-full ${color}`} />{label}</div>;
}

function StatChip({ icon: Icon, label, value, dark }) {
  return (
    <div className={`rounded-2xl p-3 ${dark ? "bg-white/10" : "bg-slate-50"}`}>
      <div className="flex items-center gap-2 text-xs opacity-80"><Icon className="h-3.5 w-3.5" />{label}</div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  );
}

function QuickButton({ icon: Icon, label, onClick }) {
  return (
    <button onClick={onClick} className="rounded-[24px] bg-white border border-slate-200 p-4 text-left shadow-sm hover:shadow transition">
      <Icon className="h-5 w-5 mb-3 text-slate-700" />
      <div className="font-semibold text-sm">{label}</div>
    </button>
  );
}

function ScheduleCard({ item, client, onDelete }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="rounded-[24px] border-0 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-slate-400">{item.time} · {item.type}</div>
              <div className="text-base font-bold">{client?.company || "고객 미지정"}</div>
              <div className="text-sm text-slate-500">{item.summary}</div>
            </div>
            <Badge className={`${statusClass[item.status] || "bg-slate-100 text-slate-700 border-slate-200"} border`}>{item.status}</Badge>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm text-slate-600">다음 액션: {item.nextAction || "-"}</div>
            <Button variant="outline" className="rounded-2xl text-rose-600" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function SettingCard({ title, description, control }) {
  return (
    <Card className="rounded-[28px] border-0 shadow-sm">
      <CardContent className="p-4 flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="font-semibold">{title}</div>
          <div className="text-sm text-slate-500 mt-1 leading-6">{description}</div>
        </div>
        <div className="shrink-0 pt-1">{control}</div>
      </CardContent>
    </Card>
  );
}

function InfoRow({ icon: Icon, text }) {
  return <div className="flex items-center gap-2 text-sm text-slate-600"><Icon className="h-4 w-4 text-slate-400" />{text}</div>;
}

function EmptyCard({ text }) {
  return <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">{text}</div>;
}

function InfoPanel({ icon: Icon, title, children }) {
  return (
    <Card className="rounded-[24px] border-0 bg-slate-50 shadow-none">
      <CardContent className="p-4 space-y-2 text-sm text-slate-700">
        <div className="flex items-center gap-2 font-semibold text-slate-900"><Icon className="h-4 w-4" />{title}</div>
        <div className="leading-6">{children}</div>
      </CardContent>
    </Card>
  );
}
