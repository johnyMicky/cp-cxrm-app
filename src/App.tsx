import { lazy, Suspense, useState, useEffect, useRef, type ChangeEvent } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { LayoutDashboard, Users, Inbox, Activity, Settings, LogOut, UserCog, Bell, MessageSquare, FileText, CheckCircle2, Clock3, ShieldCheck, DollarSign, PartyPopper, LockKeyhole, X, Camera, Loader2, Radio, Trophy } from 'lucide-react';
import { format } from 'date-fns';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { collection, onSnapshot, query, where, Timestamp } from 'firebase/firestore';

import Login from './pages/Login';
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Leads = lazy(() => import('./pages/Leads'));
const LeadDetail = lazy(() => import('./pages/LeadDetail'));
const Dispatcher = lazy(() => import('./pages/Dispatcher'));
const Team = lazy(() => import('./pages/Team'));
const JOR = lazy(() => import('./pages/JOR'));
const ActivityPage = lazy(() => import('./pages/Activity'));
const Imports = lazy(() => import('./pages/Imports'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const WorkLogs = lazy(() => import('./pages/WorkLogs'));
const SecurityLogs = lazy(() => import('./pages/SecurityLogs'));
const Finance = lazy(() => import('./pages/Finance'));
const Performance = lazy(() => import('./pages/Performance'));
const SecureInfo = lazy(() => import('./pages/SecureInfo'));
const ChatPanel = lazy(() => import('./components/ChatPanel'));
const VoiceAssistant = lazy(() => import('./components/VoiceAssistant'));

import { auth, db, authPersistenceReady } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { firestoreService } from './services/firestoreService';
import { chatService } from './services/chatService';
import ErrorBoundary from './components/ErrorBoundary';
import CallbackReminders from './components/CallbackReminders';
import WorldClocks from './components/WorldClocks';
import { displayRole } from './utils/roles';
import IdleLogout from './components/IdleLogout';
import { NewYearSidebarLights } from './components/NewYearDecor';
import {
  notifyBrowser,
  browserNotificationPermission,
  requestBrowserNotificationPermission,
  isNotifyPromptDismissed,
  dismissNotifyPrompt
} from './utils/browserNotify';

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

function Sidebar({
  onOpenChat,
  unreadChatCount,
  sessionUser,
  onAvatarUpdated
}: {
  onOpenChat: () => void;
  unreadChatCount: number;
  sessionUser: any;
  onAvatarUpdated: (avatarUrl: string) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationsRef = useRef<any[]>([]);
  const [notificationToast, setNotificationToast] = useState<any>(null);
  const notificationToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  
  const currentUserId = sessionUser?.id || null;
  const currentUserRole = sessionUser?.role || 'Agent';
  const userName = sessionUser?.name || 'User';
  const userAvatar =
    sessionUser?.avatar ||
    `https://i.pravatar.cc/150?u=${currentUserId || 'user'}`;

  // Clicking a desktop notification opens the related page in the CRM.
  useEffect(() => {
    const onNavigate = (event: Event) => {
      const path = String((event as CustomEvent)?.detail?.path || '');
      if (path) navigate(path);
    };
    window.addEventListener('crm:navigate', onNavigate as EventListener);
    return () => window.removeEventListener('crm:navigate', onNavigate as EventListener);
  }, [navigate]);

  const [showNotifyPrompt, setShowNotifyPrompt] = useState(
    () => browserNotificationPermission() === 'default' && !isNotifyPromptDismissed()
  );

  const handleEnableDesktopNotifications = async () => {
    await requestBrowserNotificationPermission();
    setShowNotifyPrompt(false);
  };

  const handleAvatarFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file || !currentUserId || avatarUploading) return;

    try {
      setAvatarUploading(true);
      setAvatarError('');
      const url = await firestoreService.uploadOwnAvatar(String(currentUserId), file);
      onAvatarUpdated(url);
    } catch (err: any) {
      console.error('Avatar upload failed:', err);
      setAvatarError(err?.message || 'Failed to upload avatar.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const fetchNotifications = async () => {
    if (!currentUserId || currentUserId === '1') return;
    try {
      const data = await firestoreService.getNotifications(currentUserId);
      setNotifications(data);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  // Presence heartbeat (green "online" dot in chat / Team Leader dashboard).
  // Every 3 minutes instead of every 30 seconds (6x fewer database writes).
  // Someone counts as online only if their last heartbeat is under 6 minutes old,
  // so a closed browser no longer stays "online" forever.
  useEffect(() => {
    if (!currentUserId || currentUserId === '1') return;

    let cancelled = false;

    const heartbeat = async () => {
      if (cancelled) return;
      await firestoreService.touchOwnPresence();
    };

    heartbeat();
    const interval = window.setInterval(heartbeat, 180000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') heartbeat();
    };

    window.addEventListener('focus', heartbeat);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', heartbeat);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId || currentUserId === '1') return;

    const unsubscribe = firestoreService.subscribeNotifications(
      currentUserId,
      unread => {
        setNotifications(unread);
      },
      newest => {
        setNotificationToast(newest);
        notifyBrowser({
          title: newest?.title || 'CRM notification',
          body: newest?.message || '',
          tag: `notification-${newest?.id || ''}`,
          path: newest?.lead_id ? `/leads/${newest.lead_id}` : (newest?.secure_info_request_id ? '/secure-info' : undefined)
        });

        if (notificationToastTimeoutRef.current) {
          clearTimeout(notificationToastTimeoutRef.current);
        }

        notificationToastTimeoutRef.current = setTimeout(() => {
          setNotificationToast(null);
        }, 10000);
      },
      error => {
        console.error('Real-time notification listener failed:', error);
      }
    );

    return () => {
      unsubscribe();

      if (notificationToastTimeoutRef.current) {
        clearTimeout(notificationToastTimeoutRef.current);
      }
    };
  }, [currentUserId]);

  // The old 5-minute "Upcoming Callback" checker was removed: it queried the
  // database every 5 minutes for every user (and, without a composite index,
  // re-read all of an agent's leads each time). Callback reminders now come only
  // from <CallbackReminders /> (sidebar phone icon: 5 min before + when due,
  // with sound and desktop notification), which listens in real time.

  const handleMarkRead = async (id: string) => {
    await firestoreService.markNotificationRead(id);
    fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    if (!currentUserId || notifications.length === 0) return;

    try {
      await firestoreService.markAllNotificationsRead(currentUserId);
      setNotificationToast(null);
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  const closeNotificationToast = () => {
    setNotificationToast(null);

    if (notificationToastTimeoutRef.current) {
      clearTimeout(notificationToastTimeoutRef.current);
    }
  };

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ['Administrator', 'Manager', 'Team Leader', 'Agent', 'Financial Manager'] },
    { name: 'Leads', path: '/leads', icon: Users, roles: ['Administrator', 'Manager', 'Team Leader', 'Agent'] },
    { name: 'JOR', path: '/jor', icon: CheckCircle2, roles: ['Administrator', 'Manager', 'Team Leader', 'Agent'] },
    { name: 'Finance', path: '/finance', icon: DollarSign, roles: ['Administrator', 'Manager', 'Team Leader', 'Financial Manager'] },
    { name: 'Performance', path: '/performance', icon: Trophy, roles: ['Administrator', 'Manager', 'Team Leader'] },
    { name: 'Secure Info', path: '/secure-info', icon: LockKeyhole, roles: ['Administrator', 'Manager', 'Team Leader', 'Agent', 'Financial Manager'] },
    { name: 'Team', path: '/team', icon: UserCog, roles: ['Administrator', 'Team Leader'] },
    { name: 'Lead Files', path: '/imports', icon: FileText, roles: ['Administrator', 'Manager', 'Team Leader'] },
    { name: 'Dispatcher', path: '/dispatcher', icon: Inbox, roles: ['Administrator', 'Manager'] },
    { name: 'Activity', path: '/activity', icon: Activity, roles: ['Administrator', 'Manager'] },
    { name: 'Work Logs', path: '/work-logs', icon: Clock3, roles: ['Administrator', 'Manager', 'Team Leader', 'Financial Manager'] },
    { name: 'Security Logs', path: '/security-logs', icon: ShieldCheck, roles: ['Administrator'] },
    { name: 'Settings', path: '/settings', icon: Settings, roles: ['Administrator'] },
  ];

  const [dbStatus, setDbStatus] = useState<{ 
    db: string; 
    userCount: number; 
    leadCount: number; 
    dbError?: string | null;
    isServerless?: boolean;
  } | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then(res => res.json())
      .then(data => setDbStatus(data))
      .catch(err => console.error('Health check failed:', err));
  }, []);

  const handleLogout = async () => {
    try {
      await firestoreService.logout();
    } catch (err) {
      console.error('Logout failed:', err);
    }
    localStorage.removeItem('userId');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userAvatar');
    localStorage.removeItem('userTeamId');
    localStorage.removeItem('userTeamName');
    window.location.href = '/login';
  };

  return (
    <div className="relative w-64 bg-[#0A0F1C] border-r border-white/5 flex flex-col h-screen">
      <NewYearSidebarLights />
      <div className="p-6 flex items-center justify-between">
        <div className="flex items-center shrink-0">
          <div className="h-9 px-2.5 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <span className="text-white font-bold text-sm tracking-wide">CRM</span>
          </div>
        </div>
        
        <div className="flex items-center space-x-1">
          <button 
            onClick={onOpenChat}
            className="p-2 rounded-lg hover:bg-white/5 text-slate-400 hover:text-blue-400 transition-colors relative"
            title="Team Chat"
          >
            <MessageSquare className="w-5 h-5" />
            {unreadChatCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-amber-400 text-slate-900 text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-[#0A0F1C] animate-pulse">
                {unreadChatCount}
              </span>
            )}
          </button>

          {currentUserId && <CallbackReminders userId={String(currentUserId)} />}
          
          <div className="relative">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors relative"
            >
              <Bell className="w-5 h-5" />
              {notifications.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-[#0A0F1C]">
                  {notifications.length}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute left-0 mt-2 w-80 bg-[#0F172A] border border-white/10 rounded-xl shadow-2xl z-[100] overflow-hidden">
                <div className="p-4 border-b border-white/5 bg-white/[0.02] flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Notifications</h3>
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                      {notifications.length} Unread
                    </span>
                  </div>

                  {notifications.length > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-[10px] text-blue-400 hover:text-blue-300 font-semibold transition-colors whitespace-nowrap"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>
                <div className="max-h-96 overflow-y-auto custom-scrollbar">
                  {notifications.length > 0 ? (
                    notifications.map((n) => (
                      <div key={n.id} className="p-4 border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider">{n.title}</h4>
                          <button 
                            onClick={() => handleMarkRead(n.id)}
                            className="text-[10px] text-slate-500 hover:text-white transition-colors"
                          >
                            Mark as read
                          </button>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed mb-2">{n.message}</p>
                        <div className="flex items-center justify-between">
                          {n.lead_id && (
                            <Link 
                              to={`/leads/${n.lead_id}`}
                              onClick={() => setShowNotifications(false)}
                              className="text-[10px] text-blue-500 hover:underline font-medium"
                            >
                              View Lead
                            </Link>
                          )}
                          {n.secure_info_request_id && (
                            <Link
                              to="/secure-info"
                              onClick={() => setShowNotifications(false)}
                              className="text-[10px] text-blue-500 hover:underline font-medium"
                            >
                              View Secure Info
                            </Link>
                          )}
                          <span className="text-[10px] text-slate-500">
                            {n.createdAt?.toDate ? format(n.createdAt.toDate(), 'h:mm a') : 'Just now'}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center">
                      <Bell className="w-8 h-8 text-slate-700 mx-auto mb-3 opacity-20" />
                      <p className="text-sm text-slate-500 italic">No new notifications</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {notificationToast && (
        <div className="fixed left-6 bottom-6 z-[220] w-[min(390px,calc(100vw-3rem))] bg-[#0F172A] border border-blue-500/25 rounded-2xl shadow-2xl shadow-black/40 overflow-hidden">
          <div className="p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-blue-400" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-[0.16em] font-bold text-blue-400">
                {notificationToast.title || 'Notification'}
              </p>
              <p className="text-sm text-slate-200 mt-1 leading-relaxed">
                {notificationToast.message || ''}
              </p>

              <div className="flex items-center gap-3 mt-3">
                {notificationToast.lead_id && (
                  <Link
                    to={`/leads/${notificationToast.lead_id}`}
                    onClick={closeNotificationToast}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300"
                  >
                    View Lead
                  </Link>
                )}

                {notificationToast.secure_info_request_id && (
                  <Link
                    to="/secure-info"
                    onClick={closeNotificationToast}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300"
                  >
                    Open Secure Info
                  </Link>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={closeNotificationToast}
              className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors shrink-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="h-0.5 bg-blue-500/20">
            <div className="h-full bg-blue-500" />
          </div>
        </div>
      )}

      {(dbStatus?.db === 'memory' || dbStatus?.isServerless) && (
        <div className={cn(
          "mx-4 mb-4 p-2 rounded-lg border",
          dbStatus?.db === 'memory' ? "bg-rose-500/10 border-rose-500/20" : "bg-amber-500/10 border-amber-500/20"
        )}>
          <p className={cn(
            "text-[10px] font-medium leading-tight",
            dbStatus?.db === 'memory' ? "text-rose-400" : "text-amber-400"
          )}>
            {dbStatus?.db === 'memory' 
              ? "⚠️ Database in Memory Mode. Data will be lost!" 
              : "ℹ️ Running on Vercel. Data is ephemeral (lost on restart)."}
          </p>
          {dbStatus?.dbError && (
            <p className="text-[8px] text-rose-300 mt-1 font-mono break-all">
              Error: {dbStatus.dbError}
            </p>
          )}
        </div>
      )}
      
      <nav className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 space-y-1 mt-4">
        {navItems.filter(item => item.roles.includes(currentUserRole)).map((item) => {
          const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
          return (
            <Link
              key={item.name}
              to={item.path}
              className={cn(
                "flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive 
                  ? "bg-blue-600/10 text-blue-500" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              )}
            >
              <item.icon className={cn("w-5 h-5", isActive ? "text-blue-500" : "text-slate-400")} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Up to 3 world clocks, chosen per user */}
      {currentUserId && <WorldClocks userId={String(currentUserId)} />}
      
      {showNotifyPrompt && (
        <div className="mx-4 mb-3 rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-3">
          <p className="text-xs font-semibold text-white">Desktop notifications</p>
          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
            Get alerts for new leads, messages and callbacks even when the CRM tab is in the background.
          </p>
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={handleEnableDesktopNotifications}
              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
            >
              Enable
            </button>
            <button
              type="button"
              onClick={() => { dismissNotifyPrompt(); setShowNotifyPrompt(false); }}
              className="px-2.5 py-1 rounded-md text-slate-400 hover:text-white text-[11px]"
            >
              Not now
            </button>
          </div>
        </div>
      )}

      <div className="p-4 border-t border-white/5">
        <div className="flex items-center space-x-3 px-3 py-2">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={avatarUploading}
              className="relative group block rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-70"
              title="Change profile photo"
            >
              <img
                src={userAvatar}
                alt={userName}
                className="w-8 h-8 rounded-full object-cover"
              />
              <span className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                {avatarUploading ? (
                  <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-white" />
                )}
              </span>
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleAvatarFile}
              className="hidden"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{userName}</p>
            <p className="text-xs text-slate-400 truncate">{displayRole(sessionUser) || currentUserRole}</p>
          </div>
          <button 
            onClick={handleLogout}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        {avatarError && (
          <p className="px-3 mt-1 text-[10px] leading-relaxed text-rose-400">
            {avatarError}
          </p>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sessionUser, setSessionUser] = useState<any>(null);
  const currentUserId = sessionUser?.id || null;
  const currentUserRole = sessionUser?.role || 'Agent';
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  // New-message pop-ups in the bottom-right corner (see ChatToasts below).
  const [chatToasts, setChatToasts] = useState<Array<{ key: string; chatId: string; title: string; body: string; initial: string }>>([]);
  const isChatOpenRef = useRef(false);
  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
  }, [isChatOpen]);

  const dismissChatToast = (key: string) => {
    setChatToasts(prev => prev.filter(t => t.key !== key));
  };

  const pushChatToast = (chat: any) => {
    // Not inside the chat window itself, and not while the chat panel is open.
    if (window.location.pathname.startsWith('/chat-app') || isChatOpenRef.current) return;
    const sender = String(chat.lastMessageSenderName || 'New message');
    const key = `${chat.id}-${chat.lastMessageAt?.toMillis?.() || Date.now()}`;
    const toast = {
      key,
      chatId: String(chat.id),
      title: chat.isDirect ? sender : `${sender} · ${chat.name || 'Group'}`,
      body: String(chat.lastMessage || ''),
      initial: sender.trim().charAt(0).toUpperCase() || '?'
    };
    // One toast per chat (newest replaces older), max 3 on screen.
    setChatToasts(prev => [...prev.filter(t => t.chatId !== toast.chatId), toast].slice(-3));
    window.setTimeout(() => dismissChatToast(key), 7000);
  };
  const openStandaloneChat = (chatIdArg?: unknown) => {
    // Sidebar buttons pass a click event here; only a real string is a chat id.
    const chatId = typeof chatIdArg === 'string' ? chatIdArg : '';
    // One chat window per account. With a shared name, a window left open by the
    // previous account was reused and messages went out under that person's name.
    const popup = window.open(
      chatId ? `/chat-app?chat=${encodeURIComponent(chatId)}` : '/chat-app',
      `camptainm-team-chat-${localStorage.getItem('userId') || ''}`,
      'popup=yes,width=1280,height=860,resizable=yes,scrollbars=yes'
    );

    // Browser popup blocking fallback keeps the existing working in-CRM chat.
    if (!popup) {
      setIsChatOpen(true);
      return;
    }

    popup.focus();
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [showLeadToast, setShowLeadToast] = useState(false);
  const [leadToastMessage, setLeadToastMessage] = useState('');
  const [financeCelebration, setFinanceCelebration] = useState<any>(null);
  const leadToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialLeadLoadRef = useRef(true);
  const previousLeadIdsRef = useRef<Set<string>>(new Set());

  const showLeadAssignmentToast = (message: string) => {
    setLeadToastMessage(message);
    setShowLeadToast(true);
    notifyBrowser({ title: 'New leads', body: message, tag: 'lead-assignment', path: '/leads' });

    if (leadToastTimeoutRef.current) {
      clearTimeout(leadToastTimeoutRef.current);
    }

    leadToastTimeoutRef.current = setTimeout(() => {
      setShowLeadToast(false);
    }, 4000);
  };

  useEffect(() => {
    let cancelled = false;
    let unsubscribeAuth: (() => void) | null = null;

    const startAuthObserver = async () => {
      // Convert any previously persisted LOCAL Firebase session to SESSION
      // persistence before the app decides who is signed in.
      await authPersistenceReady;

      if (cancelled) return;

      unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
        try {
          if (firebaseUser) {
            const resolvedUser = await firestoreService.resolveSessionUser(
              firebaseUser.uid,
              firebaseUser.email || ''
            );

            if (cancelled) return;

            const canonicalUser = resolvedUser || {
              id: firebaseUser.uid,
              email: firebaseUser.email || '',
              role: 'Agent',
              name: firebaseUser.displayName || 'User',
              avatar: `https://i.pravatar.cc/150?u=${firebaseUser.uid}`,
              teamId: '',
              teamName: ''
            };

            setSessionUser(canonicalUser);
            setIsAuthenticated(true);

            // localStorage is only a compatibility cache for existing pages.
            // Firebase Auth UID + resolved Firestore user are the authority.
            localStorage.setItem('userId', String(canonicalUser.id || firebaseUser.uid));
            localStorage.setItem('userRole', canonicalUser.role || 'Agent');
            localStorage.setItem('userName', canonicalUser.name || 'User');
            localStorage.setItem(
              'userAvatar',
              canonicalUser.avatar || `https://i.pravatar.cc/150?u=${firebaseUser.uid}`
            );
            localStorage.setItem('userTeamId', canonicalUser.teamId || '');
            localStorage.setItem('userTeamName', canonicalUser.teamName || '');
            localStorage.setItem(
              'userLeaderTeamIds',
              JSON.stringify(Array.isArray((canonicalUser as any).leaderTeamIds) ? (canonicalUser as any).leaderTeamIds : [])
            );
          } else {
            if (cancelled) return;

            setSessionUser(null);
            setIsAuthenticated(false);

            localStorage.removeItem('userId');
            localStorage.removeItem('userRole');
            localStorage.removeItem('userName');
            localStorage.removeItem('userAvatar');
            localStorage.removeItem('userTeamId');
            localStorage.removeItem('userTeamName');
          }
        } catch (err) {
          console.error('Failed to resolve authenticated CRM user:', err);

          if (!cancelled) {
            setSessionUser(null);
            setIsAuthenticated(false);
          }
        } finally {
          if (!cancelled) {
            setAuthReady(true);
          }
        }
      });
    };

    startAuthObserver();

    return () => {
      cancelled = true;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  // Dashboard "Message" buttons use this event to open the existing ChatPanel.
  useEffect(() => {
    const handleOpenChat = (event: Event) => {
      const chatId = String((event as CustomEvent)?.detail?.chatId || '');
      openStandaloneChat(chatId || undefined);
    };
    window.addEventListener('crm:open-chat', handleOpenChat as EventListener);

    return () => {
      window.removeEventListener('crm:open-chat', handleOpenChat as EventListener);
    };
  }, []);

  useEffect(() => {
    if (isAuthenticated && currentUserId && currentUserId !== '1') {
      chatService.setUserOnline(currentUserId, true);
      
      const handleBeforeUnload = () => {
        chatService.setUserOnline(currentUserId, false);
      };
      
      window.addEventListener('beforeunload', handleBeforeUnload);

      audioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3');

      const lastMessageTimestamps: Record<string, number> = {};
      let isInitialLoad = true;

      const unsubscribe = chatService.getChats(currentUserId, currentUserRole, (chats) => {
        let hasNewIncomingMessage = false;
        let newestIncomingChat: any = null;

        // Chats the user deleted "for me" (and no newer message) are ignored,
        // and muted chats never play a sound or count in the badge.
        const isHiddenForMe = (chat: any) => {
          const hiddenAt = chat.hiddenFor?.[currentUserId];
          if (!hiddenAt?.toMillis) return false;
          return (chat.lastMessageAt?.toMillis?.() || 0) <= hiddenAt.toMillis();
        };
        const isMutedForMe = (chat: any) =>
          Array.isArray(chat.mutedBy) && chat.mutedBy.includes(currentUserId);

        chats.forEach(chat => {
          if (isHiddenForMe(chat) || isMutedForMe(chat)) return;
          if (chat.lastMessageAt && chat.lastMessageSenderId !== currentUserId) {
            const currentTime = chat.lastMessageAt.toMillis?.() || 0;
            const previousTime = lastMessageTimestamps[chat.id] || 0;

            if (currentTime > previousTime) {
              if (!isInitialLoad) {
                hasNewIncomingMessage = true;
                if (!newestIncomingChat || currentTime > (newestIncomingChat.lastMessageAt?.toMillis?.() || 0)) {
                  newestIncomingChat = chat;
                }
              }
              lastMessageTimestamps[chat.id] = currentTime;
            }
          }
        });

        if (hasNewIncomingMessage && newestIncomingChat) {
          const sender = newestIncomingChat.lastMessageSenderName || 'New message';
          notifyBrowser({
            title: newestIncomingChat.isDirect ? sender : `${sender} · ${newestIncomingChat.name || 'Group'}`,
            body: String(newestIncomingChat.lastMessage || ''),
            tag: `chat-${newestIncomingChat.id}`
          });
          pushChatToast(newestIncomingChat);
        }

        if (hasNewIncomingMessage) {
          if (audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(e => console.log("Audio play blocked:", e));
          }
        }

        isInitialLoad = false;

        const unreadCount = chats.filter(c => {
          if (isHiddenForMe(c) || isMutedForMe(c)) return false;
          const counter = c.unread?.[currentUserId];
          if (typeof counter === 'number') return counter > 0;
          return c.lastMessage && !c.lastMessageSeenBy?.includes(currentUserId);
        }).length;
        setUnreadChatCount(unreadCount);
      });

      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        chatService.setUserOnline(currentUserId, false);
        unsubscribe();
      };
    }
  }, [isAuthenticated, currentUserId, currentUserRole]);

  useEffect(() => {
    if (!isAuthenticated || !currentUserId || currentUserId === '1') {
      return;
    }

    const normalizedRole = String(currentUserRole || '').trim().toLowerCase();
    if (normalizedRole !== 'agent') {
      return;
    }

    // Leads.tsx owns the Agent's realtime lead stream while that page is open.
    // Suspending this global assignment listener there prevents two identical
    // Firestore listeners from reading the same Agent lead collection at once.
    // On every other page the global listener remains active, so assignment
    // notifications keep working exactly as before.
    if (location.pathname === '/leads') {
      return;
    }

    const leadsQuery = query(
      collection(db, 'leads'),
      where('assigned_to', '==', currentUserId)
    );

    const unsubscribe = onSnapshot(
      leadsQuery,
      (snapshot) => {
        const currentIds = new Set(snapshot.docs.map((doc) => doc.id));

        if (initialLeadLoadRef.current) {
          previousLeadIdsRef.current = currentIds;
          initialLeadLoadRef.current = false;
          return;
        }

        let newLeadsCount = 0;

        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added' && !previousLeadIdsRef.current.has(change.doc.id)) {
            newLeadsCount += 1;
          }
        });

        if (newLeadsCount > 0) {
          showLeadAssignmentToast(
            newLeadsCount === 1
              ? 'You received 1 new lead'
              : `You received ${newLeadsCount} new leads`
          );
        }

        previousLeadIdsRef.current = currentIds;
      },
      (error) => {
        console.error('Global lead assignment listener failed:', error);
      }
    );

    return () => unsubscribe();
  }, [isAuthenticated, currentUserId, currentUserRole, location.pathname]);

  useEffect(() => {
    return () => {
      if (leadToastTimeoutRef.current) {
        clearTimeout(leadToastTimeoutRef.current);
      }
    };
  }, []);


  useEffect(() => {
    if (!isAuthenticated || !currentUserId) return;

    const listenerStart = Timestamp.fromDate(new Date());
    const celebrationQuery = query(
      collection(db, 'finance_celebrations'),
      where('createdAt', '>=', listenerStart)
    );

    const unsubscribe = onSnapshot(
      celebrationQuery,
      snapshot => {
        snapshot.docChanges().forEach(change => {
          if (change.type !== 'added') return;

          const celebration = { id: change.doc.id, ...change.doc.data() } as any;
          const userTeamId = String(sessionUser?.teamId || '');
          const role = String(currentUserRole || '');
          const leaderDesks: string[] = Array.isArray(sessionUser?.leaderTeamIds)
            ? sessionUser.leaderTeamIds.map(String)
            : [];

          const canSee =
            ['Administrator', 'Manager', 'Financial Manager'].includes(role) ||
            (!!userTeamId && String(celebration.teamId || '') === userTeamId) ||
            (role === 'Team Leader' && leaderDesks.includes(String(celebration.teamId || '')));

          if (!canSee) return;

          setFinanceCelebration(celebration);

          try {
            const audio = new Audio('/deposit-celebration.wav');
            audio.volume = 0.65;
            audio.play().catch(() => {});
          } catch {}

          window.setTimeout(() => {
            setFinanceCelebration(current =>
              current?.id === celebration.id ? null : current
            );
          }, 5000);
        });
      },
      error => console.error('Finance celebration listener failed:', error)
    );

    return () => unsubscribe();
  }, [isAuthenticated, currentUserId, currentUserRole, sessionUser?.teamId]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#050811] flex items-center justify-center text-slate-400">
        Loading CRM session...
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Router>
        {/* Auto logout after 30 min idle: only for Agents (incl. RET Agents) */}
        <IdleLogout enabled={isAuthenticated && currentUserRole === 'Agent'} />
        <Routes>
          <Route
            path="/chat-app"
            element={
              isAuthenticated ? (
                <div className="h-screen w-screen bg-[#050811] text-slate-300 overflow-hidden">
                  <Suspense
                    fallback={
                      <div className="h-full flex items-center justify-center text-sm text-slate-500">
                        Loading Team Chat...
                      </div>
                    }
                  >
                    <ChatPanel isOpen={true} onClose={() => {}} standalone />
                  </Suspense>
                </div>
              ) : (
                <Login />
              )
            }
          />
          <Route path="/login" element={<Login />} />
          <Route
            path="/*"
            element={
              isAuthenticated ? (
                <div className="flex h-screen bg-[#050811] text-slate-300 font-sans selection:bg-blue-500/30 relative">
                  <Sidebar
                    onOpenChat={openStandaloneChat}
                    unreadChatCount={unreadChatCount}
                    sessionUser={sessionUser}
                    onAvatarUpdated={(avatarUrl) => {
                      setSessionUser((previous: any) =>
                        previous ? { ...previous, avatar: avatarUrl } : previous
                      );
                      localStorage.setItem('userAvatar', avatarUrl);
                    }}
                  />

                  {showLeadToast && (
                    <div className="fixed top-8 right-8 z-[150] bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-2xl shadow-emerald-500/30 flex items-center space-x-3 max-w-md">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span className="font-medium text-sm leading-tight">{leadToastMessage}</span>
                    </div>
                  )}

                  {financeCelebration && (
                    <div className="fixed top-8 left-1/2 -translate-x-1/2 z-[180] w-[min(560px,90vw)] bg-gradient-to-r from-emerald-600 to-cyan-600 text-white rounded-2xl shadow-2xl shadow-emerald-500/30 border border-white/20 p-5">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                          <PartyPopper className="w-7 h-7" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs uppercase tracking-[0.2em] font-bold text-white/80">Deposit Approved 🎉</p>
                          <p className="text-xl font-bold mt-1 truncate">
                            {financeCelebration.agentName || 'Agent'} closed ${Number(financeCelebration.amount || 0).toLocaleString()}!
                          </p>
                          <p className="text-xs text-white/75 mt-1">{financeCelebration.teamName || 'CRM Team'} • Congratulations!</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <Suspense fallback={null}>
                    <VoiceAssistant role={currentUserRole} />
                  </Suspense>

                  <main className="flex-1 overflow-auto">
                    <Suspense
                      fallback={
                        <div className="min-h-full flex items-center justify-center text-sm text-slate-500">
                          Loading...
                        </div>
                      }
                    >
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/leads" element={<Leads />} />
                      <Route path="/leads/:id" element={<LeadDetail />} />
                      <Route path="/team" element={<Team />} />
                      <Route path="/dispatcher" element={<Dispatcher />} />
                      <Route path="/jor" element={<JOR />} />
                      <Route path="/activity" element={<ActivityPage />} />
                      <Route path="/imports" element={<Imports />} />
                      <Route
                        path="/finance"
                        element={
                          ['Administrator', 'Manager', 'Team Leader', 'Financial Manager'].includes(currentUserRole)
                            ? <Finance />
                            : <Navigate to="/" replace />
                        }
                      />
                      <Route
                        path="/performance"
                        element={
                          ['Administrator', 'Manager', 'Team Leader'].includes(currentUserRole)
                            ? <Performance />
                            : <Navigate to="/" replace />
                        }
                      />
                      <Route
                        path="/secure-info"
                        element={
                          ['Administrator', 'Manager', 'Team Leader', 'Agent', 'Financial Manager'].includes(currentUserRole)
                            ? <SecureInfo />
                            : <Navigate to="/" replace />
                        }
                      />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/work-logs" element={<WorkLogs />} />
                      <Route path="/security-logs" element={currentUserRole === 'Administrator' ? <SecurityLogs /> : <Navigate to="/" replace />} />
                    </Routes>
                    </Suspense>
                  </main>
                  {isChatOpen && (
                    <Suspense fallback={null}>
                      <ChatPanel isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
                    </Suspense>
                  )}
                </div>
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </Router>

      {/* Chat pop-ups: bottom-right, see-through glass, click to open the chat */}
      {isAuthenticated && chatToasts.length > 0 && (
        <div className="fixed right-5 bottom-5 z-[230] flex flex-col gap-2 w-[min(360px,calc(100vw-2.5rem))] pointer-events-none">
          {chatToasts.map(toast => (
            <div
              key={toast.key}
              role="button"
              tabIndex={0}
              onClick={() => {
                dismissChatToast(toast.key);
                openStandaloneChat(toast.chatId);
              }}
              className="pointer-events-auto cursor-pointer group flex items-start gap-3 p-3.5 rounded-2xl bg-slate-900/55 backdrop-blur-xl border border-white/15 shadow-2xl shadow-black/30 hover:bg-slate-900/75 transition-all animate-in fade-in slide-in-from-bottom-4 duration-300"
            >
              <div className="w-9 h-9 rounded-full bg-blue-500/70 flex items-center justify-center text-sm font-bold text-white shrink-0">
                {toast.initial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{toast.title}</p>
                <p className="text-xs text-slate-200/90 mt-0.5 line-clamp-2 break-words">{toast.body || 'Sent a file'}</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  dismissChatToast(toast.key);
                }}
                className="p-1 rounded-md text-slate-300/70 hover:text-white hover:bg-white/10 shrink-0"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ErrorBoundary>
  );
}
