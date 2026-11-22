// src/components/startscreen/StartScreen.tsx
import { useEffect, useRef, useState } from "react";
import "boxicons/css/boxicons.min.css";
import api from "../../api/axios";
import Footer from "../../app/ui/Footer";

// --- ЧАТ ---
const demoChatSequence = [
  { type: "received", text: "Привет! Ты уже пробовал Nexory?", time: "19:20" },
  { type: "sent", text: "Да, только что установил!", time: "19:21" },
  { type: "received", text: "И как тебе?", time: "19:21" },
  { type: "typing", duration: 1500 },
  { type: "sent", text: "Очень удобно, интерфейс просто огонь 🔥", time: "19:22" },
  { type: "received", text: "Согласен! Наконец-то нормальный мессенджер.", time: "19:22" }
];

// --- ДАННЫЕ ДЛЯ СЕКЦИЙ ---
const philosophy = [
  { icon: "bx-rocket", title: "Быстрый", desc: "Мгновенная доставка сообщений. Никаких задержек и зависаний.", col: "md:col-span-1" },
  { icon: "bx-paint-roll", title: "Красивый", desc: "Продуманный дизайн, который приятно использовать каждый день.", col: "md:col-span-1" },
  { icon: "bx-devices", title: "Везде", desc: "Работает на телефоне, компьютере и в браузере. Синхронизация мгновенная.", col: "md:col-span-1" },
];

type ChatMessage = {
  type: "received" | "sent";
  text: string;
  time: string;
};

export default function StartScreen() {
  const DEVICE_SWITCH_MS = 700;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const desktopChatRef = useRef<HTMLDivElement>(null);
  const switchTimeoutRef = useRef<number | null>(null);
  
  // 3D эффект мыши
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  // Карусель: 'phone' или 'desktop'
  const [activeDevice, setActiveDevice] = useState<'phone' | 'desktop'>('phone');
  const [isSwitching, setIsSwitching] = useState(false);

  // Сервер
  const [serverStatus, setServerStatus] = useState<'проверка' | 'Активен' | 'ведуться работы'>('проверка');

  // --- 1. Проверка Сервера ---
  useEffect(() => {
    const checkServerStatus = async () => {
      try {
        const response = await api.get('/health');
        const status = response.data?.status || response.data?.data?.overall_status;
        setServerStatus((status === 'healthy' || status === 'ok') ? 'Активен' : 'ведуться работы');
      } catch {
        setServerStatus('ведуться работы');
      }
    };
    checkServerStatus();
  }, []);

  // --- 2. 3D Слежение мыши ---
  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      setMouse({ x, y });
    };
    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  // --- 3. Чат Логика ---
  useEffect(() => {
    const timeoutIds: number[] = [];
    let idx = 0;

    const runChat = () => {
      if (idx >= demoChatSequence.length) return;
      const msg = demoChatSequence[idx];

      const scroll = () => {
        if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
        if (desktopChatRef.current) desktopChatRef.current.scrollTop = desktopChatRef.current.scrollHeight;
      };

      if (msg.type === "typing") {
        setIsTyping(true);
        scroll();
        timeoutIds.push(window.setTimeout(() => { setIsTyping(false); idx++; runChat(); }, msg.duration));
      } else {
        timeoutIds.push(window.setTimeout(() => {
          setMessages(p => { setTimeout(scroll, 50); return [...p, msg]; });
          idx++;
          runChat();
        }, idx === 0 ? 500 : 1200));
      }
    };

    runChat();
    return () => timeoutIds.forEach(clearTimeout);
  }, []);

  // Reveal Animations
  useEffect(() => {
    const obs = new IntersectionObserver(
      (e) => e.forEach(entry => entry.isIntersecting && entry.target.classList.add("visible")),
      { threshold: 0.1 }
    );
    document.querySelectorAll(".reveal").forEach(el => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (switchTimeoutRef.current) {
        window.clearTimeout(switchTimeoutRef.current);
      }
    };
  }, []);

  // Переключение устройств
  const setDeviceWithTransition = (nextDevice: 'phone' | 'desktop') => {
    if (nextDevice === activeDevice || isSwitching) return;
    setIsSwitching(true);
    setActiveDevice(nextDevice);

    if (switchTimeoutRef.current) {
      window.clearTimeout(switchTimeoutRef.current);
    }

    switchTimeoutRef.current = window.setTimeout(() => {
      setIsSwitching(false);
      switchTimeoutRef.current = null;
    }, DEVICE_SWITCH_MS);
  };

  const switchDevice = (direction: 'left' | 'right') => {
    if (direction === 'left') {
      setDeviceWithTransition(activeDevice === 'phone' ? 'desktop' : 'phone');
    } else {
      setDeviceWithTransition(activeDevice === 'desktop' ? 'phone' : 'desktop');
    }
  };

  // Компонент сообщений (переиспользуемый)
  const renderMessages = (isMobile: boolean) => (
    <>
      {messages.map((msg, i) => (
        <div key={i} className={`flex w-full animate-msg-pop ${msg.type === 'sent' ? 'justify-end' : 'justify-start'}`}>
          <div 
            className={`${isMobile ? 'max-w-[85%] px-5 py-3.5 text-[15px]' : 'max-w-[70%] px-4 py-3 text-[13px]'} leading-relaxed shadow-sm
            ${msg.type === 'sent' 
              ? 'bg-purple-600 text-white rounded-[22px] rounded-tr-sm' 
              : 'bg-[#1a1a1a] text-[#e5e5e5] rounded-[22px] rounded-tl-sm border border-white/5'}`}
          >
            {msg.text}
          </div>
        </div>
      ))}

      {isTyping && (
        <div className="flex justify-start w-full animate-fade-in pb-2">
          <div className={`bg-[#1a1a1a] border border-white/5 ${isMobile ? 'px-4 py-3' : 'px-3 py-2'} rounded-[22px] rounded-tl-sm flex gap-1.5 items-center`}>
            <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-typing"></span>
            <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-typing delay-75"></span>
            <span className="w-1.5 h-1.5 bg-white/40 rounded-full animate-typing delay-150"></span>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="relative w-full min-h-screen bg-[#050505] text-[#F5F5F7] font-sans overflow-x-hidden selection:bg-purple-600/30 selection:text-white">
      
      {/* --- Ambient Background --- */}
      <div className="fixed inset-0 pointer-events-none z-0">
         <div 
           className="absolute top-[-10%] right-[-10%] w-[50vw] h-[50vw] bg-purple-900/10 blur-[150px] rounded-full transition-transform duration-1000 ease-out"
           style={{ transform: `translate(${-mouse.x * 30}px, ${-mouse.y * 30}px)` }} 
         />
         <div 
           className="absolute bottom-[-20%] left-[-10%] w-[40vw] h-[40vw] bg-indigo-900/10 blur-[120px] rounded-full transition-transform duration-1000 ease-out"
           style={{ transform: `translate(${mouse.x * 20}px, ${mouse.y * 20}px)` }} 
         />
         <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] mix-blend-overlay" />
      </div>

      {/* --- HERO SECTION --- */}
      <section className="relative z-10 w-full max-w-7xl px-6 mx-auto pt-24 lg:pt-32 pb-20 grid lg:grid-cols-2 gap-20 items-center perspective-[2000px]">
        
        {/* TEXT SIDE */}
        <div 
           className="order-2 lg:order-1 space-y-10 text-center lg:text-left z-20 animate-fade-in-up"
           style={{ transform: `translate(${mouse.x * -10}px, ${mouse.y * -10}px)` }}
        >
           {/* SERVER STATUS PILL */}
           <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#111] border border-white/10 shadow-lg cursor-default transition-colors hover:border-white/20">
              <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold">Версия: Альфа 1</span>
              <div className="w-px h-3 bg-white/10"></div>
                 <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold">Соединение с сервером</span>
                 <div className="w-px h-3 bg-white/10"></div>
              <div className="flex items-center gap-2">
                 <span className={`w-2 h-2 rounded-full shadow-[0_0_8px_currentColor] 
                    ${serverStatus === 'Активен' ? 'bg-emerald-500 text-emerald-500' : 
                      serverStatus === 'проверка' ? 'bg-amber-500 text-amber-500 animate-pulse' : 
                      'bg-red-500 text-red-500'}`} 
                 />
                 <span className={`text-xs font-medium 
                    ${serverStatus === 'Активен' ? 'text-emerald-500' :
                      serverStatus === 'проверка' ? 'text-amber-500' : 'text-red-500'}`}>
                    {serverStatus === 'Активен' ? 'Operational' : serverStatus === 'проверка' ? 'Проверка' : 'Ведуться работы'}
                 </span>
              </div>
           </div>
           
           <h1 className="text-5xl sm:text-7xl lg:text-8xl font-bold tracking-tight leading-[1] text-white">
             Общение <br />
             <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-400">
               Без Границ.
             </span>
           </h1>
           
           <p className="text-xl text-white/50 leading-relaxed max-w-xl mx-auto lg:mx-0 font-light">
             Nexory — мессенджер, который просто работает. Быстрый, красивый и удобный на любом устройстве.
           </p>

           <div className="flex gap-4 justify-center lg:justify-start pt-6">
              <button className="px-10 py-5 bg-white text-black font-bold text-lg rounded-2xl hover:scale-105 transition-all shadow-[0_0_30px_rgba(255,255,255,0.15)]">
                 Попробовать
              </button>
           </div>
        </div>

        {/* DEVICE CAROUSEL */}
        <div className="order-1 lg:order-2 flex flex-col justify-center items-center h-[800px]">
          
          {/* Carousel Container */}
          <div className="relative w-full h-[720px] flex items-center justify-center perspective-[2000px]">
            
            {/* PHONE */}
            <div 
              className={`absolute transition-all duration-700 ease-out
                ${activeDevice === 'phone' 
                  ? 'z-20 scale-100 opacity-100' 
                  : 'z-10 scale-[0.65] opacity-40 blur-[2px]'}
                ${(isSwitching || activeDevice !== 'phone') ? 'pointer-events-none cursor-default' : 'pointer-events-auto cursor-pointer'}`}
              style={{ 
                transform: activeDevice === 'phone'
                  ? 'translateZ(0px)'
                  : `translateX(180px) translateZ(-200px) rotateY(-15deg)`,
                transition: 'transform 0.7s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.7s cubic-bezier(0.4, 0, 0.2, 1), filter 0.7s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
              onClick={() => setDeviceWithTransition('phone')}
            >
              <div
                style={{
                  transform: activeDevice === 'phone' && !isSwitching
                    ? `rotateY(${mouse.x * 12}deg) rotateX(${-mouse.y * 12}deg)`
                    : 'rotateY(0deg) rotateX(0deg)',
                  transition: 'transform 200ms ease-out',
                  transformStyle: 'preserve-3d',
                  willChange: 'transform',
                }}
              >
                <div 
                  className="relative w-[340px] h-[700px] bg-black rounded-[50px] border-[6px] border-[#222] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col animate-levitate"
                >
                {/* Блик */}
                <div 
                   className="absolute inset-0 rounded-[44px] pointer-events-none z-50 opacity-40 mix-blend-overlay"
                   style={{
                      background: activeDevice === 'phone' && !isSwitching
                        ? `linear-gradient(${110 + mouse.x * 40}deg, rgba(255,255,255,0.3) 0%, transparent 40%)`
                        : 'linear-gradient(110deg, rgba(255,255,255,0.15) 0%, transparent 40%)'
                   }}
                />

                {/* Status Bar */}
                <div className="px-7 py-5 flex justify-between items-center text-[10px] text-white/30 font-bold z-20 select-none">
                   <span>19:22</span>
                   <div className="flex gap-1.5"><i className='bx bx-signal-5'></i><i className='bx bx-wifi'></i><i className='bx bxs-battery-full'></i></div>
                </div>

                {/* Header */}
                <div className="h-16 px-6 flex items-center gap-4 bg-[#050505]/90 backdrop-blur-xl border-b border-white/5 z-20 sticky top-0">
                   <div className="relative">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white font-bold border border-white/10 shadow-lg">
                         A
                      </div>
                      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-black rounded-full flex items-center justify-center">
                         <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                      </div>
                   </div>
                   <div className="flex flex-col">
                     <span className="text-sm font-bold text-white tracking-wide">Александр</span>
                     <span className="text-[10px] font-medium text-purple-400">онлайн</span>
                   </div>
                </div>

                {/* Chat */}
                <div 
                   ref={chatRef} 
                   className="flex-1 overflow-y-auto px-5 py-2 space-y-5 relative bg-[#050505] no-scrollbar scroll-smooth"
                >  
                   <div className="h-2"></div>
                   {renderMessages(true)}
                   <div className="h-4"></div>
                </div>

                {/* Input */}
                <div className="px-5 pb-8 pt-4 bg-[#050505]/90 backdrop-blur-xl border-t border-white/5 z-20">
                   <div className="h-12 bg-[#141414] rounded-full flex items-center px-5 text-white/30 text-sm border border-white/5 shadow-inner">
                      Сообщение...
                      <i className='bx bxs-microphone ml-auto text-white/20'></i>
                   </div>
                   <div className="flex justify-center mt-5"><div className="w-32 h-1 bg-white/10 rounded-full"></div></div>
                </div>
                </div>
              </div>
            </div>

            {/* DESKTOP */}
            <div 
              className={`absolute transition-all duration-700 ease-out
                ${activeDevice === 'desktop' 
                  ? 'z-20 scale-100 opacity-100' 
                  : 'z-10 scale-[0.55] opacity-40 blur-[2px]'}
                ${(isSwitching || activeDevice !== 'desktop') ? 'pointer-events-none cursor-default' : 'pointer-events-auto cursor-pointer'}`}
              style={{ 
                transform: activeDevice === 'desktop'
                  ? 'translateZ(0px)'
                  : `translateX(-200px) translateZ(-250px) rotateY(15deg)`,
                transition: 'transform 0.7s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.7s cubic-bezier(0.4, 0, 0.2, 1), filter 0.7s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
              onClick={() => setDeviceWithTransition('desktop')}
            >
              <div
                style={{
                  transform: activeDevice === 'desktop' && !isSwitching
                    ? `rotateY(${mouse.x * 8}deg) rotateX(${-mouse.y * 6}deg)`
                    : 'rotateY(0deg) rotateX(0deg)',
                  transition: 'transform 200ms ease-out',
                  transformStyle: 'preserve-3d',
                  willChange: 'transform',
                }}
              >
                <div className="relative animate-levitate-slow">
                {/* Monitor */}
                <div className="relative w-[580px] h-[380px] bg-[#0a0a0a] rounded-[20px] border-[4px] border-[#1a1a1a] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.9)] overflow-hidden">
                  
                  {/* Блик */}
                  <div 
                    className="absolute inset-0 rounded-[16px] pointer-events-none z-50 opacity-30 mix-blend-overlay"
                    style={{
                      background: activeDevice === 'desktop' && !isSwitching
                        ? `linear-gradient(${105 + mouse.x * 30}deg, rgba(255,255,255,0.2) 0%, transparent 35%)`
                        : 'linear-gradient(105deg, rgba(255,255,255,0.1) 0%, transparent 35%)'
                    }}
                  />

                  {/* Desktop UI */}
                  <div className="flex h-full">
                    {/* Sidebar */}
                    <div className="w-[200px] bg-[#0d0d0d] border-r border-white/5 flex flex-col">
                      {/* Logo */}
                      <div className="h-11 m-auto flex items-center gap-3 border-b border-white/5">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br  flex items-center justify-center">
                          <img src="/logo_full.svg" alt="Nexory" width="200" height="200" />
                        </div>
                      </div>
                      
                      {/* Search */}
                      <div className="p-3">
                        <div className="h-9 bg-white/5 rounded-xl flex items-center px-3 gap-2">
                          <i className='bx bx-search text-white/30 text-sm'></i>
                          <span className="text-[11px] text-white/30">Поиск...</span>
                        </div>
                      </div>

                      {/* Chat List */}
                      <div className="flex-1 px-2 space-y-1">
                        {/* Active Chat */}
                        <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center gap-3">
                          <div className="relative">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">A</div>
                            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-[#0d0d0d]"></div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[12px] font-semibold text-white truncate">Александр</div>
                            <div className="text-[10px] text-white/40 truncate">Согласен! Наконец-то...</div>
                          </div>
                          <div className="text-[9px] text-white/30">19:22</div>
                        </div>

                        {/* Other Chats */}
                        {['Мария', 'Дмитрий', 'Команда'].map((name, i) => (
                          <div key={i} className="p-3 rounded-xl hover:bg-white/5 flex items-center gap-3 transition-colors">
                            <div className="w-10 h-10 rounded-full bg-[#1a1a1a] flex items-center justify-center text-white/60 text-xs font-bold">
                              {name[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[12px] font-medium text-white/70 truncate">{name}</div>
                              <div className="text-[10px] text-white/30 truncate">Последнее сообщение...</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Chat Area */}
                    <div className="flex-1 flex flex-col bg-[#080808]">
                      {/* Chat Header */}
                      <div className="h-14 px-5 flex items-center justify-between border-b border-white/5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">A</div>
                          <div>
                            <div className="text-[13px] font-semibold text-white">Александр</div>
                            <div className="text-[10px] text-green-400">онлайн</div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-white/40 transition-colors">
                            <i className='bx bx-phone text-lg'></i>
                          </button>
                          <button className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-white/40 transition-colors">
                            <i className='bx bx-video text-lg'></i>
                          </button>
                          <button className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-white/40 transition-colors">
                            <i className='bx bx-dots-vertical-rounded text-lg'></i>
                          </button>
                        </div>
                      </div>

                      {/* Messages */}
                      <div 
                        ref={desktopChatRef}
                        className="flex-1 overflow-y-auto px-5 py-4 space-y-3 no-scrollbar"
                      >
                        {renderMessages(false)}
                      </div>

                      {/* Input */}
                      <div className="p-4 border-t border-white/5">
                        <div className="h-11 bg-[#111] rounded-xl flex items-center px-4 gap-3 border border-white/5">
                          <i className='bx bx-plus-circle text-white/30 text-lg'></i>
                          <span className="flex-1 text-[12px] text-white/30">Написать сообщение...</span>
                          <i className='bx bx-smile text-white/30 text-lg'></i>
                          <i className='bx bxs-microphone text-white/30 text-lg'></i>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stand */}
                <div className="mx-auto w-[80px] h-[50px] bg-gradient-to-b from-[#1a1a1a] to-[#111] rounded-b-lg"></div>
                <div className="mx-auto w-[150px] h-[12px] bg-[#1a1a1a] rounded-full shadow-lg"></div>
                </div>
              </div>
            </div>

            {/* Navigation Arrows */}
            <button 
              onClick={() => switchDevice('left')}
              className="absolute left-0 lg:-left-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:bg-white/10 hover:text-white hover:scale-110 hover:border-purple-500/50 transition-all duration-300 backdrop-blur-sm group"
            >
              <i className='bx bx-chevron-left text-2xl group-hover:-translate-x-0.5 transition-transform'></i>
            </button>
            
            <button 
              onClick={() => switchDevice('right')}
              className="absolute right-0 lg:-right-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 hover:bg-white/10 hover:text-white hover:scale-110 hover:border-purple-500/50 transition-all duration-300 backdrop-blur-sm group"
            >
              <i className='bx bx-chevron-right text-2xl group-hover:translate-x-0.5 transition-transform'></i>
            </button>

            {/* Device Indicators */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex gap-3">
              <button 
                onClick={() => setDeviceWithTransition('phone')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 ${
                  activeDevice === 'phone' 
                    ? 'bg-purple-500/20 border-purple-500/50 text-purple-400' 
                    : 'bg-white/5 border-white/10 text-white/40 hover:border-white/20'
                }`}
              >
                <i className='bx bx-mobile-alt text-lg'></i>
                <span className="text-xs font-medium">Mobile</span>
              </button>
              <button 
                onClick={() => setDeviceWithTransition('desktop')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 ${
                  activeDevice === 'desktop' 
                    ? 'bg-purple-500/20 border-purple-500/50 text-purple-400' 
                    : 'bg-white/5 border-white/10 text-white/40 hover:border-white/20'
                }`}
              >
                <i className='bx bx-desktop text-lg'></i>
                <span className="text-xs font-medium">Desktop</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* --- SECTION 1: УДОБСТВО --- */}
      <section className="py-32 px-6 border-t border-white/5 bg-[#030303] relative">
         <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
            
            <div className="reveal opacity-0 -translate-x-10 transition-all duration-1000">
               <div className="text-purple-500 font-bold tracking-widest uppercase text-xs mb-4">Простота</div>
               <h2 className="text-4xl md:text-5xl font-bold mb-6 text-white">Ничего <span className="text-white/40">лишнего.</span></h2>
               <p className="text-xl text-white/50 mb-8 leading-relaxed font-light">
                  Nexory создан для общения. Никаких лент новостей, рекламы и отвлекающих функций.
                  <br />
                  Только вы и ваши собеседники.
               </p>
               
               <ul className="space-y-4">
                  {[
                     { icon: "bx-check", text: "Чистый интерфейс", col: "text-emerald-500" },
                     { icon: "bx-check", text: "Мгновенный поиск", col: "text-emerald-500" },
                     { icon: "bx-check", text: "Умные уведомления", col: "text-emerald-500" }
                  ].map((it, i) => (
                     <li key={i} className="flex items-center gap-4 text-white/80">
                        <i className={`bx ${it.icon} text-2xl ${it.col}`}></i>
                        <span className="font-medium">{it.text}</span>
                     </li>
                  ))}
               </ul>
            </div>

            {/* Визуал */}
            <div className="flex justify-center reveal opacity-0 translate-x-10 transition-all duration-1000">
               <div className="relative w-80 h-80 flex items-center justify-center">
                  <div className="absolute inset-0 bg-purple-500/10 rounded-full blur-[80px] animate-pulse-slow"></div>
                  <div className="w-64 h-64 border border-white/10 rounded-full flex items-center justify-center relative">
                     <div className="absolute w-full h-full border border-white/5 rounded-full animate-spin-slow opacity-30 border-dashed"></div>
                     <div className="w-40 h-40 bg-[#0A0A0A] rounded-2xl flex items-center justify-center border border-white/10 shadow-2xl transform rotate-3 hover:rotate-0 transition-transform duration-500">
                         <i className='bx bxs-message-rounded-dots text-6xl text-purple-400'></i>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      </section>

      {/* --- SECTION 2: ОПТИМИЗАЦИЯ --- */}
      <section className="py-32 px-6 border-t border-white/5 bg-[#050505]">
         <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16 reveal opacity-0 translate-y-10 transition-all duration-700">
               <h2 className="text-3xl font-bold mb-4">Скорость и лёгкость</h2>
               <p className="text-white/40">Работает быстро на любом устройстве.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
               {[
                 { val: "0.1s", label: "Время отклика", desc: "Мгновенная реакция на действия." },
                 { val: "15mb", label: "Размер приложения", desc: "Не занимает место на устройстве." },
                 { val: "∞", label: "История сообщений", desc: "Все переписки сохраняются навсегда." },
               ].map((item, i) => (
                  <div key={i} className="reveal opacity-0 translate-y-10 p-10 bg-[#0a0a0a] rounded-3xl border border-white/5 hover:border-purple-500/20 transition-all group delay-100">
                     <div className="text-5xl font-bold text-white mb-2 group-hover:text-purple-400 transition-colors">{item.val}</div>
                     <div className="text-lg font-bold text-white mb-2">{item.label}</div>
                     <div className="text-white/40 text-sm">{item.desc}</div>
                  </div>
               ))}
            </div>
         </div>
      </section>

      {/* --- SECTION 3: ФИЛОСОФИЯ (Bento Grid) --- */}
      <section className="relative py-32 px-6 border-t border-white/5 bg-[#030303]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16 reveal opacity-0 translate-y-10 transition-all duration-700">
             <h2 className="text-3xl md:text-5xl font-bold mb-4">Почему Nexory?</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {philosophy.map((item, i) => (
              <div 
                key={i} 
                className={`reveal opacity-0 translate-y-10 relative overflow-hidden rounded-[2.5rem] bg-[#0A0A0A] border border-white/5 p-8 hover:border-purple-500/20 transition-all ${item.col}`}
                style={{ transitionDelay: `${i*100}ms` }}
              >
                 <div className="relative z-10 flex flex-col h-full justify-between gap-6">
                    <div className="w-14 h-14 rounded-2xl bg-purple-500/10 flex items-center justify-center text-3xl text-purple-400 group-hover:text-white transition-colors">
                      <i className={`bx ${item.icon}`}></i>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white mb-2">{item.title}</h3>
                      <p className="text-white/40 leading-relaxed font-light">{item.desc}</p>
                    </div>
                 </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- CTA --- */}
      <section className="relative min-h-[90vh] flex flex-col items-center justify-center px-6 overflow-hidden bg-black border-t border-white/5">
         <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] bg-purple-900/10 blur-[120px] rounded-full pointer-events-none" />
         
         <div className="relative z-10 max-w-4xl mx-auto text-center space-y-14 reveal opacity-0 scale-95 transition-all duration-1000">
            <div className="mx-auto w-24 h-24 rounded-full bg-[#0a0a0a] border border-white/10 flex items-center justify-center shadow-[0_0_60px_-10px_rgba(168,85,247,0.3)] animate-float-slow">
               <i className='bx bxs-message-rounded-dots text-5xl text-purple-500 drop-shadow-md'></i>
            </div>
            
            <h2 className="text-6xl md:text-8xl font-bold tracking-tighter text-white">
              Начни общаться <br/> по-новому.
            </h2>
            
            <p className="text-xl text-white/50 font-light max-w-xl mx-auto leading-relaxed">
               Присоединяйся к тысячам пользователей, которые уже оценили удобство Nexory.
            </p>

            <div className="pt-4">
               <button className="inline-block px-14 py-6 bg-white text-black font-bold text-lg rounded-full hover:scale-105 hover:shadow-[0_0_80px_rgba(255,255,255,0.25)] transition-transform duration-500">
                 начать бесплатно
               </button>
            </div>
         </div>
      </section>

      {/* --- STYLES --- */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        .perspective-\\[2000px\\] { perspective: 2000px; }
        .visible { opacity: 1 !important; transform: translateY(0) translateX(0) scale(1) !important; }

        @keyframes floatSlow { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-20px); } }
        .animate-float-slow { animation: floatSlow 6s ease-in-out infinite; }
        
        @keyframes levitate { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
        .animate-levitate { animation: levitate 5s ease-in-out infinite; }
        
        @keyframes levitateSlow { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        .animate-levitate-slow { animation: levitateSlow 6s ease-in-out infinite; }

        @keyframes pulseSlow { 0%, 100% { opacity: 0.3; transform: scale(1); } 50% { opacity: 0.5; transform: scale(1.05); } }
        .animate-pulse-slow { animation: pulseSlow 8s ease-in-out infinite; }
        
        @keyframes spinSlow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .animate-spin-slow { animation: spinSlow 20s linear infinite; }
        
        @keyframes typing { 0%, 100% { opacity: 0.3; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-3px); } }
        .animate-typing { animation: typing 1.2s infinite ease-in-out; }

        @keyframes msgPop { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-msg-pop { animation: msgPop 0.5s cubic-bezier(0.2, 0.9, 0.4, 1) forwards; }
        
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in-up { animation: fadeInUp 0.8s ease-out forwards; }
        
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .animate-fade-in { animation: fadeIn 0.3s ease-out forwards; }
      `}</style>

      <Footer />
    </div>
  );
}
