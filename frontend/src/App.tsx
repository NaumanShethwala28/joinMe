import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp, ArrowRight, Bell, CalendarDays, Check, ChevronDown, ChevronLeft,
  CircleHelp, Compass, Heart, MapPin, Menu, MessageCircle, Plus, Search, ShieldCheck,
  SlidersHorizontal, Sparkles, Star, Users, X,
} from "lucide-react";
import { io, type Socket } from "socket.io-client";
import { activityApi, authApi, getErrorMessage } from "./api";
import type { Activity, Category, ChatMessage, Gender, GenderPreference, JoinRequest, User } from "./types";

type Tab = "explore" | "plans" | "inbox" | "profile";
type Modal = "auth" | "create" | null;
type AuthMode = "login" | "signup";

const categories: { label: string; value: Category | "ALL"; icon: string }[] = [
  { label: "Everything", value: "ALL", icon: "✳" },
  { label: "Food & drink", value: "FOOD", icon: "☕" },
  { label: "Outdoors", value: "OUTDOORS", icon: "🌿" },
  { label: "Culture", value: "CULTURE", icon: "🎨" },
  { label: "Travel", value: "TRAVEL", icon: "✈️" },
  { label: "Movies", value: "MOVIE", icon: "🎬" },
  { label: "Shopping", value: "SHOPPING", icon: "🛍️" },
];

const sampleActivities: Activity[] = [
  {
    id: "sample-1", title: "Pasta, candlelight & good conversation", category: "FOOD",
    placeName: "Lilia", address: "567 Union Ave, Brooklyn, NY", city: "Brooklyn",
    startsAt: new Date(Date.now() + 2 * 86400000).toISOString(), budgetMin: 30, budgetMax: 65,
    companionsNeeded: 1, genderPreference: "ANY",
    description: "I've been wanting to try their famous mafaldini forever. Looking for someone who loves great food and even better conversation.",
    imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=85",
    host: { id: "maya", name: "Maya Chen", age: 27, city: "Brooklyn", verified: true, interests: ["Food", "Film"], avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=85" },
  },
  {
    id: "sample-2", title: "Golden hour walk by the water", category: "OUTDOORS",
    placeName: "Brooklyn Bridge Park", address: "334 Furman St, Brooklyn, NY", city: "Brooklyn",
    startsAt: new Date(Date.now() + 3 * 86400000).toISOString(), budgetMin: 0, budgetMax: 20,
    companionsNeeded: 2, genderPreference: "ANY",
    description: "A slow stroll, a little fresh air, and maybe a snack from the food trucks. Easy pace, no agenda.",
    imageUrl: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=85",
    host: { id: "leo", name: "Leo Williams", age: 29, city: "Brooklyn", verified: true, interests: ["Travel", "Music"], avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=85" },
  },
  {
    id: "sample-3", title: "A little Sunday market wandering", category: "SHOPPING",
    placeName: "Brooklyn Flea Market", address: "80 Pearl St, Brooklyn, NY", city: "Brooklyn",
    startsAt: new Date(Date.now() + 4 * 86400000).toISOString(), budgetMin: 10, budgetMax: 50,
    companionsNeeded: 1, genderPreference: "FEMALE",
    description: "Vintage treasures, good coffee, absolutely no need to buy anything. Come help me decide if that lamp is charming or ridiculous.",
    imageUrl: "https://images.unsplash.com/photo-1481437156560-320f1351f301?auto=format&fit=crop&w=1200&q=85",
    host: { id: "sophie", name: "Sophie Martin", age: 26, city: "Brooklyn", verified: true, interests: ["Design", "Coffee"], avatarUrl: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=160&q=85" },
  },
  {
    id: "sample-4", title: "Matinee & post-movie hot takes", category: "MOVIE",
    placeName: "Nitehawk Cinema", address: "136 Metropolitan Ave, Brooklyn, NY", city: "Brooklyn",
    startsAt: new Date(Date.now() + 5 * 86400000).toISOString(), budgetMin: 15, budgetMax: 35,
    companionsNeeded: 1, genderPreference: "ANY",
    description: "There's a new indie film I can't stop thinking about. Snacks are non-negotiable; spirited film opinions encouraged.",
    imageUrl: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=85",
    host: { id: "jules", name: "Jules Rivera", age: 31, city: "Brooklyn", verified: true, interests: ["Cinema", "Books"], avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=160&q=85" },
  },
];

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
}

function formatWhen(date: string) {
  const d = new Date(date);
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return { day, time };
}

function Avatar({ name, src, size = "normal", online = false }: { name: string; src?: string; size?: "normal" | "small" | "large"; online?: boolean }) {
  return (
    <span className={`avatar avatar-${size}`}>
      {src ? <img src={src} alt="" /> : initials(name)}
      {online && <i className="online-dot" />}
    </span>
  );
}

function ActivityCard({ activity, onJoin, requested, joined = false, owned = false }: { activity: Activity; onJoin: (activity: Activity) => void; requested: boolean; joined?: boolean; owned?: boolean }) {
  const when = formatWhen(activity.startsAt);
  return (
    <article className="activity-card">
      <div className="card-image-wrap">
        <img className="card-image" src={activity.imageUrl || sampleActivities[0].imageUrl} alt={activity.placeName} />
        <span className="category-tag">{categories.find((category) => category.value === activity.category)?.icon} {categories.find((category) => category.value === activity.category)?.label || "Something fun"}</span>
        <button className="save-button" aria-label="Save activity"><Heart size={17} /></button>
      </div>
      <div className="card-content">
        <div className="card-host">
          <Avatar name={activity.host.name} src={activity.host.avatarUrl} size="small" />
          <span>{activity.host.name}{activity.host.age ? `, ${activity.host.age}` : ""}</span>
          {activity.host.verified && <span className="verified-mark" title="Verified profile"><ShieldCheck size={14} /></span>}
          <span className="host-city"><MapPin size={12} /> {activity.city}</span>
        </div>
        <h3>{activity.title}</h3>
        <a className="activity-place" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activity.address)}`} target="_blank" rel="noreferrer"><MapPin size={14} /><span>{activity.placeName}</span><span className="place-dot">·</span><span>{activity.address.split(",")[0]}</span></a>
        <p className="card-description">{activity.description}</p>
        <div className="card-meta">
          <span><CalendarDays size={14} /> {when.day}, {when.time}</span>
          <span><Users size={14} /> {activity.companionsNeeded} spot{activity.companionsNeeded === 1 ? "" : "s"}</span>
          <span className="budget">${activity.budgetMin ?? 0}–${activity.budgetMax ?? "∞"}</span>
        </div>
        <div className="card-footer">
          <span className="gender-chip"><Users size={13} /> {activity.genderPreference === "ANY" ? "All welcome" : `${activity.genderPreference === "FEMALE" ? "Women" : "Men"} only`}</span>
          {owned
            ? <span className="own-plan-label"><Check size={14} /> Your plan</span>
            : <button className={`join-button ${requested || joined ? "joined" : ""}`} disabled={requested || joined} onClick={() => onJoin(activity)}>
              {requested ? <><Check size={15} /> Requested</> : joined ? <><Check size={15} /> You're going</> : <>Join them <ArrowRight size={15} /></>}
            </button>}
        </div>
      </div>
    </article>
  );
}

function JoinRequestsPanel({ requests, onRespond }: { requests: JoinRequest[]; onRespond: (request: JoinRequest, status: "ACCEPTED" | "DECLINED") => Promise<void> }) {
  const [busyId, setBusyId] = useState("");
  async function respond(request: JoinRequest, status: "ACCEPTED" | "DECLINED") {
    setBusyId(request.id);
    try {
      await onRespond(request, status);
    } finally {
      setBusyId("");
    }
  }
  if (!requests.length) return null;
  return <section className="requests-section"><div className="requests-heading"><div><span className="eyebrow">A LITTLE INTEREST</span><h2>People who want to join<span>.</span></h2></div><span className="request-count">{requests.length} new</span></div><div className="request-list">{requests.map((request) => <article className="request-card" key={request.id}><Avatar name={request.user.name} src={request.user.avatarUrl} /><div className="request-person"><b>{request.user.name}{request.user.age ? `, ${request.user.age}` : ""} {request.user.verified && <ShieldCheck size={13} />}</b><span>{request.user.city} · {request.message || "Would love to join your plan."}</span></div><div className="request-actions"><button disabled={busyId === request.id} className="decline-button" onClick={() => respond(request, "DECLINED")}>Not this time</button><button disabled={busyId === request.id} className="accept-button" onClick={() => respond(request, "ACCEPTED")}><Check size={14} /> Say yes</button></div></article>)}</div></section>;
}

function ChatWorkspace({ activities, selectedId, messages, currentUserId, draft, onSelect, onDraft, onSend }: {
  activities: Activity[];
  selectedId: string;
  messages: ChatMessage[];
  currentUserId: string;
  draft: string;
  onSelect: (activityId: string) => void;
  onDraft: (value: string) => void;
  onSend: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const selected = activities.find((activity) => activity.id === selectedId);
  const counterpart = selected?.host.id === currentUserId ? selected.requests?.[0]?.user || selected.host : selected?.host;
  return <div className="chat-workspace"><aside className="chat-list"><div className="chat-list-title"><b>Your conversations</b><span>{activities.length}</span></div>{activities.map((activity) => { const person = activity.host.id === currentUserId ? activity.requests?.[0]?.user || activity.host : activity.host; return <button key={activity.id} className={`chat-list-item ${selectedId === activity.id ? "selected" : ""}`} onClick={() => onSelect(activity.id)}><Avatar name={person.name} src={person.avatarUrl} /><span><b>{person.name}</b><small>{activity.title}</small></span><ChevronDown size={14} /></button>; })}</aside>{selected && counterpart ? <section className="chat-thread"><header><Avatar name={counterpart.name} src={counterpart.avatarUrl} /><span><b>{counterpart.name}</b><small><ShieldCheck size={12} /> Your plan is confirmed</small></span><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selected.address)}`} target="_blank" rel="noreferrer"><MapPin size={14} /> Meet-up spot</a></header><div className="chat-plan-banner"><CalendarDays size={16} /><span><b>{selected.title}</b><small>{formatWhen(selected.startsAt).day} · {selected.placeName}</small></span></div><div className="chat-messages">{messages.length ? messages.map((message) => <div key={message.id} className={`message-row ${message.sender.id === currentUserId ? "mine" : ""}`}>{message.sender.id !== currentUserId && <Avatar name={message.sender.name} src={message.sender.avatarUrl} size="small" />}<div><div className="message-bubble">{message.content}</div><small>{new Date(message.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</small></div></div>) : <div className="chat-empty"><span>✳</span><b>A plan this good deserves a little hello.</b><small>Say hi and make the details your own.</small></div>}</div><form className="chat-compose" onSubmit={onSend}><input value={draft} onChange={(event) => onDraft(event.target.value)} placeholder="Write a little something..." maxLength={2000} /><button className="primary-button" disabled={!draft.trim()} aria-label="Send message"><ArrowRight size={17} /></button></form></section> : <div className="chat-no-selection"><MessageCircle size={28} /><b>Your next conversation is one plan away.</b><span>When your request is accepted, your chat will show up here.</span></div>}</div>;
}

function AuthModal({ onClose, onAuthed }: { onClose: () => void; onAuthed: (user: User, token: string) => void }) {
  const [mode, setMode] = useState<AuthMode>("signup");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    try {
      const result = mode === "login"
        ? await authApi.login(email, password)
        : await authApi.register({
          email, password, name: String(form.get("name")), city: String(form.get("city")),
          age: Number(form.get("age")), gender: form.get("gender") as Gender,
          genderPreference: form.get("genderPreference") as GenderPreference,
          avatarUrl: String(form.get("avatarUrl") || "").trim() || undefined,
          bio: String(form.get("bio") || "").trim() || undefined,
          interests: String(form.get("interests") || "").split(",").map((interest) => interest.trim()).filter(Boolean).slice(0, 20),
        });
      onAuthed(result.user, result.token);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal auth-modal">
        <button className="modal-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <div className="auth-illustration"><div className="auth-sun">✳</div><div className="auth-avatars"><Avatar name="Maya Chen" src={sampleActivities[0].host.avatarUrl} /><Avatar name="Leo Williams" src={sampleActivities[1].host.avatarUrl} /></div><p>Good things are better<br />when we share them.</p></div>
        <div className="auth-form-wrap">
          <span className="eyebrow">{mode === "signup" ? "YOUR NEXT YES STARTS HERE" : "WELCOME BACK"}</span>
          <h2>{mode === "signup" ? "Find your people." : "Good to see you."}</h2>
          <p className="form-subtitle">{mode === "signup" ? "A little company makes everything better." : "Pick up right where you left off."}</p>
          <form onSubmit={submit} className="form-stack">
            {mode === "signup" && <>
              <label>Your name<input name="name" placeholder="How should we call you?" required minLength={2} /></label>
              <div className="input-row">
                <label>Age<input name="age" type="number" placeholder="25" min="18" max="120" required /></label>
                <label>Your city<input name="city" placeholder="Brooklyn" required /></label>
              </div>
              <div className="input-row">
                <label>I'm a<select name="gender" defaultValue="FEMALE"><option value="FEMALE">Woman</option><option value="MALE">Man</option><option value="OTHER">Other</option></select></label>
                <label>I'd like to meet<select name="genderPreference" defaultValue="ANY"><option value="ANY">Anyone</option><option value="FEMALE">Women</option><option value="MALE">Men</option></select></label>
              </div>
              <label>Profile photo URL <span className="optional-label">optional</span><input name="avatarUrl" type="url" placeholder="https://..." /></label>
              <label>A little about you <span className="optional-label">optional</span><textarea name="bio" rows={2} maxLength={500} placeholder="What do you love doing?" /></label>
              <label>Things you're into <span className="optional-label">optional</span><input name="interests" placeholder="Coffee, live music, hiking" /></label>
            </>}
            <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
            <label>Password<input name="password" type="password" placeholder="At least 8 characters" minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} required /></label>
            {error && <p className="form-error">{error}</p>}
            <button type="submit" className="primary-button full-button" disabled={busy}>{busy ? "One sec..." : mode === "signup" ? "Create your account" : "Log in"} <ArrowRight size={16} /></button>
          </form>
          <p className="switch-auth">{mode === "signup" ? "Already found us?" : "New around here?"} <button onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); }}>{mode === "signup" ? "Log in" : "Create an account"}</button></p>
          <p className="auth-legal"><ShieldCheck size={13} /> Your details stay private. Always.</p>
        </div>
      </section>
    </div>
  );
}

function CreateModal({ onClose, onCreate }: { onClose: () => void; onCreate: (activity: Activity) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const startsAt = `${form.get("date")}T${form.get("time")}:00`;
    try {
      const activity = await activityApi.create({
        title: String(form.get("title")), category: form.get("category"), placeName: String(form.get("placeName")),
        address: String(form.get("address")), city: String(form.get("city")), startsAt,
        budgetMin: form.get("budgetMin") ? Number(form.get("budgetMin")) : undefined,
        budgetMax: form.get("budgetMax") ? Number(form.get("budgetMax")) : undefined,
        companionsNeeded: Number(form.get("companionsNeeded")), genderPreference: form.get("genderPreference"),
        description: String(form.get("description")),
      });
      onCreate(activity);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal create-modal">
        <button className="modal-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <span className="eyebrow">MAKE A LITTLE PLAN</span><h2>Put it out there.</h2><p className="form-subtitle">The best plans start with an open invitation.</p>
        <form className="form-stack create-form" onSubmit={submit}>
          <label>Give your plan a name<input name="title" placeholder="A cozy dinner at that new spot..." required minLength={4} /></label>
          <div className="input-row"><label>Activity<select name="category" defaultValue="FOOD">{categories.slice(1).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label>Who can join?<select name="genderPreference" defaultValue="ANY"><option value="ANY">Anyone</option><option value="FEMALE">Women</option><option value="MALE">Men</option></select></label></div>
          <div className="input-row"><label>Place<input name="placeName" placeholder="Restaurant, park, venue..." required /></label><label>City<input name="city" placeholder="Brooklyn" required /></label></div>
          <label>Address<input name="address" placeholder="Street address or neighborhood" required /></label>
          <div className="input-row"><label>Date<input name="date" type="date" min={new Date().toISOString().slice(0, 10)} required /></label><label>Time<input name="time" type="time" required /></label></div>
          <div className="input-row"><label>Budget from ($)<input name="budgetMin" type="number" min="0" placeholder="0" /></label><label>Budget up to ($)<input name="budgetMax" type="number" min="0" placeholder="Optional" /></label></div>
          <label>How many people are you looking for?<input name="companionsNeeded" type="number" min="1" max="10" defaultValue="1" required /></label>
          <label>A few more details<textarea name="description" rows={3} placeholder="What are you looking forward to? What should your companion know?" required /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button full-button" disabled={busy}>{busy ? "Sharing your plan..." : "Share your plan"} <ArrowRight size={16} /></button>
        </form>
      </section>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>("explore");
  const [activities, setActivities] = useState<Activity[]>(sampleActivities);
  const [user, setUser] = useState<User | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "ALL">("ALL");
  const [genderFilter, setGenderFilter] = useState<GenderPreference | "ALL">("ALL");
  const [sortBy, setSortBy] = useState<"soonest" | "budget">("soonest");
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [budgetLimit, setBudgetLimit] = useState("");
  const [startsAfterFilter, setStartsAfterFilter] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [requests, setRequests] = useState<string[]>([]);
  const [myPlans, setMyPlans] = useState<Activity[]>([]);
  const [pendingJoinRequests, setPendingJoinRequests] = useState<JoinRequest[]>([]);
  const [chatActivities, setChatActivities] = useState<Activity[]>([]);
  const [selectedChatId, setSelectedChatId] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [messageDraft, setMessageDraft] = useState("");
  const socketRef = useRef<Socket | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }, []);

  useEffect(() => {
    activityApi.list().then((items) => { if (items.length) setActivities(items); }).catch(() => undefined);
    const token = localStorage.getItem("together-token");
    if (token) authApi.me().then(setUser).catch(() => localStorage.removeItem("together-token"));
  }, []);

  useEffect(() => {
    if (user && tab === "plans") {
      Promise.all([activityApi.myHosted(), activityApi.myRequests()])
        .then(async ([hosted, joined]) => {
          setMyPlans([...hosted, ...joined]);
          const pending = await Promise.all(hosted.map((activity) => activityApi.getRequests(activity.id)));
          setPendingJoinRequests(pending.flat().filter((joinRequest) => joinRequest.status === "PENDING"));
        })
        .catch(() => undefined);
    }
  }, [user, tab]);

  useEffect(() => {
    if (!user || tab !== "inbox") return;
    Promise.all([activityApi.myHosted(), activityApi.myRequests()])
      .then(async ([hosted, joined]) => {
        const acceptedHosted = await Promise.all(hosted.filter((activity) => activity.requests?.some((request) => request.status === "ACCEPTED"))
          .map(async (activity) => ({ ...activity, requests: await activityApi.getRequests(activity.id) })));
        const acceptedJoined = joined.filter((activity) => activity.joinRequestStatus === "ACCEPTED");
        const conversations = [...acceptedHosted, ...acceptedJoined].filter((activity, index, list) => list.findIndex((item) => item.id === activity.id) === index);
        setChatActivities(conversations);
        setSelectedChatId((current) => conversations.some((activity) => activity.id === current) ? current : conversations[0]?.id || "");
      })
      .catch(() => showToast("Couldn't load your conversations. Please try again."));
  }, [user, tab, showToast]);

  useEffect(() => {
    if (!user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }
    const apiOrigin = new URL(import.meta.env.VITE_API_URL || "http://localhost:4000/api").origin;
    const socket = io(apiOrigin, { auth: { token: localStorage.getItem("together-token") } });
    socketRef.current = socket;
    socket.on("notification", (notification: { message: string }) => showToast(notification.message));
    socket.on("connect_error", () => showToast("Live updates are temporarily unavailable."));
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, showToast]);

  useEffect(() => {
    if (tab !== "inbox" || !selectedChatId) return;
    setChatMessages([]);
    activityApi.getMessages(selectedChatId)
      .then(setChatMessages)
      .catch((error) => showToast(getErrorMessage(error)));
    const socket = socketRef.current;
    if (!socket) return;
    const onMessage = (message: ChatMessage) => {
      if (message.id) setChatMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
    };
    socket.on("message", onMessage);
    socket.emit("join_activity", selectedChatId, (result: { ok: boolean; error?: string }) => {
      if (!result.ok && result.error) showToast(result.error);
    });
    return () => { socket.off("message", onMessage); };
  }, [tab, selectedChatId, showToast]);

  const filtered = useMemo(() => activities.filter((activity) => {
    const search = query.trim().toLowerCase();
    const matchesText = !search || [activity.title, activity.placeName, activity.city, activity.address, activity.description, activity.host.name].some((text) => text.toLowerCase().includes(search));
    const matchesCategory = category === "ALL" || activity.category === category;
    const matchesGender = genderFilter === "ALL" || activity.genderPreference === "ANY" || activity.genderPreference === genderFilter;
    const matchesBudget = !budgetLimit || (activity.budgetMin ?? 0) <= Number(budgetLimit);
    const matchesDateTime = !startsAfterFilter || new Date(activity.startsAt).getTime() >= new Date(startsAfterFilter).getTime();
    return matchesText && matchesCategory && matchesGender && matchesBudget && matchesDateTime && new Date(activity.startsAt).getTime() > Date.now();
  }).sort((a, b) => sortBy === "soonest" ? new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime() : (a.budgetMax ?? 9999) - (b.budgetMax ?? 9999)), [activities, budgetLimit, category, genderFilter, query, sortBy, startsAfterFilter]);

  function onAuthed(nextUser: User, token: string) {
    localStorage.setItem("together-token", token);
    setUser(nextUser);
    setModal(null);
    showToast(`Welcome${nextUser.name ? `, ${nextUser.name.split(" ")[0]}` : ""}! You're in.`);
  }

  async function handleJoin(activity: Activity) {
    if (!user) { setModal("auth"); return; }
    try {
      await activityApi.requestToJoin(activity.id);
      setRequests((current) => [...current, activity.id]);
      showToast("Request sent! We'll let you know when they reply.");
    } catch (error) {
      showToast(getErrorMessage(error));
    }
  }

  async function handleRequestResponse(joinRequest: JoinRequest, status: "ACCEPTED" | "DECLINED") {
    try {
      await activityApi.respondToRequest(joinRequest.id, status);
      setPendingJoinRequests((current) => current.filter((request) => request.id !== joinRequest.id));
      showToast(status === "ACCEPTED" ? `${joinRequest.user.name} is in! You can chat now.` : "Request declined.");
    } catch (error) {
      showToast(getErrorMessage(error));
    }
  }

  async function handleSendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = messageDraft.trim();
    if (!content || !selectedChatId) return;
    setMessageDraft("");
    try {
      const message = await activityApi.sendMessage(selectedChatId, content);
      setChatMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
    } catch (error) {
      setMessageDraft(content);
      showToast(getErrorMessage(error));
    }
  }

  function handleCreate(activity: Activity) {
    setActivities((current) => [activity, ...current]);
    setModal(null);
    setTab("plans");
    showToast("Your plan is live. Let the good times find you.");
  }

  function signOut() {
    localStorage.removeItem("together-token");
    setUser(null);
    setTab("explore");
    showToast("You've been signed out.");
  }

  const navItems: { key: Tab; label: string; icon: typeof Compass }[] = [
    { key: "explore", label: "Explore", icon: Compass },
    { key: "plans", label: "My plans", icon: CalendarDays },
    { key: "inbox", label: "Inbox", icon: MessageCircle },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <a href="#" className="brand" onClick={(event) => { event.preventDefault(); setTab("explore"); }}><span className="brand-mark">t</span><span>together<span className="brand-period">.</span></span></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.map(({ key, label, icon: Icon }) => <button key={key} className={`nav-link ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}><Icon size={17} />{label}{key === "inbox" && user && <i className="nav-notification" />}</button>)}
        </nav>
        <div className="top-actions">
          <button className="icon-button notification-button" aria-label="Notifications" onClick={() => showToast(user ? "You're all caught up!" : "Sign in to see your notifications.")}><Bell size={19} /><i /></button>
          {user ? <button className="user-menu" onClick={() => setTab("profile")}><Avatar name={user.name} src={user.avatarUrl} size="small" /><span>{user.name.split(" ")[0]}</span><ChevronDown size={14} /></button> : <button className="login-button" onClick={() => setModal("auth")}>Log in</button>}
          <button className="primary-button top-create" onClick={() => user ? setModal("create") : setModal("auth")}><Plus size={16} /> Make a plan</button>
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X size={21} /> : <Menu size={21} />}</button>
        </div>
      </header>
      <div className={`mobile-nav ${menuOpen ? "show" : ""}`}>{navItems.map(({ key, label, icon: Icon }) => <button key={key} onClick={() => { setTab(key); setMenuOpen(false); }}><Icon size={17} />{label}</button>)}</div>

      <main>
        {tab === "explore" && <>
          <section className="hero">
            <div className="hero-copy">
              <span className="hero-kicker"><Sparkles size={14} /> YOUR PEOPLE ARE OUT THERE</span>
              <h1>Good things are<br />better <span>together.</span></h1>
              <p>That dinner you've been putting off. The little trip on your list. Find someone who wants to go, too.</p>
              <div className="hero-proof"><div className="proof-avatars"><Avatar name="Maya" src={sampleActivities[0].host.avatarUrl} size="small" /><Avatar name="Leo" src={sampleActivities[1].host.avatarUrl} size="small" /><Avatar name="Sophie" src={sampleActivities[2].host.avatarUrl} size="small" /></div><span><b>2,400+</b> plans made this week</span><span className="proof-stars"><Star size={13} fill="currentColor" /> 4.9</span></div>
            </div>
            <div className="hero-art">
              <div className="hero-photo photo-large"><img src="https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=1000&q=85" alt="Friends sharing a meal" /></div>
              <div className="hero-photo photo-small"><img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=500&q=85" alt="A warmly lit restaurant" /></div>
              <div className="floating-note"><span className="note-icon">✳</span><span><b>One little yes</b><small>can change your whole day</small></span></div>
              <span className="art-sparkle sparkle-one">✳</span><span className="art-sparkle sparkle-two">✴</span>
            </div>
          </section>

          <section className="discovery-section">
            <div className="section-heading">
              <div><span className="eyebrow">A GOOD PLACE TO START</span><h2>Plans worth saying yes to<span>.</span></h2><p>Real people, real plans, right around the corner.</p></div>
              <button className="text-button" onClick={() => { setQuery(""); setCategory("ALL"); }}>See all plans <ArrowRight size={15} /></button>
            </div>
            <div className="search-bar">
              <div className="search-input-wrap"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “ramen”, “weekend trip”, or a neighborhood" /><span className="search-shortcut">⌘ K</span></div>
              <div className="search-divider" />
              <button className="location-select" onClick={() => setQuery((value) => value || "Brooklyn")}><MapPin size={17} /><span>Brooklyn, NY</span><ChevronDown size={15} /></button>
              <button className="search-submit" aria-label="Search"><ArrowRight size={19} /></button>
            </div>
            <div className="browse-toolbar">
              <div className="category-list">{categories.map((item) => <button key={item.value} className={`category-filter ${category === item.value ? "selected" : ""}`} onClick={() => setCategory(item.value)}><span>{item.icon}</span>{item.label}</button>)}</div>
              <div className="filter-actions">
                <label className="gender-filter"><Users size={15} /><select aria-label="Filter by gender" value={genderFilter} onChange={(event) => setGenderFilter(event.target.value as GenderPreference | "ALL")}><option value="ALL">Everyone</option><option value="FEMALE">Women</option><option value="MALE">Men</option></select><ChevronDown size={13} /></label>
                <button className="sort-filter" onClick={() => setSortBy(sortBy === "soonest" ? "budget" : "soonest")}><ArrowDownUp size={15} /><span>{sortBy === "soonest" ? "Soonest" : "Budget"}</span></button>
                <button className={`filter-button ${filterMenuOpen ? "filter-active" : ""}`} onClick={() => setFilterMenuOpen((open) => !open)}><SlidersHorizontal size={16} /><span>Filters</span>{(budgetLimit || startsAfterFilter) && <i />}</button>
              </div>
            </div>
            {filterMenuOpen && <div className="filter-popover"><label>My budget is up to ($)<input type="number" min="0" value={budgetLimit} onChange={(event) => setBudgetLimit(event.target.value)} placeholder="Any budget" /></label><label>Available after<input type="datetime-local" value={startsAfterFilter} onChange={(event) => setStartsAfterFilter(event.target.value)} /></label><button onClick={() => { setBudgetLimit(""); setStartsAfterFilter(""); }}>Clear filters</button></div>}

            <div className="results-caption"><span><b>{filtered.length} plans</b> you might love</span><span className="caption-location"><MapPin size={13} /> Near Brooklyn, NY</span></div>
            {filtered.length ? <div className="activity-grid">{filtered.map((activity) => <ActivityCard key={activity.id} activity={activity} onJoin={handleJoin} requested={requests.includes(activity.id)} owned={activity.host.id === user?.id} />)}</div> : <div className="empty-state"><span>✳</span><h3>No plans found (yet).</h3><p>Try a different search or be the first to make one.</p><button className="primary-button" onClick={() => user ? setModal("create") : setModal("auth")}><Plus size={16} /> Make a plan</button></div>}
            <div className="browse-more"><span>Good plans have a way of finding their people.</span><button className="outline-button" onClick={() => showToast("You're all caught up on nearby plans.")}>That's all for now <Check size={15} /></button></div>
          </section>
          <section className="safety-strip"><span className="safety-icon"><ShieldCheck size={20} /></span><span><b>Good company starts with feeling safe.</b><small>Verified profiles, thoughtful guidelines, and your comfort always comes first.</small></span><button onClick={() => showToast("Our community guidelines are coming soon.")}>Our safety promise <ArrowRight size={15} /></button></section>
        </>}

        {tab === "plans" && <section className="inner-page"><button className="back-link" onClick={() => setTab("explore")}><ChevronLeft size={16} /> Back to exploring</button><span className="eyebrow">YOUR LITTLE ADVENTURES</span><h1>My plans<span>.</span></h1><p className="inner-subtitle">All the good things you've got coming up.</p>{!user ? <div className="center-empty"><span className="empty-illustration">✳</span><h3>Your next favorite memory starts here.</h3><p>Log in to see your plans, or find something new to say yes to.</p><button className="primary-button" onClick={() => setModal("auth")}>Log in to see my plans <ArrowRight size={16} /></button></div> : <>{pendingJoinRequests.length > 0 && <JoinRequestsPanel requests={pendingJoinRequests} onRespond={handleRequestResponse} />}{myPlans.length === 0 ? <div className="center-empty"><span className="empty-illustration">✳</span><h3>Nothing on the calendar just yet.</h3><p>Host a plan or join someone else's. Your next story is out there.</p><button className="primary-button" onClick={() => setTab("explore")}>Find a plan <ArrowRight size={16} /></button></div> : <div className="plans-list">{myPlans.map((plan) => <ActivityCard key={plan.id} activity={plan} onJoin={handleJoin} requested={plan.joinRequestStatus === "PENDING"} joined={plan.joinRequestStatus === "ACCEPTED"} owned={plan.host.id === user.id} />)}</div>}</>}</section>}

        {tab === "inbox" && <section className="inner-page inbox-page"><button className="back-link" onClick={() => setTab("explore")}><ChevronLeft size={16} /> Back to exploring</button><span className="eyebrow">GOOD CONVERSATIONS START HERE</span><h1>Your inbox<span>.</span></h1><p className="inner-subtitle">Get to know your people before you meet.</p>{!user ? <div className="center-empty"><span className="empty-illustration"><MessageCircle size={34} /></span><h3>Your next conversation is one plan away.</h3><p>Log in to chat with your companions and manage requests.</p><button className="primary-button" onClick={() => setModal("auth")}>Log in to your inbox <ArrowRight size={16} /></button></div> : <ChatWorkspace activities={chatActivities} selectedId={selectedChatId} messages={chatMessages} currentUserId={user.id} draft={messageDraft} onSelect={setSelectedChatId} onDraft={setMessageDraft} onSend={handleSendMessage} />}</section>}

        {tab === "profile" && <section className="inner-page"><button className="back-link" onClick={() => setTab("explore")}><ChevronLeft size={16} /> Back to exploring</button><span className="eyebrow">A LITTLE ABOUT YOU</span><h1>Your profile<span>.</span></h1>{user ? <div className="profile-card"><Avatar name={user.name} src={user.avatarUrl} size="large" /><div><h2>{user.name} {user.verified && <ShieldCheck className="verified-mark" size={18} />}</h2><p>{user.age ? `${user.age} · ` : ""}{user.city}</p><p>{user.bio || "A new face in the Together community."}</p><div className="interest-list">{(user.interests || []).map((interest) => <span key={interest}>{interest}</span>)}</div><button className="outline-button" onClick={signOut}>Log out</button></div></div> : <div className="center-empty"><Avatar name="You" size="large" /><h3>Your story deserves a profile.</h3><p>Introduce yourself to people who might become your new favorite company.</p><button className="primary-button" onClick={() => setModal("auth")}>Create your profile <ArrowRight size={16} /></button></div>}</section>}
      </main>

      <footer className="footer"><a href="#" className="brand footer-brand" onClick={(event) => { event.preventDefault(); setTab("explore"); }}><span className="brand-mark">t</span><span>together<span className="brand-period">.</span></span></a><span>Less alone. More life.</span><div><button onClick={() => showToast("Community guidelines are coming soon.")}>Community</button><button onClick={() => showToast("Our safety guide is coming soon.")}><CircleHelp size={14} /> Safety & help</button><span>© 2025 Together</span></div></footer>
      {modal === "auth" && <AuthModal onClose={() => setModal(null)} onAuthed={onAuthed} />}
      {modal === "create" && <CreateModal onClose={() => setModal(null)} onCreate={handleCreate} />}
      {toast && <div className="toast"><span className="toast-check"><Check size={15} /></span>{toast}<button onClick={() => setToast("")} aria-label="Dismiss"><X size={15} /></button></div>}
      <div className="mobile-bottom-nav">{navItems.map(({ key, label, icon: Icon }) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}><Icon size={19} /><span>{label}</span></button>)}</div>
    </div>
  );
}
