import { useState, useMemo, memo, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useFriends } from "../../contexts/FriendsContext";
import { avatarGradient } from "../../utils/avatarColor";
import { NxIcons } from "../nx/NxIcons";
import api from "../../api/axios";

interface Friend {
  id: number;
  username: string;
  display_name?: string;
  status: "online" | "offline" | "away";
  note?: string;
  custom_name?: string;
  avatar?: string;
}

// ── tiny avatar (same anatomy as Dialogs) ──────────────────────
function FriendAvatar({ name, avatar, size = 48, statusDot }: { name: string; avatar?: string; size?: number; statusDot?: boolean }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {avatar ? (
        <img src={avatar} alt="" style={{ width: size, height: size, borderRadius: size * 0.375, objectFit: "cover" }} />
      ) : (
        <div
          style={{ width: size, height: size, borderRadius: size * 0.375, background: avatarGradient(name), display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.4, fontWeight: 700, color: "#fff" }}
        >
          {name.trim().charAt(0).toUpperCase()}
        </div>
      )}
      {statusDot && (
        <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-[#3ba55c] border-[3px] border-[#0e0e11] rounded-full" />
      )}
    </div>
  );
}

// ── tab pill ────────────────────────────────────────────────────
type Tab = "all" | "online" | "in" | "out";
function TabPill({ id, label, count, active, onClick }: { id: Tab; label: string; count?: number; active: boolean; onClick: (t: Tab) => void }) {
  return (
    <button
      onClick={() => onClick(id)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors whitespace-nowrap border ${
        active
          ? "bg-white/10 border-white/10 text-white"
          : "bg-transparent border-transparent text-[#8a8e94] hover:text-white hover:bg-white/5"
      }`}
    >
      {id === "online" && <span className="w-1.5 h-1.5 rounded-full bg-[#3ba55c]" />}
      {label}
      {count !== undefined && count > 0 && (
        <span className={`text-[11px] px-1.5 rounded-full font-bold min-w-[16px] text-center ${active ? "bg-[#5865f2] text-white" : "text-[#666]"}`}>
          {count}
        </span>
      )}
    </button>
  );
}

// ── online bar (left column) ────────────────────────────────────
function OnlineBar({ friends, onPick }: { friends: Friend[]; onPick: (id: number) => void }) {
  return (
    <div className="w-16 h-full flex-shrink-0 flex flex-col items-center gap-2.5 py-4 bg-[#111111]/60 backdrop-blur-2xl border border-white/5 rounded-[28px] shadow-2xl overflow-hidden">
      <span className="text-[9px] text-[#555] uppercase tracking-widest font-bold">Online</span>
      <div className="flex-1 w-full overflow-y-auto flex flex-col items-center gap-2.5 px-1 py-1 custom-scrollbar">
        {friends.map((f) => (
          <button key={f.id} title={f.custom_name || f.display_name || f.username} onClick={() => onPick(f.id)}
            className="p-0 bg-transparent border-0 cursor-pointer hover:scale-110 transition-transform">
            <FriendAvatar name={f.custom_name || f.display_name || f.username || "?"} avatar={f.avatar} size={42} statusDot />
          </button>
        ))}
        {friends.length === 0 && <span className="text-[11px] text-[#444] mt-2">—</span>}
      </div>
    </div>
  );
}

// ── friends list panel (middle column) ─────────────────────────
interface FriendsListProps {
  friends: Friend[];
  tab: Tab;
  setTab: (t: Tab) => void;
  selected: number | null;
  onPick: (id: number) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onClearSelected: () => void;
}

function FriendsList({ friends, tab, setTab, selected, onPick, searchQuery, setSearchQuery, onClearSelected }: FriendsListProps) {
  const onlineCount = friends.filter(f => f.status !== "offline").length;
  const visible = tab === "online" ? friends.filter(f => f.status !== "offline") : friends;

  return (
    <div className="relative flex flex-col h-full w-[360px] flex-shrink-0 bg-[#111111]/60 backdrop-blur-2xl border border-white/5 rounded-[32px] overflow-hidden shadow-2xl">
      {/* header */}
      <div className="p-5 pb-0">
        <div className="flex justify-between items-center mb-4 px-1">
          <h1 className="text-2xl font-bold text-white tracking-tight">Друзья</h1>
          <button className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-[#8a8e94]">
            <NxIcons.filter size={15} />
          </button>
        </div>

        {/* search */}
        <div className="relative group mb-2">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8a8e94] group-focus-within:text-white transition-colors">
            <NxIcons.search size={16} />
          </span>
          <input
            type="text"
            placeholder="Поиск друзей"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#000000]/20 hover:bg-[#000000]/30 focus:bg-[#000000]/40 text-white pl-11 pr-4 py-3.5 rounded-2xl outline-none border border-transparent focus:border-white/5 transition-all placeholder-[#555] text-[15px] font-medium"
          />
        </div>

        {/* tabs */}
        <div className="flex items-center gap-1 mb-1 overflow-x-auto pb-1">
          <TabPill id="all"    label="Все"     count={friends.length} active={tab === "all"}    onClick={setTab} />
          <TabPill id="online" label="Онлайн"  count={onlineCount}    active={tab === "online"} onClick={setTab} />
          <TabPill id="in"     label="Заявки"                         active={tab === "in"}     onClick={setTab} />
          <TabPill id="out"    label="Запросы"                        active={tab === "out"}    onClick={setTab} />
        </div>
      </div>

      {/* list */}
      <div className="flex-1 overflow-y-auto px-3 py-2 custom-scrollbar space-y-1">
        {(tab === "all" || tab === "online") && visible.map((f) => {
          const name = f.custom_name || f.display_name || f.username;
          const sub = f.status === "online" ? "Сейчас в сети" : f.status === "away" ? "Отошёл" : f.note || "Не в сети";
          const isSelected = selected === f.id;
          return (
            <div
              key={f.id}
              onClick={() => onPick(f.id)}
              className={`group relative p-3 rounded-[20px] flex items-center gap-4 cursor-pointer transition-all duration-200 border ${
                isSelected ? "bg-white/10 border-white/10 shadow-lg" : "bg-transparent border-transparent hover:bg-white/5 hover:border-white/5"
              }`}
            >
              {isSelected && <div className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 bg-[#5865f2] rounded-r-full shadow-[0_0_10px_#5865f2]" />}
              <FriendAvatar name={name} avatar={f.avatar} size={48} statusDot={f.status === "online"} />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-0.5">
                  <span className={`font-semibold truncate text-[15px] ${isSelected ? "text-white" : "text-[#e0e0e0]"}`}>{name}</span>
                  {f.status === "online" && <span className="text-[10px] text-[#3ba55c] bg-[#3ba55c]/10 px-1.5 py-0.5 rounded font-bold">ON</span>}
                </div>
                <p className={`text-[13px] truncate transition-colors ${isSelected ? "text-white/60" : "text-[#777] group-hover:text-[#999]"}`}>{sub}</p>
              </div>
            </div>
          );
        })}

        {(tab === "all" || tab === "online") && visible.length === 0 && (
          <div className="text-center py-20 text-[#555]">
            <NxIcons.users size={32} />
            <p className="mt-2">{searchQuery ? "Никого не найдено" : "Список пуст"}</p>
          </div>
        )}

        {(tab === "in" || tab === "out") && (
          <div className="text-center py-20 text-[#555]">
            <i className={`bx ${tab === "in" ? "bx-user-plus" : "bx-send"} text-4xl opacity-40`} />
            <p className="mt-2 text-sm">{tab === "in" ? "Входящих заявок нет" : "Исходящих запросов нет"}</p>
          </div>
        )}
      </div>

      {/* FAB */}
      <div className="absolute right-5 bottom-5">
        <button
          onClick={onClearSelected}
          title="Добавить друга"
          className="w-12 h-12 rounded-full bg-[#5865f2] hover:bg-[#4752c4] text-white shadow-xl flex items-center justify-center transition-colors"
        >
          <NxIcons.plus size={22} />
        </button>
      </div>
    </div>
  );
}

// ── add friend form ─────────────────────────────────────────────
function AddFriendBlock() {
  const [username, setUsername] = useState("");
  const [sending, setSending] = useState(false);
  const { addToFavorites } = useFriends();

  const send = async () => {
    if (!username.trim()) return;
    setSending(true);
    try { await addToFavorites(username.trim()); setUsername(""); }
    catch {}
    finally { setSending(false); }
  };

  return (
    <div className="bg-white/[0.03] border border-white/5 rounded-[20px] p-5 mb-6">
      <div className="flex items-center gap-2.5 mb-4">
        <NxIcons.user size={18} color="#8a8e94" />
        <h3 className="text-white font-semibold text-base m-0">Добавить по имени</h3>
      </div>
      <div className="flex gap-2 bg-[#000000]/30 border border-white/10 rounded-2xl p-1.5 items-center">
        <span className="pl-3 text-[#555] text-sm">@</span>
        <input
          placeholder="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void send()}
          className="flex-1 bg-transparent border-0 outline-none text-white text-[14px] py-2 placeholder-[#555]"
        />
        <button
          onClick={() => void send()}
          disabled={sending || !username.trim()}
          className="px-4 py-2 bg-[#5865f2] hover:bg-[#4752c4] disabled:opacity-40 text-white text-[13px] font-semibold rounded-xl transition-colors"
        >
          {sending ? "..." : "Отправить"}
        </button>
      </div>
    </div>
  );
}

// ── friend detail (right panel) ─────────────────────────────────
interface FriendDetailProps {
  friend: Friend | null;
  isInFriends: boolean;
  onRemove: () => void;
  onAdd: () => void;
  onClose: () => void;
}

function DetailHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3.5 px-[22px] py-4 border-b border-white/[0.06] flex-shrink-0">
      {children}
    </div>
  );
}

function FriendDetail({ friend, isInFriends, onRemove, onAdd, onClose }: FriendDetailProps) {
  const navigate = useNavigate();
  const [noteText, setNoteText] = useState(friend?.note || "");
  const [noteEditing, setNoteEditing] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);

  // sync note when friend changes
  useState(() => { setNoteText(friend?.note || ""); });

  const saveNote = async () => {
    if (!friend) return;
    setNoteSaving(true);
    try { await api.patch(`/friends/${friend.id}/note`, { note: noteText }); } catch {}
    finally { setNoteSaving(false); setNoteEditing(false); }
  };

  const name = friend?.custom_name || friend?.display_name || friend?.username || "?";

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#111111]/60 backdrop-blur-2xl border border-white/5 rounded-[32px] overflow-hidden shadow-2xl">
      {friend ? (
        <>
          <style>{`
            @keyframes nx-banner-sweep {
              0%   { transform: translateX(-150%) skewX(-15deg); }
              100% { transform: translateX(400%) skewX(-15deg); }
            }
          `}</style>

          {/* banner */}
          <div className="relative flex-shrink-0 h-24 overflow-hidden rounded-t-[30px]">
            <div className="absolute inset-0" style={{ background: avatarGradient(name), opacity: 0.5 }} />
            <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent 10%, rgba(17,17,17,0.6) 100%)" }} />
            <div
              className="absolute inset-y-0 w-[40%] pointer-events-none"
              style={{
                background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.09), transparent)",
                animation: "nx-banner-sweep 4s 1s infinite ease-in-out",
              }}
            />
            <button
              onClick={onClose}
              className="absolute top-3 right-3 w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)" }}
              onMouseOver={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "#fff"; }}
              onMouseOut={(e) => { (e.currentTarget as HTMLButtonElement).style.color = "rgba(255,255,255,0.5)"; }}
            ><NxIcons.x size={13} /></button>
          </div>

          {/* header — avatar + name + status + 3 main actions, всё в одном блоке */}
          <div className="px-5 pb-5 border-b border-white/[0.05] flex-shrink-0">
            {/* avatar overlapping banner */}
            <div className="-mt-8 mb-3">
              <div className="inline-block" style={{ borderRadius: 20, outline: "4px solid rgba(17,17,17,0.95)" }}>
                <FriendAvatar name={name} avatar={friend.avatar} size={68} />
              </div>
            </div>

            {/* name + status */}
            <div className="mb-4">
              <div className="text-[18px] font-bold text-white leading-tight truncate">{name}</div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="text-[12px] text-[#666]">@{friend.username}</span>
                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
                  friend.status === "online" ? "bg-[#3ba55c]/10 border-[#3ba55c]/20 text-[#3ba55c]" :
                  friend.status === "away"   ? "bg-[#faa61a]/10 border-[#faa61a]/20 text-[#faa61a]" :
                                               "bg-white/5 border-white/[0.06] text-[#777]"
                }`}>
                  <span className={`w-1 h-1 rounded-full ${
                    friend.status === "online" ? "bg-[#3ba55c]" :
                    friend.status === "away"   ? "bg-[#faa61a]" : "bg-[#777]"
                  }`} />
                  {friend.status === "online" ? "В сети" : friend.status === "away" ? "Отошёл" : "Не в сети"}
                </span>
              </div>
            </div>

            {/* 3 main actions — purple tint, прямо в шапке */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { icon: <NxIcons.messages size={17} />, label: "Сообщение", onClick: () => navigate(`/dialogs?friend=${friend.username}`) },
                { icon: <NxIcons.phone    size={17} />, label: "Звонок",    onClick: undefined },
                { icon: <NxIcons.video    size={17} />, label: "Видео",     onClick: undefined },
              ].map((btn) => (
                <button
                  key={btn.label}
                  onClick={btn.onClick}
                  className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl transition-all text-[11px] font-semibold border"
                  style={{
                    background: "rgba(147,86,228,0.10)",
                    borderColor: "rgba(147,86,228,0.20)",
                    color: "rgba(200,170,255,0.9)",
                  }}
                  onMouseOver={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(147,86,228,0.18)"; }}
                  onMouseOut={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(147,86,228,0.10)"; }}
                >
                  {btn.icon}
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* scrollable body */}
          <div className="flex-1 overflow-y-auto custom-scrollbar px-5 py-4 flex flex-col">
            {/* secondary row — 3 neutral buttons */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              <button
                onClick={() => navigate(`/profile/${friend.display_name || friend.username}`)}
                className="h-9 bg-white/[0.04] hover:bg-white/[0.08] text-[#aaa] hover:text-white rounded-xl text-[12px] font-medium transition-all border border-white/[0.06] flex items-center justify-center gap-1.5"
              >
                <NxIcons.user size={13} /> Профиль
              </button>
              <button className="h-9 bg-white/[0.04] hover:bg-white/[0.08] text-[#aaa] hover:text-white rounded-xl text-[12px] font-medium transition-all border border-white/[0.06] flex items-center justify-center gap-1.5">
                <NxIcons.more size={13} /> Ещё
              </button>
              {isInFriends ? (
                <button
                  onClick={onRemove}
                  className="h-9 bg-white/[0.04] hover:bg-red-500/10 text-[#aaa] hover:text-red-400 rounded-xl text-[12px] font-medium transition-all border border-white/[0.06] hover:border-red-500/20 flex items-center justify-center gap-1.5"
                >
                  <NxIcons.trash size={13} /> Удалить
                </button>
              ) : (
                <button
                  onClick={onAdd}
                  className="h-9 rounded-xl text-[12px] font-semibold transition-all flex items-center justify-center gap-1.5 text-white"
                  style={{ background: "var(--nx-accent)" }}
                >
                  <NxIcons.plus size={13} /> Добавить
                </button>
              )}
            </div>

            {/* personal note */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] overflow-hidden mb-3">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.05]">
                <div className="flex items-center gap-2">
                  <NxIcons.edit size={12} color="#666" />
                  <span className="text-[10px] font-bold text-[#555] uppercase tracking-wider">Личная заметка</span>
                </div>
                {!noteEditing ? (
                  <button onClick={() => setNoteEditing(true)} className="text-[11px] text-[#666] hover:text-[#aaa] transition-colors bg-transparent border-0 cursor-pointer font-medium">
                    {noteText ? "Изменить" : "Добавить"}
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={() => { setNoteEditing(false); setNoteText(friend.note || ""); }} className="text-[11px] text-[#666] hover:text-[#aaa] transition-colors bg-transparent border-0 cursor-pointer">Отмена</button>
                    <button onClick={() => void saveNote()} disabled={noteSaving} className="text-[11px] hover:opacity-80 transition-opacity bg-transparent border-0 cursor-pointer font-semibold disabled:opacity-50" style={{ color: "var(--nx-accent)" }}>
                      {noteSaving ? "..." : "Сохранить"}
                    </button>
                  </div>
                )}
              </div>
              {noteEditing ? (
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Напишите заметку об этом пользователе..."
                  rows={3}
                  autoFocus
                  className="w-full bg-transparent border-0 outline-none resize-none text-[13px] text-white placeholder-[#444] px-4 py-3 font-sans leading-relaxed"
                />
              ) : (
                <div className="px-4 py-3 text-[13px] leading-relaxed" style={{ color: noteText ? "#aaa" : "#555" }}>
                  {noteText || "Нет заметок. Можно написать что-нибудь о друге — только вы это видите."}
                </div>
              )}
            </div>

            {/* quick message composer — прижат к низу */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] overflow-hidden mt-auto">
              <div className="flex items-center gap-3 px-4 py-2.5">
                <NxIcons.send size={13} color="#555" />
                <input
                  placeholder={`Быстрое сообщение для ${friend.custom_name || friend.display_name || friend.username}...`}
                  className="flex-1 bg-transparent border-0 outline-none text-[13px] text-white placeholder-[#444] font-sans"
                  onKeyDown={(e) => { if (e.key === "Enter") navigate(`/dialogs?friend=${friend.username}`); }}
                  onClick={() => navigate(`/dialogs?friend=${friend.username}`)}
                  readOnly
                />
                <NxIcons.chevronR size={13} color="#444" />
              </div>
            </div>
          </div>
        </>
      ) : (
        /* empty state */
        <>
          <DetailHeader>
            <span className="w-[42px] h-[42px] rounded-[12px] bg-[rgba(147,86,228,0.12)] border border-[rgba(147,86,228,0.2)] text-[var(--nx-accent)] flex items-center justify-center flex-shrink-0">
              <NxIcons.user size={18} />
            </span>
            <div className="flex-1">
              <div className="text-[15px] font-semibold text-white">Найти друга</div>
              <div className="text-[12px] text-[#777] mt-0.5">По @username или имени</div>
            </div>
          </DetailHeader>
          <div className="flex-1 overflow-y-auto custom-scrollbar px-8 py-7">
            <AddFriendBlock />
          </div>
        </>
      )}
    </div>
  );
}


function ActionIconBtn({ onClick, title, children }: { onClick?: () => void; title?: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="w-9 h-9 rounded-xl bg-transparent hover:bg-white/5 text-[#8a8e94] hover:text-white flex items-center justify-center transition-colors border-0"
    >
      {children}
    </button>
  );
}

// ── main ────────────────────────────────────────────────────────
const Dashboard = memo(function Dashboard({ sidebarOpen: _sidebarOpen }: { sidebarOpen: boolean; initialTab?: string | null }) {
  const { friends, removeFriend, addToFavorites } = useFriends();
  const location = useLocation();

  const [tab, setTab] = useState<Tab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);
  const [externalUser, setExternalUser] = useState<Friend | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    const param = urlParams.get("selectedUser");
    if (param) {
      api.get("/search", { params: { q: param, type: "users" } })
        .then(({ data }) => {
          if (data.users?.length > 0) {
            const u = data.users.find((x: { username: string }) => x.username === param) || data.users[0];
            setExternalUser({ id: u.id, username: u.username, display_name: u.display_name, status: u.status || "offline", avatar: u.avatar });
          }
        }).catch(() => {});
    } else {
      setExternalUser(null);
    }
  }, [location.search]);

  const filteredFriends = useMemo(() =>
    friends.filter(f => (f.custom_name || f.display_name || f.username).toLowerCase().includes(searchQuery.toLowerCase())),
    [friends, searchQuery]
  );

  const onlineFriends = useMemo(() => friends.filter(f => f.status !== "offline"), [friends]);
  const selectedFriend = useMemo(() => friends.find(f => f.id === selectedFriendId) ?? null, [friends, selectedFriendId]);
  const displayedUser = selectedFriend || externalUser;
  const isInFriends = useMemo(() => displayedUser ? friends.some(f => f.id === displayedUser.id) : false, [displayedUser, friends]);

  const handleClose = () => { setSelectedFriendId(null); setExternalUser(null); };

  const handleRemove = async () => {
    if (!displayedUser || !confirm(`Удалить ${displayedUser.display_name || displayedUser.username} из друзей?`)) return;
    await removeFriend(displayedUser.id);
    handleClose();
  };

  const handleAdd = async () => {
    if (!displayedUser) return;
    try { await addToFavorites(displayedUser.username); } catch {}
  };

  return (
    <div className="relative flex h-full text-[#dbdee1] font-sans overflow-hidden">
      <div className="relative z-10 flex-1 flex gap-4 p-4 h-full overflow-hidden">
        <OnlineBar friends={onlineFriends} onPick={setSelectedFriendId} />
        <FriendsList
          friends={filteredFriends}
          tab={tab}
          setTab={setTab}
          selected={selectedFriendId}
          onPick={setSelectedFriendId}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onClearSelected={handleClose}
        />
        <FriendDetail
          friend={displayedUser}
          isInFriends={isInFriends}
          onRemove={handleRemove}
          onAdd={handleAdd}
          onClose={handleClose}
        />
      </div>
    </div>
  );
});

export default Dashboard;
