import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  signInWithPopup,
  signInAnonymously,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection,
  getDocs,
  query,
  where,
  arrayUnion,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  isFirebaseConfigured,
  missingFirebaseEnvKeys,
  CHILDREN_COLLECTION,
  INVITE_CODES_COLLECTION,
} from './firebase';
import {
  Rocket, Star, Trophy, BookOpen, Calculator, Brain, Sparkles,
  Volume2, VolumeX, CheckCircle2, Lock, Flame, Award, Settings,
  ArrowLeft, RotateCcw, Play, HelpCircle, ChevronRight, ChevronLeft, Shield,
  Compass, Calendar, AlertCircle, Trash2, Edit3, Check, X,
  Copy, Link2, UserPlus, LogOut, RefreshCw, Delete, Users,
  Mail, Unlink, Crown, Sun, Gift, Car
} from 'lucide-react';
import {
  buildAcademicCalendar,
  getTodayDateKey,
  getYesterdayDateKey,
  makeDayMissionId,
  MISSIONS_PER_DAY,
  WEEKDAY_SHORT,
} from './curriculum/calendar';
import { getMissionsForDay } from './curriculum/syllabus';
import {
  generateTasksForDayMission,
  validateExpressionTask,
} from './curriculum/taskGenerator';
import { getLessonForMission } from './curriculum/lessons';
import GarageView from './garage/GarageView';
import CarIllustration from './garage/CarIllustration';
import { getCarById, normalizeGarage } from './garage/carsData';
import AdminDailyTracker from './admin/AdminDailyTracker';
import {
  recordDailyMissionSession,
  getChildTodayQuickStatus,
  formatStudyDuration,
} from './admin/dailyProgressUtils';

// ============================================================================
// 1. КОНСТАНТИ АДМІНІСТРАТОРА (FIREBASE ПІДКЛЮЧЕНО В ./firebase.js ЧЕРЕЗ .env)
// ============================================================================
// Єдиний закріплений адміністратор (вхід через Google)
const ADMIN_EMAIL = 'kramarenko.199@gmail.com';

// ============================================================================
// 2. ЗВУКОВІ ЕФЕКТИ (WEB AUDIO API)
// ============================================================================
class SoundManager {
  constructor() {
    this.ctx = null;
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, duration, type = 'sine', volume = 0.14, delay = 0) {
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
      gain.gain.setValueAtTime(volume, this.ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(this.ctx.currentTime + delay);
      osc.stop(this.ctx.currentTime + delay + duration);
    } catch (e) {
      // Ігноруємо помилки аудіо
    }
  }

  playCorrect() {
    this.playTone(523.25, 0.12, 'sine', 0.15, 0);
    this.playTone(659.25, 0.15, 'sine', 0.15, 0.08);
    this.playTone(783.99, 0.22, 'sine', 0.18, 0.16);
  }

  playWrong() {
    this.playTone(270, 0.16, 'triangle', 0.12, 0);
    this.playTone(230, 0.22, 'triangle', 0.12, 0.12);
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      this.playTone(n, 0.22, 'sine', 0.18, idx * 0.11);
    });
  }

  playAchievement() {
    [587.33, 739.99, 880, 1174.66].forEach((n, idx) => {
      this.playTone(n, 0.2, 'triangle', 0.16, idx * 0.09);
    });
  }

  playClick() {
    this.playTone(440, 0.045, 'sine', 0.07, 0);
  }
}

const soundFX = new SoundManager();

// ============================================================================
// 3. КОНСТАНТИ: АВАТАРИ, РАНГИ, СВІТИ (2 КЛАС НУШ) ТА ДОСЯГНЕННЯ
// ============================================================================
const AVATARS = [
  { id: 'astro', emoji: '👨‍🚀', label: 'Космонавт', bg: 'from-blue-500 to-indigo-600' },
  { id: 'robot', emoji: '🤖', label: 'Кібер-бот', bg: 'from-cyan-500 to-teal-600' },
  { id: 'dino', emoji: '🦖', label: 'Космо-дино', bg: 'from-emerald-500 to-green-600' },
  { id: 'fox', emoji: '🦊', label: 'Зоряний Лис', bg: 'from-orange-500 to-amber-600' },
  { id: 'hero', emoji: '🦸‍♂️', label: 'Супергерой', bg: 'from-rose-500 to-pink-600' },
  { id: 'alien', emoji: '👽', label: 'Інопланетянин', bg: 'from-purple-500 to-violet-600' },
];

const RANKS = [
  { id: 'cadet', title: 'Юний Кадет', minXp: 0, icon: '🌱', color: 'from-emerald-400 to-teal-500' },
  { id: 'scout', title: 'Зоряний Слідопит', minXp: 250, icon: '🧭', color: 'from-sky-400 to-blue-500' },
  { id: 'explorer', title: 'Дослідник Планет', minXp: 700, icon: '🔭', color: 'from-indigo-400 to-purple-500' },
  { id: 'pilot', title: 'Космічний Пілот', minXp: 1500, icon: '🛸', color: 'from-violet-500 to-fuchsia-600' },
  { id: 'captain', title: 'Капітан Екіпажу', minXp: 3000, icon: '🚀', color: 'from-amber-400 to-orange-500' },
  { id: 'admiral', title: 'Адмірал Сузір’їв', minXp: 5500, icon: '🌠', color: 'from-pink-500 to-rose-500' },
  { id: 'commander', title: 'Командор Галактики', minXp: 9000, icon: '👑', color: 'from-rose-500 to-amber-500' },
  { id: 'legend', title: 'Легенда 2 Класу', minXp: 14000, icon: '✨', color: 'from-yellow-400 via-amber-500 to-orange-600' },
];

const SUBJECT_BADGES = {
  math: { label: 'Математика', color: 'bg-blue-500/20 text-blue-200 border-blue-400/30' },
  lang: { label: 'Укр. мова', color: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
  logic: { label: 'Світ і Логіка', color: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
};

const ACHIEVEMENTS_LIST = [
  { id: 'first-start', title: 'Перший старт', desc: 'Пройди свою першу місію 2 класу', emoji: '🚀' },
  { id: 'full-day', title: 'Повний день 7/7', desc: 'Виконай усі 7 місій за один день', emoji: '🌟' },
  { id: 'weekend-diligence', title: 'Старанний вихідний', desc: 'Виконай бонусну місію у вихідний день!', emoji: '🎁' },
  { id: 'weekend-hero', title: 'Чемпіон вихідних', desc: 'Пройди всі 7 бонусних місій за вихідний день', emoji: '🏅' },
  { id: 'no-mistakes', title: 'Без жодної помилки', desc: 'Пройди місію на 3 зірки без помилок', emoji: '💎' },
  { id: 'streak-3', title: 'Серія 3 дні', desc: 'Займайся 3 дні поспіль', emoji: '🔥' },
  { id: 'streak-7', title: 'Тиждень без перерв', desc: 'Цілий тиждень занять поспіль!', emoji: '⚡' },
  { id: 'streak-14', title: 'Двотижневий марафон', desc: 'Займайся 14 днів поспіль!', emoji: '🌠' },
  { id: 'missions-35', title: 'Тижнева орбіта', desc: 'Виконай 35 місій у програмі', emoji: '🪐' },
  { id: 'missions-100', title: 'Сотня перемог', desc: 'Виконай 100 місій 2 класу', emoji: '💯' },
  { id: 'stars-100', title: 'Зоряний колекціонер', desc: 'Збери 100 зірок за весь час', emoji: '⭐' },
  { id: 'year-master', title: 'Майстер 2 класу', desc: 'Виконай 300+ місій за навчальний рік!', emoji: '🏆' },
  { id: 'first-car', title: 'Перше авто', desc: 'Купи свою першу машину в Автомагазині!', emoji: '🏎️' },
  { id: 'tuning-master', title: 'Майстер тюнінгу', desc: 'Зміни зовнішній вигляд свого авто в Гаражі!', emoji: '🔧' },
];

// ============================================================================
// 4. ДОПОМІЖНІ ФУНКЦІЇ ТА АНАЛІТИКА КАЛЕНДАРЯ
// ============================================================================
const getTodayStr = () => getTodayDateKey();
const getYesterdayStr = () => getYesterdayDateKey();

const generateInviteCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
};

// Нормалізація Email (прибираємо пробіли, регістр та кириличні літери-двійники; крапки зберігаємо для точного збігу з Google Auth)
const normalizeEmail = (email = '') => {
  const cyrToLat = {
    а: 'a', с: 'c', е: 'e', і: 'i', о: 'o', р: 'p', х: 'x', у: 'y', к: 'k', м: 'm', т: 't',
  };
  return String(email)
    .replace(/\s+/g, '')
    .toLowerCase()
    .replace(/[асеіорхукмт]/g, (ch) => cyrToLat[ch] || ch);
};

const createEmptyChildProfile = (name, avatarId, adminUid, inviteCode, preAssignedEmail = '', adminEmail = '') => ({
  id: `child_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  adminUid,
  adminEmail: adminEmail ? adminEmail.trim().toLowerCase() : '',
  inviteCode,
  childName: name,
  avatarId: avatarId || 'astro',
  childUid: null,
  deviceUids: [],
  childEmail: preAssignedEmail ? preAssignedEmail.trim().toLowerCase() : '',
  childPhotoURL: null,
  stars: 0,
  totalStarsEarned: 0,
  diligenceStars: 0,
  xp: 0,
  streak: 0,
  lastActiveDate: null,
  activityDates: [],
  dailyQuestCompletedDate: null,
  missions: {},
  dailyLog: {},
  achievements: {},
  garage: {
    ownedCars: [],
    activeInstanceId: null,
    tunedOnce: false,
  },
  stats: {
    math: { correct: 0, total: 0 },
    lang: { correct: 0, total: 0 },
    logic: { correct: 0, total: 0 },
  },
  soundEnabled: true,
  createdAt: getTodayStr(),
});

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const getRankForXp = (xp = 0) => {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (xp >= r.minXp) current = r;
  }
  return current;
};

const getWeekDays = (activityDates = []) => {
  const daysLabels = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const todayStr = getTodayStr();
  const res = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    res.push({
      dateStr,
      label: daysLabels[d.getDay()],
      done: activityDates.includes(dateStr),
      isToday: dateStr === todayStr,
    });
  }
  return res;
};

// Статистика виконання місій за конкретний день календаря
const getDayProgress = (missionsMap = {}, dateKey) => {
  let completed = 0;
  let stars = 0;
  for (let slot = 0; slot < MISSIONS_PER_DAY; slot++) {
    const entry = missionsMap?.[makeDayMissionId(dateKey, slot)];
    if (entry?.stars > 0) {
      completed += 1;
      stars += entry.stars;
    }
  }
  return {
    completed,
    total: MISSIONS_PER_DAY,
    stars,
    maxStars: MISSIONS_PER_DAY * 3,
    isFull: completed >= MISSIONS_PER_DAY,
  };
};

// Зведена статистика дитини по всьому 9-місячному навчальному року
const computeChildCurriculumStats = (child, academicCalendar) => {
  const missionsMap = child?.missions || {};
  let totalCompletedMissions = 0;
  let studyMissionsDone = 0;
  let studyMissionsTotal = 0;
  let weekendMissionsDone = 0;
  let fullDaysCount = 0;
  let fullWeekendDaysCount = 0;

  const monthStats = academicCalendar.months.map((m) => {
    let mStudyDone = 0;
    let mStudyTotal = 0;
    let mWeekendDone = 0;
    let mFullDays = 0;

    for (const d of m.days) {
      const dp = getDayProgress(missionsMap, d.dateKey);
      totalCompletedMissions += dp.completed;
      if (dp.isFull) {
        fullDaysCount += 1;
        mFullDays += 1;
      }
      if (d.isWeekend) {
        weekendMissionsDone += dp.completed;
        mWeekendDone += dp.completed;
        if (dp.isFull) fullWeekendDaysCount += 1;
      } else {
        studyMissionsDone += dp.completed;
        studyMissionsTotal += MISSIONS_PER_DAY;
        mStudyDone += dp.completed;
        mStudyTotal += MISSIONS_PER_DAY;
      }
    }

    return {
      index: m.index,
      name: m.name,
      emoji: m.emoji,
      studyDone: mStudyDone,
      studyTotal: mStudyTotal,
      weekendDone: mWeekendDone,
      fullDays: mFullDays,
      pct: mStudyTotal > 0 ? Math.min(100, Math.round((mStudyDone / mStudyTotal) * 100)) : 0,
    };
  });

  const yearProgressPct =
    studyMissionsTotal > 0 ? Math.min(100, Math.round((studyMissionsDone / studyMissionsTotal) * 100)) : 0;

  return {
    totalCompletedMissions,
    studyMissionsDone,
    studyMissionsTotal,
    weekendMissionsDone,
    fullDaysCount,
    fullWeekendDaysCount,
    yearProgressPct,
    monthStats,
  };
};

// ============================================================================
// 6. КОМПОНЕНТ КОНФЕТТІ
// ============================================================================
function ConfettiBurst() {
  const pieces = useMemo(() => {
    const emojis = ['⭐', '🎉', '✨', '🚀', '🌟', '💫', '🪐'];
    return Array.from({ length: 26 }).map((_, i) => ({
      id: i,
      emoji: emojis[i % emojis.length],
      left: `${randomInt(5, 95)}%`,
      delay: `${(Math.random() * 0.7).toFixed(2)}s`,
      duration: `${(1.7 + Math.random() * 1.3).toFixed(2)}s`,
    }));
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <style>{`
        @keyframes fallDown {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(105vh) rotate(360deg); opacity: 0; }
        }
      `}</style>
      {pieces.map((p) => (
        <div
          key={p.id}
          className="absolute text-3xl"
          style={{
            left: p.left,
            top: '-40px',
            animation: `fallDown ${p.duration} ease-in ${p.delay} forwards`,
          }}
        >
          {p.emoji}
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 7. ОСНОВНИЙ КОМПОНЕНТ ДОДАТКУ
// ============================================================================
export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Профілі дітей із Firestore (для адміна — усі; для дитини — лише її профіль)
  const [allChildren, setAllChildren] = useState([]);
  const [childProfile, setChildProfile] = useState(null);
  const [boundChildDocId, setBoundChildDocId] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Режим попереднього перегляду дитини (доступний ЛИШЕ адміністратору)
  const [adminPreviewChildId, setAdminPreviewChildId] = useState(null);

  // Поля входу та стани повідомлень
  const [inviteInput, setInviteInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authInfo, setAuthInfo] = useState('');
  const [dbError, setDbError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [checkingInvite, setCheckingInvite] = useState(false);
  const [urlInviteCode, setUrlInviteCode] = useState(null);

  // Календар 9-місячного навчального року (Вересень – Травень)
  const academicCalendar = useMemo(() => buildAcademicCalendar(new Date()), []);

  // Стан дитячого інтерфейсу (початкова сторінка — поточний день)
  const [childTab, setChildTab] = useState('today'); // 'today' | 'calendar' | 'progress' | 'achievements' | 'play'
  const [selectedDateKey, setSelectedDateKey] = useState(() => academicCalendar.defaultDayKey);
  const [calendarMonthIndex, setCalendarMonthIndex] = useState(
    () => academicCalendar.dayMap[academicCalendar.defaultDayKey]?.monthIndex ?? 0
  );
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [activeMission, setActiveMission] = useState(null);
  const [missionAttempt, setMissionAttempt] = useState(0);
  const [showLessonStep, setShowLessonStep] = useState(false);
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [taskHadMistake, setTaskHadMistake] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [numpadValue, setNumpadValue] = useState('');
  const [exprInput, setExprInput] = useState('');
  const [exprAnswerInput, setExprAnswerInput] = useState('');
  const [exprFocus, setExprFocus] = useState('expr'); // 'expr' | 'answer'
  const [sequenceBuilt, setSequenceBuilt] = useState([]);
  const [missionComplete, setMissionComplete] = useState(null);
  const [sessionStats, setSessionStats] = useState({ math: [0, 0], lang: [0, 0], logic: [0, 0] });
  const [achievementToast, setAchievementToast] = useState(null);

  const selectedDayInfo = useMemo(
    () => academicCalendar.dayMap[selectedDateKey] || academicCalendar.allDays[0],
    [academicCalendar, selectedDateKey]
  );

  const selectedDayMissions = useMemo(
    () => getMissionsForDay(selectedDayInfo),
    [selectedDayInfo]
  );

  const activeLesson = useMemo(
    () => getLessonForMission(activeMission),
    [activeMission]
  );

  // Стан адмін-панелі
  const [selectedAdminChildId, setSelectedAdminChildId] = useState(null);
  const [showAddChildForm, setShowAddChildForm] = useState(false);
  const [newChildName, setNewChildName] = useState('');
  const [newChildEmail, setNewChildEmail] = useState('');
  const [newChildAvatar, setNewChildAvatar] = useState('astro');
  const [copiedId, setCopiedId] = useState(null);
  const [editingChild, setEditingChild] = useState(false);
  const [editNameVal, setEditNameVal] = useState('');
  const [editEmailVal, setEditEmailVal] = useState('');
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'reset' | 'delete' | 'unlink', child }

  const userEmail = useMemo(() => (user?.email ? normalizeEmail(user.email) : ''), [user]);
  const isAdmin = Boolean(user && !user.isAnonymous && userEmail === ADMIN_EMAIL);
  const syncedInviteCodesRef = useRef(new Set());
  const claimingCodeRef = useRef(false);
  const missionStartTimeRef = useRef(null);

  // Очищення параметра ?invite= з адресного рядка після успішної прив’язки
  const clearInviteParamFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('invite')) {
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  };

  // Синхронізація індексу кодів запрошення (викликає лише адміністратор)
  const syncInviteCodeIndex = async (code, profileId, childName) => {
    if (!db || !code || !profileId) return;
    try {
      await setDoc(doc(db, INVITE_CODES_COLLECTION, code.toUpperCase()), {
        profileId,
        childName: childName || '',
      });
    } catch (err) {
      console.error('Помилка збереження коду запрошення:', err);
    }
  };

  const deleteInviteCodeIndex = async (code) => {
    if (!db || !code) return;
    try {
      await deleteDoc(doc(db, INVITE_CODES_COLLECTION, code.toUpperCase()));
    } catch (err) {
      // Ігноруємо, якщо документ вже видалено
    }
  };

  // 1) Читаємо ?invite=КОД з URL при завантаженні
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const inv = params.get('invite');
      if (inv) {
        const clean = inv.replace(/[\s-]+/g, '').toUpperCase();
        if (clean) {
          setUrlInviteCode(clean);
          setInviteInput(clean);
        }
      }
    }
  }, []);

  // 2) Відстеження Google-авторизації Firebase
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setAllChildren([]);
        setChildProfile(null);
        setBoundChildDocId(null);
        setAdminPreviewChildId(null);
        setProfileLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // 3A) Для АДМІНІСТРАТОРА: реальна підписка на всі профілі дітей (+ автосинхронізація індексу кодів)
  useEffect(() => {
    if (!user || !db || !isAdmin) return;
    setProfileLoading(true);
    const colRef = collection(db, CHILDREN_COLLECTION);
    const unsubChildren = onSnapshot(
      colRef,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        setAllChildren(list);
        setProfileLoading(false);
        setDbError('');

        // Гарантуємо, що для всіх наявних профілів існує запис у invite_codes/{code}
        list.forEach((child) => {
          if (!child.inviteCode) return;
          const key = `${child.id}:${child.inviteCode.toUpperCase()}`;
          if (!syncedInviteCodesRef.current.has(key)) {
            syncedInviteCodesRef.current.add(key);
            syncInviteCodeIndex(child.inviteCode, child.id, child.childName);
          }
        });
      },
      (err) => {
        console.error('Помилка читання профілів адміном:', err);
        setDbError('Не вдалося синхронізувати профілі. Перевірте правила безпеки Firestore (firestore.rules).');
        setProfileLoading(false);
      }
    );

    return () => unsubChildren();
  }, [user, isAdmin]);

  // 3B) Підключення профілю дитини за 6-значним кодом (працює І з Google, І без Google через Anonymous Auth)
  const claimProfileByCode = async (rawCode, targetUser = null) => {
    const activeUser = targetUser || user;
    if (!activeUser || !db) return false;
    const activeEmail = activeUser.email ? normalizeEmail(activeUser.email) : '';
    if (!activeUser.isAnonymous && activeEmail === ADMIN_EMAIL) return false;

    const cleanCode = String(rawCode || '').replace(/[\s-]+/g, '').toUpperCase();
    if (cleanCode.length !== 6) {
      setAuthError('Код запрошення має складатися з 6 символів (наприклад, K7M9P2).');
      return false;
    }

    setCheckingInvite(true);
    setAuthError('');
    try {
      const codeSnap = await getDoc(doc(db, INVITE_CODES_COLLECTION, cleanCode));
      if (!codeSnap.exists()) {
        setAuthError('Код запрошення не знайдено. Перевір правильність 6 символів і спробуй ще раз.');
        return false;
      }

      const { profileId } = codeSnap.data() || {};
      if (!profileId) {
        setAuthError('Некоректний код запрошення. Попроси новий код.');
        return false;
      }

      if (activeUser.isAnonymous) {
        // Вхід за кодом БЕЗ Google-акаунта: додаємо UID пристрою в deviceUids
        await updateDoc(doc(db, CHILDREN_COLLECTION, profileId), {
          deviceUids: arrayUnion(activeUser.uid),
          claimedInviteCode: cleanCode,
        });
      } else {
        // Прив’язка Google-акаунта дитини
        await updateDoc(doc(db, CHILDREN_COLLECTION, profileId), {
          childUid: activeUser.uid,
          childEmail: activeEmail,
          childPhotoURL: activeUser.photoURL || null,
          claimedInviteCode: cleanCode,
        });
      }

      setBoundChildDocId(profileId);
      setUrlInviteCode(null);
      setInviteInput('');
      clearInviteParamFromUrl();
      setChildTab('today');
      return true;
    } catch (err) {
      console.error('Помилка підключення за кодом:', err);
      if (err?.code === 'permission-denied') {
        setAuthError(
          activeUser.isAnonymous
            ? 'Не вдалося увійти за кодом. Перевірте, що в Firebase Console оновлено firestore.rules.'
            : 'Цей код уже використано для іншого Google-акаунта або профіль закріплений за іншим Email.'
        );
      } else {
        setAuthError('Не вдалося підключити профіль. Перевір інтернет-з’єднання та спробуй ще раз.');
      }
      return false;
    } finally {
      setCheckingInvite(false);
    }
  };

  // Прямий вхід дитини за 6-значним кодом зі стартового екрана (БЕЗ Google-акаунта!)
  const handleCodeLoginFromLanding = async (e) => {
    e.preventDefault();
    if (!auth) return;
    const cleanCode = String(inviteInput || '').replace(/[\s-]+/g, '').toUpperCase();
    if (cleanCode.length !== 6) {
      setAuthError('Введи 6-значний код запрошення (наприклад, K7M9P2).');
      return;
    }

    setAuthError('');
    setAuthInfo('');
    setDbError('');
    setCheckingInvite(true);
    claimingCodeRef.current = true;
    try {
      const cred = await signInAnonymously(auth);
      const ok = await claimProfileByCode(cleanCode, cred.user);
      if (!ok) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('Помилка анонімного входу за кодом:', err);
      if (err?.code === 'auth/operation-not-allowed' || err?.code === 'auth/admin-restricted-operation') {
        setAuthError(
          'Увімкніть «Anonymous» у Firebase Console → Authentication → Sign-in method, щоб дозволити вхід за кодом без Google.'
        );
      } else {
        setAuthError('Не вдалося увійти за кодом. Перевір інтернет-з’єднання та спробуй ще раз.');
      }
    } finally {
      claimingCodeRef.current = false;
      setCheckingInvite(false);
    }
  };

  // 3C) Для ДИТИНИ: пошук профілю за UID / deviceUids -> за Email -> за ?invite=КОД
  useEffect(() => {
    if (!user || !db || isAdmin || boundChildDocId || claimingCodeRef.current) return;
    let cancelled = false;

    const resolveChildProfile = async () => {
      setProfileLoading(true);
      setDbError('');
      setAuthError('');
      try {
        if (user.isAnonymous) {
          // 1. Якщо пристрій уже входив за кодом — знаходимо його профіль у deviceUids
          const devSnap = await getDocs(
            query(collection(db, CHILDREN_COLLECTION), where('deviceUids', 'array-contains', user.uid))
          );
          if (cancelled) return;
          if (!devSnap.empty) {
            setBoundChildDocId(devSnap.docs[0].id);
            clearInviteParamFromUrl();
            return;
          }
        } else {
          // 1. Шукаємо вже прив’язаний профіль за Google UID
          const uidSnap = await getDocs(
            query(collection(db, CHILDREN_COLLECTION), where('childUid', '==', user.uid))
          );
          if (cancelled) return;
          if (!uidSnap.empty) {
            setBoundChildDocId(uidSnap.docs[0].id);
            clearInviteParamFromUrl();
            return;
          }

          // 2. Шукаємо профіль, у якому email заздалегідь вказано адміном
          if (userEmail) {
            const emailSnap = await getDocs(
              query(collection(db, CHILDREN_COLLECTION), where('childEmail', '==', userEmail))
            );
            if (cancelled) return;
            if (!emailSnap.empty) {
              const matched = emailSnap.docs[0];
              const data = matched.data();
              if (!data.childUid || data.childUid === user.uid) {
                await updateDoc(doc(db, CHILDREN_COLLECTION, matched.id), {
                  childUid: user.uid,
                  childEmail: userEmail,
                  childPhotoURL: user.photoURL || null,
                });
                if (cancelled) return;
                setBoundChildDocId(matched.id);
                clearInviteParamFromUrl();
                return;
              }
            }
          }
        }

        // 3. Якщо є ?invite=КОД у посиланні — підключаємося автоматично
        if (urlInviteCode) {
          const ok = await claimProfileByCode(urlInviteCode, user);
          if (cancelled) return;
          if (ok) return;
        }

        // 4. Профіль ще не підключено — показуємо екран введення 6-значного коду
        setChildProfile(null);
        setProfileLoading(false);
      } catch (err) {
        console.error('Помилка пошуку профілю дитини:', err);
        if (!cancelled) {
          setDbError('Не вдалося підключитися до бази даних. Перевірте інтернет та правила Firestore.');
          setProfileLoading(false);
        }
      }
    };

    resolveChildProfile();
    return () => {
      cancelled = true;
    };
  }, [user, isAdmin, userEmail, boundChildDocId, urlInviteCode]);

  // 3D) Для ДИТИНИ: підписка на свій прив’язаний профіль у реальному часі
  useEffect(() => {
    if (!user || !db || isAdmin || !boundChildDocId) return;
    setProfileLoading(true);
    const ref = doc(db, CHILDREN_COLLECTION, boundChildDocId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() };
          const isAuthorized =
            data.childUid === user.uid ||
            (Array.isArray(data.deviceUids) && data.deviceUids.includes(user.uid));
          if (isAuthorized) {
            setChildProfile(data);
            setDbError('');
          } else {
            // Профіль було відв’язано
            setChildProfile(null);
            setBoundChildDocId(null);
          }
        } else {
          setChildProfile(null);
          setBoundChildDocId(null);
        }
        setProfileLoading(false);
      },
      (err) => {
        console.error('Помилка синхронізації профілю дитини:', err);
        if (err?.code === 'permission-denied') {
          setChildProfile(null);
          setBoundChildDocId(null);
        } else {
          setDbError('Помилка синхронізації прогресу. Перевірте інтернет-з’єднання.');
        }
        setProfileLoading(false);
      }
    );

    return () => unsub();
  }, [user, isAdmin, boundChildDocId]);

  // Збереження профілю дитини в Firestore (з миттєвим оновленням локального стану)
  const saveChildProfile = async (updatedChild) => {
    if (!user || !db || !updatedChild?.id) return false;

    if (isAdmin) {
      setAllChildren((prev) => {
        const exists = prev.some((c) => c.id === updatedChild.id);
        return exists
          ? prev.map((c) => (c.id === updatedChild.id ? { ...c, ...updatedChild } : c))
          : [...prev, updatedChild];
      });
    } else {
      setChildProfile((prev) => (prev?.id === updatedChild.id ? { ...prev, ...updatedChild } : updatedChild));
    }

    try {
      const ref = doc(db, CHILDREN_COLLECTION, updatedChild.id);
      await setDoc(ref, updatedChild, { merge: true });
      setDbError('');
      return true;
    } catch (err) {
      console.error('Помилка збереження профілю:', err);
      setDbError('Не вдалося зберегти зміни в хмару. Перевірте підключення до мережі.');
      return false;
    }
  };

  // Активний профіль учня (для дитини — її власний профіль; для адміна — лише якщо увімкнено перегляд)
  const activeChild = useMemo(() => {
    if (isAdmin) {
      return adminPreviewChildId
        ? allChildren.find((c) => c.id === adminPreviewChildId) || null
        : null;
    }
    return childProfile;
  }, [isAdmin, adminPreviewChildId, allChildren, childProfile]);

  // Жорстке розділення режимів за Google-роллю
  const appMode = useMemo(() => {
    if (!user) return 'landing';
    if (isAdmin) return adminPreviewChildId && activeChild ? 'child' : 'admin';
    return activeChild ? 'child' : 'child-invite';
  }, [user, isAdmin, adminPreviewChildId, activeChild]);

  // Діти поточного адміністратора
  const adminChildren = useMemo(() => {
    if (!isAdmin) return [];
    return allChildren;
  }, [allChildren, isAdmin]);

  // Автовибір першої дитини в адмінці
  useEffect(() => {
    if (appMode === 'admin' && adminChildren.length > 0 && !adminChildren.some((c) => c.id === selectedAdminChildId)) {
      setSelectedAdminChildId(adminChildren[0].id);
    }
  }, [appMode, adminChildren, selectedAdminChildId]);

  const selectedAdminChild = useMemo(
    () => adminChildren.find((c) => c.id === selectedAdminChildId) || null,
    [adminChildren, selectedAdminChildId]
  );

  // Вхід через Google (GoogleAuthProvider / signInWithPopup)
  const handleGoogleSignIn = async () => {
    if (!auth) return;
    setAuthError('');
    setAuthInfo('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Помилка входу через Google:', err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setAuthError('Вхід скасовано. Натисни кнопку ще раз, щоб увійти через Google.');
      } else if (err?.code === 'auth/popup-blocked') {
        setAuthError('Браузер заблокував спливаюче вікно Google-входу. Дозволь спливаючі вікна для цього сайту.');
      } else if (err?.code === 'auth/unauthorized-domain') {
        setAuthError('Цей домен ще не додано у Firebase Console → Authentication → Settings → Authorized domains.');
      } else if (err?.code === 'auth/operation-not-allowed') {
        setAuthError('Увімкніть провайдер Google у Firebase Console → Authentication → Sign-in method.');
      } else {
        setAuthError('Не вдалося увійти через Google. Перевір інтернет-з’єднання та спробуй ще раз.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  // Введення 6-значного коду запрошення дитиною після Google-входу
  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    await claimProfileByCode(inviteInput);
  };

  // Вихід з Google-акаунта
  const handleLogout = async () => {
    try {
      if (auth) await signOut(auth);
    } catch (err) {
      console.error('Помилка виходу:', err);
    }
    setAllChildren([]);
    setChildProfile(null);
    setBoundChildDocId(null);
    setAdminPreviewChildId(null);
    setSelectedAdminChildId(null);
    setChildTab('today');
    setSelectedDateKey(academicCalendar.defaultDayKey);
    setAuthError('');
    setAuthInfo('');
    setDbError('');
  };

  // Створення дитини адміном (+ запис індексу коду запрошення)
  const handleCreateChild = async (e) => {
    e.preventDefault();
    if (!newChildName.trim() || !user || !isAdmin) return;
    const code = generateInviteCode();
    const cleanedEmail = newChildEmail.trim() ? normalizeEmail(newChildEmail) : '';
    const profile = createEmptyChildProfile(
      newChildName.trim(),
      newChildAvatar,
      user.uid,
      code,
      cleanedEmail,
      userEmail
    );
    const saved = await saveChildProfile(profile);
    if (saved) {
      await syncInviteCodeIndex(code, profile.id, profile.childName);
      setAuthInfo(
        `Профіль «${profile.childName}» збережено в хмарі! Код запрошення: ${code}${
          cleanedEmail ? ` • Google Email: ${cleanedEmail}` : ''
        }`
      );
    }
    setSelectedAdminChildId(profile.id);
    setNewChildName('');
    setNewChildEmail('');
    setNewChildAvatar('astro');
    setShowAddChildForm(false);
  };

  // Оновлення коду запрошення дитини адміном
  const handleRefreshInviteCode = async (child) => {
    if (!isAdmin || !child) return;
    const oldCode = child.inviteCode;
    const newCode = generateInviteCode();
    const ok = await saveChildProfile({ ...child, inviteCode: newCode });
    if (ok) {
      if (oldCode) await deleteInviteCodeIndex(oldCode);
      await syncInviteCodeIndex(newCode, child.id, child.childName);
      setAuthInfo(`Код запрошення для «${child.childName}» оновлено: ${newCode}`);
    }
  };

  // Копіювання тексту (Clipboard API з резервним варіантом)
  const copyText = async (text, key) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
    } catch (e) {
      // Ігноруємо помилку копіювання
    }
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ============================================================================
  // 9. ІГРОВА ЛОГІКА ПРОХОДЖЕННЯ МІСІЙ ТА НАРАХУВАННЯ ДОСЯГНЕНЬ
  // ============================================================================
  const openCalendarDay = (dateKey) => {
    const info = academicCalendar.dayMap[dateKey];
    if (!info) return;
    if (activeChild?.soundEnabled) soundFX.playClick();
    setSelectedDateKey(dateKey);
    setCalendarMonthIndex(info.monthIndex);
    setChildTab('today');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const shiftSelectedDay = (delta) => {
    if (!selectedDayInfo) return;
    const next = academicCalendar.allDays[selectedDayInfo.globalIndex + delta];
    if (next) openCalendarDay(next.dateKey);
  };

  const startMission = (mission, attempt = 0, forceLesson = null) => {
    if (!activeChild) return;
    if (activeChild.soundEnabled) soundFX.playClick();
    const generated = generateTasksForDayMission(mission, attempt);
    const lesson = getLessonForMission(mission);
    const prevStars = activeChild.missions?.[mission.id]?.stars || 0;
    const shouldShowLesson =
      Boolean(lesson) &&
      (forceLesson === true || (forceLesson === null && attempt === 0 && prevStars === 0));

    setActiveMission(mission);
    setMissionAttempt(attempt);
    missionStartTimeRef.current = Date.now();
    setShowLessonStep(shouldShowLesson);
    setShowRuleModal(false);
    setTasks(generated);
    setCurrentIdx(0);
    setMistakes(0);
    setTaskHadMistake(false);
    setFeedback(null);
    setNumpadValue('');
    setExprInput('');
    setExprAnswerInput('');
    setExprFocus('expr');
    setSequenceBuilt([]);
    setMissionComplete(null);
    setSessionStats({ math: [0, 0], lang: [0, 0], logic: [0, 0] });
    setChildTab('play');
  };

  const finishMission = async (finalMistakes, finalStats) => {
    if (!activeChild || !activeMission) return;
    const isWeekendBonus = Boolean(activeMission.isWeekendBonus);
    const starsEarned = finalMistakes === 0 ? 3 : finalMistakes <= 2 ? 2 : 1;

    const prevEntry = activeChild.missions?.[activeMission.id];
    const prevStars = prevEntry?.stars || 0;
    const isFirstCompletion = prevStars === 0;
    const improvedStars = Math.max(0, starsEarned - prevStars);

    let bonusStars = 0;
    let diligenceBonus = 0;
    let xpEarned = 0;

    if (isFirstCompletion) {
      diligenceBonus = isWeekendBonus ? starsEarned : 0; // ×2 зірки у вихідний за старанність!
      bonusStars = starsEarned + diligenceBonus;
      xpEarned = isWeekendBonus ? starsEarned * 20 + 35 : starsEarned * 15 + 15;
    } else if (improvedStars > 0) {
      diligenceBonus = isWeekendBonus ? improvedStars : 0;
      bonusStars = improvedStars + diligenceBonus + 1;
      xpEarned = isWeekendBonus ? 35 : 25;
    } else {
      diligenceBonus = isWeekendBonus ? 1 : 0;
      bonusStars = 1 + diligenceBonus;
      xpEarned = isWeekendBonus ? 20 : 15;
    }

    const todayStr = getTodayStr();
    const yesterdayStr = getYesterdayStr();
    const prevDates = activeChild.activityDates || [];
    const newDates = prevDates.includes(todayStr) ? prevDates : [...prevDates, todayStr];

    let newStreak = activeChild.streak || 0;
    if (activeChild.lastActiveDate !== todayStr) {
      newStreak = activeChild.lastActiveDate === yesterdayStr ? newStreak + 1 : 1;
    }

    const nowObj = new Date();
    const elapsedSec = missionStartTimeRef.current
      ? Math.round((nowObj.getTime() - missionStartTimeRef.current) / 1000)
      : 0;

    const { updatedMissionEntry, updatedDailyLog } = recordDailyMissionSession({
      child: activeChild,
      mission: activeMission,
      todayStr,
      now: nowObj,
      starsEarned,
      bonusStars,
      xpEarned,
      finalMistakes,
      finalStats,
      durationSec: elapsedSec,
      isWeekendBonus,
    });

    const updatedMissions = {
      ...(activeChild.missions || {}),
      [activeMission.id]: updatedMissionEntry,
    };

    const prevStats = activeChild.stats || {
      math: { correct: 0, total: 0 },
      lang: { correct: 0, total: 0 },
      logic: { correct: 0, total: 0 },
    };

    const mergedStats = {
      math: {
        correct: (prevStats.math?.correct || 0) + finalStats.math[0],
        total: (prevStats.math?.total || 0) + finalStats.math[1],
      },
      lang: {
        correct: (prevStats.lang?.correct || 0) + finalStats.lang[0],
        total: (prevStats.lang?.total || 0) + finalStats.lang[1],
      },
      logic: {
        correct: (prevStats.logic?.correct || 0) + finalStats.logic[0],
        total: (prevStats.logic?.total || 0) + finalStats.logic[1],
      },
    };

    const newStarsTotal = (activeChild.stars || 0) + bonusStars;
    const newTotalStarsEarned =
      Math.max(activeChild.totalStarsEarned || 0, activeChild.stars || 0) + bonusStars;
    const newDiligenceStars = (activeChild.diligenceStars || 0) + diligenceBonus;
    const newXpTotal = (activeChild.xp || 0) + xpEarned;

    const updatedChildDraft = {
      ...activeChild,
      stars: newStarsTotal,
      totalStarsEarned: newTotalStarsEarned,
      diligenceStars: newDiligenceStars,
      xp: newXpTotal,
      streak: newStreak,
      lastActiveDate: todayStr,
      activityDates: newDates,
      missions: updatedMissions,
      dailyLog: updatedDailyLog,
      stats: mergedStats,
    };

    const summary = computeChildCurriculumStats(updatedChildDraft, academicCalendar);
    const currentDayProg = activeMission.dateKey
      ? getDayProgress(updatedMissions, activeMission.dateKey)
      : { isFull: false };

    const updatedAchievements = { ...(activeChild.achievements || {}) };
    const newlyUnlocked = [];
    const checkAch = (id, condition) => {
      if (condition && !updatedAchievements[id]) {
        updatedAchievements[id] = todayStr;
        const found = ACHIEVEMENTS_LIST.find((a) => a.id === id);
        if (found) newlyUnlocked.push(found);
      }
    };

    checkAch('first-start', summary.totalCompletedMissions >= 1);
    checkAch('full-day', currentDayProg.isFull || summary.fullDaysCount >= 1);
    checkAch('weekend-diligence', isWeekendBonus || summary.weekendMissionsDone >= 1);
    checkAch('weekend-hero', summary.fullWeekendDaysCount >= 1);
    checkAch('no-mistakes', finalMistakes === 0);
    checkAch('streak-3', newStreak >= 3);
    checkAch('streak-7', newStreak >= 7);
    checkAch('streak-14', newStreak >= 14);
    checkAch('missions-35', summary.totalCompletedMissions >= 35);
    checkAch('missions-100', summary.totalCompletedMissions >= 100);
    checkAch('stars-100', newTotalStarsEarned >= 100);
    checkAch('year-master', summary.totalCompletedMissions >= 300);

    const updatedChild = {
      ...updatedChildDraft,
      achievements: updatedAchievements,
    };

    await saveChildProfile(updatedChild);

    if (activeChild.soundEnabled) {
      if (newlyUnlocked.length > 0) soundFX.playAchievement();
      else soundFX.playVictory();
    }

    if (newlyUnlocked.length > 0) {
      setAchievementToast(newlyUnlocked[0]);
      setTimeout(() => setAchievementToast(null), 4000);
    }

    setMissionComplete({
      starsEarned,
      bonusStars,
      diligenceBonus,
      xpEarned,
      isWeekendBonus,
      dayNowFull: currentDayProg.isFull,
    });
  };

  // Оновлення гаража, купівля/продаж авто та тюнінгу із синхронізацією у Firestore
  const handleGarageUpdate = async ({ stars: nextStars, garage: nextGarage, triggerAchievement }) => {
    if (!activeChild) return false;
    const todayStr = getTodayStr();
    const updatedAchievements = { ...(activeChild.achievements || {}) };
    let unlockedBadge = null;

    if (triggerAchievement && !updatedAchievements[triggerAchievement]) {
      updatedAchievements[triggerAchievement] = todayStr;
      unlockedBadge = ACHIEVEMENTS_LIST.find((a) => a.id === triggerAchievement) || null;
    }

    const saved = await saveChildProfile({
      ...activeChild,
      stars: typeof nextStars === 'number' ? nextStars : activeChild.stars || 0,
      totalStarsEarned: Math.max(activeChild.totalStarsEarned || 0, activeChild.stars || 0),
      garage: nextGarage || activeChild.garage,
      achievements: updatedAchievements,
    });

    if (saved && unlockedBadge) {
      setAchievementToast(unlockedBadge);
      setTimeout(() => setAchievementToast(null), 4000);
    }
    return saved;
  };

  const handleCorrectTask = () => {
    const task = tasks[currentIdx];
    const subj = task.subject || 'math';
    const nextStats = {
      ...sessionStats,
      [subj]: [
        sessionStats[subj][0] + (taskHadMistake ? 0 : 1),
        sessionStats[subj][1] + 1,
      ],
    };
    setSessionStats(nextStats);
    if (activeChild?.soundEnabled) soundFX.playCorrect();
    setFeedback({ type: 'correct', text: 'Молодець! Правильна відповідь! 🌟' });

    setTimeout(() => {
      if (currentIdx + 1 < tasks.length) {
        setCurrentIdx((i) => i + 1);
        setTaskHadMistake(false);
        setFeedback(null);
        setNumpadValue('');
        setExprInput('');
        setExprAnswerInput('');
        setExprFocus('expr');
        setSequenceBuilt([]);
      } else {
        finishMission(mistakes, nextStats);
      }
    }, 900);
  };

  const handleWrongTask = (hint) => {
    setMistakes((m) => m + 1);
    setTaskHadMistake(true);
    if (activeChild?.soundEnabled) soundFX.playWrong();
    setFeedback({
      type: 'wrong',
      text: hint ? `Спробуй ще раз! Підказка: ${hint}` : 'Спробуй ще раз — у тебе обов’язково вийде!',
    });
  };

  const handleChoiceAnswer = (option) => {
    if (feedback?.type === 'correct') return;
    const task = tasks[currentIdx];
    if (String(option) === String(task.answer)) {
      handleCorrectTask();
    } else {
      handleWrongTask(task.hint);
    }
  };

  const handleNumpadSubmit = () => {
    if (feedback?.type === 'correct' || !numpadValue) return;
    const task = tasks[currentIdx];
    if (numpadValue.trim() === String(task.answer).trim()) {
      handleCorrectTask();
    } else {
      handleWrongTask(task.hint);
      setNumpadValue('');
    }
  };

  const handleExpressionDigit = (digit) => {
    if (feedback?.type === 'correct') return;
    if (activeChild?.soundEnabled) soundFX.playClick();
    if (exprFocus === 'expr') {
      if (exprInput.length < 18) setExprInput((v) => v + digit);
    } else {
      if (exprAnswerInput.length < 4) setExprAnswerInput((v) => v + digit);
    }
  };

  const handleExpressionOp = (op) => {
    if (feedback?.type === 'correct') return;
    if (activeChild?.soundEnabled) soundFX.playClick();
    setExprFocus('expr');
    setExprInput((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return prev;
      // Якщо в кінці вже є знак дії — замінюємо його новим
      if (/[+\-×:]$/.test(trimmed)) {
        return trimmed.slice(0, -1).trimEnd() + ` ${op} `;
      }
      if (trimmed.length >= 16) return prev;
      return `${trimmed} ${op} `;
    });
  };

  const handleExpressionBackspace = () => {
    if (feedback?.type === 'correct') return;
    if (exprFocus === 'answer') {
      if (exprAnswerInput.length > 0) {
        setExprAnswerInput((v) => v.slice(0, -1));
      } else {
        setExprFocus('expr');
      }
    } else {
      setExprInput((prev) => {
        if (!prev) return '';
        if (prev.endsWith(' ')) return prev.slice(0, -3).trimEnd();
        return prev.slice(0, -1);
      });
    }
  };

  const handleExpressionSubmit = () => {
    if (feedback?.type === 'correct') return;
    const task = tasks[currentIdx];
    const res = validateExpressionTask(exprInput, exprAnswerInput, task);

    if (res.status === 'correct') {
      handleCorrectTask();
      return;
    }

    if (res.status === 'missing-expr') {
      setExprFocus('expr');
      setFeedback({ type: 'wrong', text: res.message });
      return;
    }

    if (res.status === 'missing-answer') {
      if (activeChild?.soundEnabled) soundFX.playClick();
      setExprFocus('answer');
      setFeedback({ type: 'wrong', text: res.message });
      return;
    }

    // Помилка у виразі або у відповіді
    setMistakes((m) => m + 1);
    setTaskHadMistake(true);
    if (activeChild?.soundEnabled) soundFX.playWrong();
    setFeedback({ type: 'wrong', text: res.message });

    if (res.status === 'wrong-answer') {
      setExprAnswerInput('');
      setExprFocus('answer');
    } else {
      setExprFocus('expr');
    }
  };

  const handleSequenceClick = (word) => {
    if (feedback?.type === 'correct') return;
    const task = tasks[currentIdx];
    if (activeChild?.soundEnabled) soundFX.playClick();
    const next = [...sequenceBuilt, word];
    setSequenceBuilt(next);
    if (next.length === task.targetSequence.length) {
      if (next.join('') === task.answer) {
        handleCorrectTask();
      } else {
        handleWrongTask(task.hint);
        setTimeout(() => setSequenceBuilt([]), 700);
      }
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 flex flex-col items-center justify-center p-6 text-white">
        <div className="max-w-lg w-full bg-slate-900/90 border border-amber-400/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
              <Settings className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">Потрібно налаштувати Firebase (.env)</h1>
              <p className="text-xs text-indigo-200 font-medium">
                Академія Пригод: 2 Клас (НУШ)
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Заповніть файл <code className="px-1.5 py-0.5 rounded bg-white/10 text-amber-300 font-bold">.env</code> у корені проєкту значеннями з Firebase Console (за зразком <code className="px-1.5 py-0.5 rounded bg-white/10 text-indigo-200 font-bold">.env.example</code>) і перезапустіть сервер розробки.
          </p>

          <div className="bg-slate-950/80 border border-white/10 rounded-2xl p-4 space-y-2">
            <p className="text-xs font-bold uppercase text-amber-300">Не заповнені змінні:</p>
            <ul className="space-y-1 text-xs font-mono text-rose-300">
              {missingFirebaseEnvKeys.map((k) => (
                <li key={k}>• {k}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (!authReady || (user && profileLoading)) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white gap-4">
        <Rocket className="w-12 h-12 text-amber-400 animate-bounce" />
        <p className="font-black text-indigo-200">Завантаження Академії Пригод...</p>
      </div>
    );
  }

  // ============================================================================
  // 10. СТАРТОВИЙ ЕКРАН (ВХІД ЗА 6-ЗНАЧНИМ КОДОМ БЕЗ GOOGLE АБО ЧЕРЕЗ GOOGLE)
  // ============================================================================
  if (appMode === 'landing') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 flex flex-col items-center justify-center p-4 sm:p-6 text-white relative overflow-hidden">
        <div className="max-w-md w-full space-y-5 relative z-10">
          <div className="text-center space-y-2">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-indigo-950 flex items-center justify-center mx-auto shadow-2xl shadow-amber-500/25">
              <Rocket className="w-11 h-11" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Академія Пригод</h1>
            <p className="text-indigo-200 font-bold text-sm sm:text-base">
              Космічна подорож • Програма 2 класу (НУШ)
            </p>
            {urlInviteCode && (
              <div className="inline-block mt-2 px-4 py-1.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs font-black">
                🎟️ Знайдено код запрошення: {urlInviteCode}
              </div>
            )}
          </div>

          {/* Картка 1: Вхід за 6-значним кодом запрошення (без Google-акаунта) */}
          <form
            onSubmit={handleCodeLoginFromLanding}
            className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 shadow-2xl space-y-4 border-2 border-amber-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/20 text-3xl flex items-center justify-center shrink-0">
                👨‍🚀
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white">Вхід за кодом запрошення</h2>
                <p className="text-xs text-indigo-200 font-medium">
                  Введи 6-значний код — Google-акаунт не потрібен!
                </p>
              </div>
            </div>

            <input
              type="text"
              maxLength={8}
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="Наприклад: K7M9P2"
              className="w-full px-4 py-3.5 rounded-2xl bg-white text-slate-900 font-black tracking-[0.22em] uppercase text-center text-xl focus:outline-none focus:ring-4 focus:ring-amber-400"
            />

            <button
              type="submit"
              disabled={checkingInvite || signingIn}
              className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-base sm:text-lg shadow-lg shadow-orange-500/25 hover:opacity-95 active:scale-95 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Play className="w-5 h-5 fill-current" />
              {checkingInvite ? 'Підключаємо профіль...' : 'Увійти за кодом 🚀'}
            </button>
          </form>

          {/* Розділювач */}
          <div className="flex items-center gap-3 px-2">
            <div className="h-px flex-1 bg-white/15" />
            <span className="text-xs font-bold uppercase text-indigo-300">або</span>
            <div className="h-px flex-1 bg-white/15" />
          </div>

          {/* Картка 2: Вхід через Google */}
          <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-5 shadow-xl space-y-3 border border-white/15">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn || checkingInvite}
              className="w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-base shadow-xl active:scale-95 transition flex items-center justify-center gap-3 disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
                <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              {signingIn ? 'Відкриваємо Google...' : 'Увійти через Google'}
            </button>

            <p className="text-[11px] text-center text-indigo-200/80 font-medium">
              Прогрес, гараж і зірки синхронізуються в хмарі на телефоні, планшеті й ПК.
            </p>
          </div>

          {authInfo && (
            <div className="p-3.5 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-100 text-xs sm:text-sm font-bold text-center">
              {authInfo}
            </div>
          )}

          {authError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-xs sm:text-sm font-bold text-center">
              {authError}
            </div>
          )}

          {dbError && (
            <div className="p-3.5 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-100 text-xs sm:text-sm font-bold text-center">
              ⚠️ {dbError}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 10B. ПРИВ’ЯЗКА ПРОФІЛЮ ДИТИНИ ЗА 6-ЗНАЧНИМ КОДОМ (ЧИСТИЙ ДИТЯЧИЙ ЕКРАН)
  // ============================================================================
  if (appMode === 'child-invite') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 flex flex-col items-center justify-center p-4 sm:p-6 text-white relative overflow-hidden">
        <div className="max-w-md w-full space-y-6 relative z-10">
          <div className="text-center space-y-2">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-indigo-950 flex items-center justify-center mx-auto shadow-2xl shadow-amber-500/25">
              <Rocket className="w-11 h-11" />
            </div>
            <h1 className="text-3xl font-black tracking-tight">Академія Пригод</h1>
            <p className="text-indigo-200 font-bold text-sm">
              Підключи свій космічний профіль! 🌟
            </p>
          </div>

          <form
            onSubmit={handleInviteSubmit}
            className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 shadow-2xl space-y-4 border-2 border-amber-400/60"
          >
            <div className="flex items-center justify-between gap-2 bg-black/25 rounded-2xl px-3.5 py-2.5 border border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-amber-400/60 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-amber-400/20 flex items-center justify-center text-sm shrink-0">
                    👨‍🚀
                  </div>
                )}
                <p className="text-xs font-bold text-indigo-100 truncate">
                  {userEmail || 'Вхід за кодом запрошення'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs font-bold text-indigo-300 hover:text-white flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg hover:bg-white/10 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Змінити
              </button>
            </div>

            <div className="space-y-1.5 text-center pt-1">
              <h2 className="text-lg font-black text-white">Введи 6-значний код запрошення</h2>
              <p className="text-xs text-indigo-200 font-medium">
                Після введення твій Google-акаунт назавжди прив’яжеться до профілю дослідника
              </p>
            </div>

            <input
              type="text"
              maxLength={8}
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="Наприклад: K7M9P2"
              className="w-full px-4 py-3.5 rounded-2xl bg-white text-slate-900 font-black tracking-[0.2em] uppercase text-center text-xl focus:outline-none focus:ring-4 focus:ring-amber-400"
            />

            <button
              type="submit"
              disabled={checkingInvite}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-lg shadow-lg shadow-orange-500/25 hover:opacity-95 active:scale-95 transition flex items-center justify-center gap-2.5 disabled:opacity-60"
            >
              <Play className="w-5 h-5 fill-current" />
              {checkingInvite ? 'Підключаємо профіль...' : 'Полетіли в Академію!'}
            </button>
          </form>

          {authError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-100 text-xs sm:text-sm font-bold text-center">
              {authError}
            </div>
          )}

          {dbError && (
            <div className="p-3.5 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-100 text-xs sm:text-sm font-bold text-center">
              ⚠️ {dbError}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // 11. ПАНЕЛЬ АДМІНІСТРАТОРА (ДЛЯ БАТЬКІВ — МУЛЬТИ-ПРОФІЛІ)
  // ============================================================================
  if (appMode === 'admin') {
    const inviteLink =
      selectedAdminChild && typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}?invite=${selectedAdminChild.inviteCode}`
        : '';

    const selectedSummary = selectedAdminChild
      ? computeChildCurriculumStats(selectedAdminChild, academicCalendar)
      : null;
    const completedCount = selectedSummary?.totalCompletedMissions || 0;
    const progressPct = selectedSummary?.yearProgressPct || 0;

    const sortedLeaderboard = [...adminChildren].sort((a, b) => (b.xp || 0) - (a.xp || 0));

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-12">
        <header className="bg-slate-900/90 backdrop-blur border-b border-white/10 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black leading-tight">Панель Батьків (Адмін)</h1>
                <p className="text-xs text-slate-400">
                  {userEmail}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-bold flex items-center gap-2 transition"
            >
              <LogOut className="w-4 h-4" />
              Вийти
            </button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
          {dbError && (
            <div className="bg-rose-500/15 border border-rose-400/30 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-200 font-bold">
              <span>⚠️ {dbError}</span>
              <button onClick={() => setDbError('')} className="text-rose-300 hover:text-white shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {authInfo && (
            <div className="bg-indigo-500/15 border border-indigo-400/30 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-indigo-200 font-bold">
              <span>ℹ️ {authInfo}</span>
              <button onClick={() => setAuthInfo('')} className="text-indigo-300 hover:text-white shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Заголовок + кнопка Додати дитину */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-white">Ваші дослідники ({adminChildren.length})</h2>
              <p className="text-xs text-slate-400">Додавайте необмежену кількість дітей та стежте за прогресом у реальному часі</p>
            </div>
            <button
              onClick={() => setShowAddChildForm(true)}
              className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black shadow-lg flex items-center gap-2 transition"
            >
              <UserPlus className="w-5 h-5" />
              Додати дитину
            </button>
          </div>

          {/* Форма додавання дитини */}
          {showAddChildForm && (
            <form
              onSubmit={handleCreateChild}
              className="bg-slate-900 rounded-3xl p-6 shadow-xl border-2 border-emerald-500/40 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-black text-white">Новий профіль дитини</h3>
                <button type="button" onClick={() => setShowAddChildForm(false)} className="text-slate-400 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Ім’я дитини *</label>
                  <input
                    type="text"
                    required
                    value={newChildName}
                    onChange={(e) => setNewChildName(e.target.value)}
                    placeholder="Наприклад: Максим"
                    className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-white/15 focus:border-indigo-500 focus:outline-none font-bold text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                    Google Email дитини (необов’язково)
                  </label>
                  <input
                    type="email"
                    value={newChildEmail}
                    onChange={(e) => setNewChildEmail(e.target.value)}
                    placeholder="child@gmail.com (для автовходу)"
                    className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-white/15 focus:border-indigo-500 focus:outline-none font-bold text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Стартовий аватар</label>
                <div className="flex gap-2 flex-wrap">
                  {AVATARS.map((av) => (
                    <button
                      type="button"
                      key={av.id}
                      onClick={() => setNewChildAvatar(av.id)}
                      className={`w-12 h-12 rounded-xl text-2xl flex items-center justify-center border-2 transition ${
                        newChildAvatar === av.id ? 'border-amber-400 bg-indigo-600/40 scale-110' : 'border-white/10 bg-slate-800'
                      }`}
                    >
                      {av.emoji}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black shadow"
              >
                Створити профіль та код запрошення
              </button>
            </form>
          )}

          {/* Картки всіх доданих дітей */}
          {adminChildren.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {adminChildren.map((child) => {
                const av = AVATARS.find((a) => a.id === child.avatarId) || AVATARS[0];
                const isSel = selectedAdminChild?.id === child.id;
                const childSummary = computeChildCurriculumStats(child, academicCalendar);
                const todayQuick = getChildTodayQuickStatus(child, academicCalendar);
                const done = childSummary.totalCompletedMissions;
                const pct = childSummary.yearProgressPct;
                const rank = getRankForXp(child.xp);
                return (
                  <button
                    key={child.id}
                    onClick={() => {
                      setSelectedAdminChildId(child.id);
                      setEditingChild(false);
                    }}
                    className={`p-4 rounded-3xl text-left border-2 transition space-y-3 ${
                      isSel
                        ? 'bg-indigo-900/50 border-amber-400 shadow-lg shadow-indigo-500/20'
                        : 'bg-slate-900 border-white/10 hover:border-indigo-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{av.emoji}</span>
                        <div>
                          <h3 className="font-black text-white text-lg leading-tight">{child.childName}</h3>
                          <p className="text-xs text-indigo-300 font-bold">{rank.icon} {rank.title}</p>
                        </div>
                      </div>
                      <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white/10 text-amber-300">
                        {pct}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                      <span>⭐ {child.stars || 0}</span>
                      <span>✅ {done} міс.</span>
                      <span>🏎️ {normalizeGarage(child.garage).ownedCars.length}</span>
                      <span>🔥 {child.streak || 0} дн.</span>
                    </div>

                    <div
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl truncate ${
                        todayQuick.studiedToday
                          ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/30'
                          : 'bg-white/5 text-slate-400 border border-white/10'
                      }`}
                    >
                      {todayQuick.studiedToday
                        ? `📅 Сьогодні: ${todayQuick.missionsPlayedToday} міс. (план ${todayQuick.todayCurriculumDone}/7)${
                            todayQuick.durationSecToday > 0
                              ? ` • ${formatStudyDuration(todayQuick.durationSecToday)}`
                              : ''
                          }`
                        : '⚪ Сьогодні ще не займався(-лась)'}
                    </div>

                    <div className={`text-xs font-bold px-3 py-1.5 rounded-xl truncate ${
                      child.childUid || (child.deviceUids?.length || 0) > 0
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}>
                      {child.childUid
                        ? `✅ Google: ${child.childEmail || 'Підключено'}`
                        : (child.deviceUids?.length || 0) > 0
                        ? `✅ Вхід за кодом (пристроїв: ${child.deviceUids.length})`
                        : child.childEmail
                        ? `⏳ Очікує входу: ${child.childEmail}`
                        : `⏳ Очікує входу (код: ${child.inviteCode})`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Зведений рейтинг, якщо дітей 2+ */}
          {adminChildren.length >= 2 && (
            <div className="bg-slate-900 rounded-3xl p-5 border border-white/10 space-y-3">
              <h3 className="font-black text-white flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                Зведений рейтинг активності дітей
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {sortedLeaderboard.map((c, idx) => (
                  <div key={c.id} className="flex items-center justify-between bg-white/5 rounded-2xl px-4 py-3 border border-white/10">
                    <div className="flex items-center gap-2.5">
                      <span className="font-black text-amber-400">#{idx + 1}</span>
                      <span className="font-bold text-white">{c.childName}</span>
                    </div>
                    <span className="text-xs font-black text-indigo-300">{c.xp || 0} XP • {c.stars || 0} ⭐</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Якщо ще немає доданих дітей */}
          {adminChildren.length === 0 && !showAddChildForm && (
            <div className="bg-slate-900 rounded-3xl p-10 text-center space-y-4 border border-white/10">
              <Users className="w-14 h-14 text-indigo-400 mx-auto" />
              <h2 className="text-2xl font-black text-white">Додайте першу дитину</h2>
              <p className="text-slate-400 max-w-md mx-auto font-medium text-sm">
                Створіть профіль, вкажіть Google Email дитини або передайте їй 6-значний код запрошення.
              </p>
              <button
                onClick={() => setShowAddChildForm(true)}
                className="px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-black shadow-lg hover:bg-indigo-500 inline-flex items-center gap-2"
              >
                <UserPlus className="w-5 h-5" />
                Створити профіль
              </button>
            </div>
          )}

          {/* Детальна аналітика обраної дитини */}
          {selectedAdminChild && (
            <div className="space-y-6 pt-2">
              <div className="bg-gradient-to-r from-indigo-700 to-purple-800 rounded-3xl p-6 text-white shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-3">
                    <span className="text-4xl">
                      {(AVATARS.find((a) => a.id === selectedAdminChild.avatarId) || AVATARS[0]).emoji}
                    </span>
                    {editingChild ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={editNameVal}
                          onChange={(e) => setEditNameVal(e.target.value)}
                          placeholder="Ім'я"
                          className="px-3 py-1.5 rounded-xl text-slate-900 font-bold text-sm"
                        />
                        <input
                          type="email"
                          value={editEmailVal}
                          onChange={(e) => setEditEmailVal(e.target.value)}
                          placeholder="Google email дитини"
                          className="px-3 py-1.5 rounded-xl text-slate-900 font-bold text-sm"
                        />
                        <button
                          onClick={async () => {
                            if (editNameVal.trim()) {
                              const cleanedEmail = editEmailVal.trim() ? normalizeEmail(editEmailVal) : '';
                              const ok = await saveChildProfile({
                                ...selectedAdminChild,
                                childName: editNameVal.trim(),
                                childEmail: cleanedEmail,
                              });
                              if (ok) {
                                setAuthInfo(
                                  `Зміни для «${editNameVal.trim()}» збережено в хмарі!${
                                    cleanedEmail ? ` Email: ${cleanedEmail}` : ''
                                  }`
                                );
                              }
                            }
                            setEditingChild(false);
                          }}
                          className="p-2 bg-emerald-500 text-slate-950 rounded-xl font-bold"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h2 className="text-2xl font-black">{selectedAdminChild.childName}</h2>
                        <button
                          onClick={() => {
                            setEditNameVal(selectedAdminChild.childName);
                            setEditEmailVal(selectedAdminChild.childEmail || '');
                            setEditingChild(true);
                          }}
                          className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-indigo-200 text-sm font-medium flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    {selectedAdminChild.childEmail || 'Google Email не вказано'}
                  </p>
                </div>

                {/* Блок коду запрошення */}
                <div className="bg-black/25 backdrop-blur rounded-2xl p-4 w-full lg:w-auto space-y-2.5 border border-white/15">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-xs font-bold uppercase text-indigo-200">Код запрошення</span>
                    <button
                      onClick={() => handleRefreshInviteCode(selectedAdminChild)}
                      className="text-xs font-bold text-amber-300 hover:underline flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Оновити
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-2xl font-black tracking-[0.2em] bg-white text-indigo-950 px-4 py-1.5 rounded-xl">
                      {selectedAdminChild.inviteCode}
                    </span>
                    <button
                      onClick={() => copyText(selectedAdminChild.inviteCode, 'code')}
                      className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-sm hover:bg-amber-300 flex items-center gap-1.5"
                    >
                      <Copy className="w-4 h-4" />
                      {copiedId === 'code' ? 'Скопійовано!' : 'Код'}
                    </button>
                    <button
                      onClick={() => copyText(inviteLink, 'link')}
                      className="px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-sm flex items-center gap-1.5"
                    >
                      <Link2 className="w-4 h-4" />
                      {copiedId === 'link' ? 'Скопійовано!' : 'Посилання'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Щоденний трекер прогресу дитини (Календар програми + Журнал дат) */}
              <AdminDailyTracker
                child={selectedAdminChild}
                academicCalendar={academicCalendar}
              />

              {/* Точність по предметах */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { key: 'math', title: 'Математика', emoji: '🪐' },
                  { key: 'lang', title: 'Українська мова та читання', emoji: '📚' },
                  { key: 'logic', title: 'Логіка, Світ та Англійська', emoji: '🌟' },
                ].map((s) => {
                  const st = selectedAdminChild.stats?.[s.key] || { correct: 0, total: 0 };
                  const acc = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
                  return (
                    <div key={s.key} className="bg-slate-900 rounded-2xl p-5 border border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-white">{s.emoji} {s.title}</span>
                        <span className={`font-black text-xl ${acc >= 80 ? 'text-emerald-400' : acc >= 50 ? 'text-amber-400' : 'text-slate-500'}`}>
                          {st.total > 0 ? `${acc}%` : '—'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-medium">
                        Завдань виконано: {st.total} (з 1-ї спроби: {st.correct})
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Рекомендації */}
              <div className="bg-indigo-950/70 border border-indigo-500/30 rounded-3xl p-6 space-y-2">
                <h3 className="font-black text-indigo-200 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-400" />
                  Персональні рекомендації
                </h3>
                <p className="text-sm text-indigo-100 font-medium leading-relaxed">
                  {(() => {
                    const stats = selectedAdminChild.stats || {};
                    const arr = [
                      { name: 'Математику', st: stats.math || { correct: 0, total: 0 } },
                      { name: 'Українську мову та читання', st: stats.lang || { correct: 0, total: 0 } },
                      { name: 'Логіку та Світ', st: stats.logic || { correct: 0, total: 0 } },
                    ].filter((x) => x.st.total > 0);
                    if (arr.length === 0) {
                      return 'Дитина ще не почала проходити місії. Передайте їй посилання-запрошення або код, щоб увійти через Google.';
                    }
                    const weakest = arr.sort((a, b) => a.st.correct / a.st.total - b.st.correct / b.st.total)[0];
                    const acc = Math.round((weakest.st.correct / weakest.st.total) * 100);
                    if (acc < 75) {
                      return `Рекомендуємо додатково потренувати «${weakest.name}» (точність ${acc}%). Спробуйте разом пройти місії, де менше 3 зірок.`;
                    }
                    return `Чудовий результат! Пройдено ${completedCount} місій (повних днів 7/7: ${selectedSummary?.fullDaysCount || 0}, бонусних вихідних місій: ${selectedSummary?.weekendMissionsDone || 0}, річний прогрес ${progressPct}%). Підтримуйте щоденну серію!`;
                  })()}
                </p>
              </div>

              {/* Керування профілем */}
              <div className="bg-slate-900 rounded-3xl p-5 border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-bold text-slate-400">Керування профілем дитини:</span>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => {
                      setAdminPreviewChildId(selectedAdminChild.id);
                      setSelectedDateKey(academicCalendar.defaultDayKey);
                      setChildTab('today');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-sm hover:bg-emerald-500/30 flex items-center gap-1.5"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Переглянути як {selectedAdminChild.childName}
                  </button>
                  {(selectedAdminChild.childUid || (selectedAdminChild.deviceUids?.length || 0) > 0) && (
                    <button
                      onClick={() => setConfirmModal({ type: 'unlink', child: selectedAdminChild })}
                      className="px-4 py-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold text-sm hover:bg-indigo-500/30 flex items-center gap-1.5"
                    >
                      <Unlink className="w-4 h-4" />
                      Відв’язати пристрої
                    </button>
                  )}
                  <button
                    onClick={() => setConfirmModal({ type: 'reset', child: selectedAdminChild })}
                    className="px-4 py-2 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold text-sm hover:bg-amber-500/25 flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Скинути прогрес
                  </button>
                  <button
                    onClick={() => setConfirmModal({ type: 'delete', child: selectedAdminChild })}
                    className="px-4 py-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold text-sm hover:bg-rose-500/25 flex items-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    Видалити
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Модальне вікно підтвердження */}
        {confirmModal && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-white/15 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-center">
              <h3 className="text-xl font-black text-white">
                {confirmModal.type === 'reset'
                  ? 'Скинути прогрес?'
                  : confirmModal.type === 'unlink'
                  ? 'Відв’язати Google-акаунт?'
                  : 'Видалити профіль?'}
              </h3>
              <p className="text-sm text-slate-400 font-medium">
                {confirmModal.type === 'reset'
                  ? `Усі зірки, місії та досягнення для «${confirmModal.child.childName}» будуть обнулені.`
                  : confirmModal.type === 'unlink'
                  ? `Прогрес «${confirmModal.child.childName}» збережеться, але до профілю можна буде підключити інший Google-акаунт.`
                  : `Профіль «${confirmModal.child.childName}» буде видалено назавжди.`}
              </p>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setConfirmModal(null)}
                  className="flex-1 py-3 rounded-xl bg-white/10 text-white font-bold"
                >
                  Скасувати
                </button>
                <button
                  onClick={async () => {
                    if (confirmModal.type === 'reset') {
                      const fresh = createEmptyChildProfile(
                        confirmModal.child.childName,
                        confirmModal.child.avatarId,
                        confirmModal.child.adminUid,
                        confirmModal.child.inviteCode,
                        confirmModal.child.childEmail,
                        confirmModal.child.adminEmail || userEmail || ''
                      );
                      fresh.id = confirmModal.child.id;
                      fresh.childUid = confirmModal.child.childUid;
                      fresh.deviceUids = confirmModal.child.deviceUids || [];
                      fresh.childPhotoURL = confirmModal.child.childPhotoURL;
                      await saveChildProfile(fresh);
                    } else if (confirmModal.type === 'unlink') {
                      const ok = await saveChildProfile({
                        ...confirmModal.child,
                        childUid: null,
                        deviceUids: [],
                        childEmail: '',
                        childPhotoURL: null,
                      });
                      if (ok && confirmModal.child.inviteCode) {
                        await syncInviteCodeIndex(
                          confirmModal.child.inviteCode,
                          confirmModal.child.id,
                          confirmModal.child.childName
                        );
                      }
                    } else {
                      if (db) {
                        const ref = doc(db, CHILDREN_COLLECTION, confirmModal.child.id);
                        await deleteDoc(ref);
                        if (confirmModal.child.inviteCode) {
                          await deleteInviteCodeIndex(confirmModal.child.inviteCode);
                        }
                      }
                      setSelectedAdminChildId(null);
                    }
                    setConfirmModal(null);
                  }}
                  className="flex-1 py-3 rounded-xl bg-rose-600 text-white font-bold"
                >
                  Підтвердити
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // 12. ДИТЯЧИЙ ІГРОВИЙ ІНТЕРФЕЙС (КОСМІЧНА ТЕМА, БЕЗ ЗГАДОК ПРО АДМІНКУ)
  // ============================================================================
  const currentAvatar = AVATARS.find((a) => a.id === activeChild.avatarId) || AVATARS[0];
  const currentRank = getRankForXp(activeChild.xp);
  const nextRank = RANKS[RANKS.findIndex((r) => r.id === currentRank.id) + 1] || null;
  const childSummary = computeChildCurriculumStats(activeChild, academicCalendar);
  const selectedDayProgress = getDayProgress(activeChild.missions || {}, selectedDayInfo.dateKey);
  const isViewingToday = selectedDayInfo.dateKey === academicCalendar.defaultDayKey;
  const calendarMonthObj = academicCalendar.months[calendarMonthIndex] || academicCalendar.months[0];
  const calendarMonthStats = childSummary.monthStats[calendarMonthIndex] || childSummary.monthStats[0];
  const weekDays = getWeekDays(activeChild.activityDates || []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-slate-100 font-sans pb-24 sm:pb-10">
      {/* Панель повернення показується ЛИШЕ адміністратору у режимі перегляду (діти її ніколи не бачать) */}
      {isAdmin && adminPreviewChildId && (
        <div className="bg-indigo-600 text-white px-4 py-2 text-xs sm:text-sm font-bold flex items-center justify-between gap-2">
          <span>👀 Режим перегляду профілю «{activeChild.childName}»</span>
          <button
            onClick={() => {
              setAdminPreviewChildId(null);
              setChildTab('today');
            }}
            className="px-3 py-1 rounded-lg bg-white text-indigo-950 font-black hover:bg-indigo-100 transition shrink-0"
          >
            Назад у Панель Батьків
          </button>
        </div>
      )}

      {achievementToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-bounce border-2 border-white">
          <span className="text-4xl">{achievementToast.emoji}</span>
          <div>
            <p className="text-xs font-black uppercase tracking-wider opacity-80">Нове досягнення!</p>
            <p className="text-lg font-black">{achievementToast.title}</p>
          </div>
        </div>
      )}

      {/* Дитячий Header */}
      <header className="bg-slate-900/80 backdrop-blur-xl border-b border-white/10 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <button
            onClick={() => setShowAvatarModal(true)}
            title="Змінити аватар"
            className="flex items-center gap-2.5 text-left hover:opacity-90 transition"
          >
            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${currentAvatar.bg} flex items-center justify-center text-2xl shadow-lg border-2 border-amber-400/60`}>
              {currentAvatar.emoji}
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black leading-tight text-white">{activeChild.childName}</h1>
              <p className="text-xs text-indigo-300 font-bold">
                {currentRank.icon} {currentRank.title}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-xl font-black text-sm border border-white/10">
              <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
              <span>{activeChild.streak || 0}</span>
            </div>
            <div className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-xl font-black text-sm border border-white/10">
              <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
              <span>{activeChild.stars || 0}</span>
            </div>
            <button
              onClick={() => saveChildProfile({ ...activeChild, soundEnabled: !activeChild.soundEnabled })}
              aria-label="Звук"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
            >
              {activeChild.soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 opacity-60" />}
            </button>
            <button
              onClick={handleLogout}
              title="Вийти з Google-акаунта"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition opacity-80 hover:opacity-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5 вкладок (Десктоп) */}
        {childTab !== 'play' && (
          <nav className="hidden sm:block bg-black/20 border-t border-white/5">
            <div className="max-w-5xl mx-auto px-4 flex gap-2 py-2">
              {[
                { id: 'today', label: 'Сьогодні', icon: Sun },
                { id: 'calendar', label: 'Календар', icon: Calendar },
                { id: 'garage', label: 'Гараж', icon: Car },
                { id: 'progress', label: 'Мій Прогрес', icon: Trophy },
                { id: 'achievements', label: 'Досягнення', icon: Award },
              ].map((item) => {
                const Icon = item.icon;
                const active = childTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (activeChild.soundEnabled) soundFX.playClick();
                      setChildTab(item.id);
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition ${
                      active
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg'
                        : 'text-indigo-200 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {/* ==================== ПОТОЧНИЙ / ОБРАНИЙ ДЕНЬ (7 МІСІЙ) ==================== */}
        {childTab === 'today' && selectedDayInfo && (
          <div className="space-y-6">
            {/* Шапка дня */}
            <div
              className={`rounded-3xl p-5 sm:p-6 shadow-2xl border-2 space-y-4 ${
                selectedDayInfo.isWeekend
                  ? 'bg-gradient-to-br from-amber-600/35 via-fuchsia-900/50 to-indigo-950 border-amber-400/60'
                  : `bg-gradient-to-br ${selectedDayInfo.monthGradient} border-white/20`
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/25 text-white text-xs font-black uppercase">
                      {selectedDayInfo.isWeekend ? (
                        <>
                          <Gift className="w-3.5 h-3.5 text-amber-300" />
                          Бонусний вихідний • ×2 за старанність!
                        </>
                      ) : (
                        <>
                          {selectedDayInfo.monthEmoji} Навчальний день №{selectedDayInfo.studyDayNumber} • 2 клас НУШ
                        </>
                      )}
                    </span>
                    {isViewingToday && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase">
                        Сьогодні
                      </span>
                    )}
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black text-white">
                    {selectedDayInfo.label} • {selectedDayInfo.weekdayFull}
                  </h2>

                  <p className="text-sm text-white/90 font-medium">
                    {selectedDayInfo.isWeekend
                      ? 'Без нового навчального матеріалу — веселі ігрові місії на повторення та кмітливість із подвійними зірками за старанність!'
                      : `${selectedDayInfo.monthName}: ${selectedDayInfo.monthTheme}`}
                  </p>
                </div>

                {/* Навігація по днях + швидкий перехід до Календаря / Сьогодні */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => shiftSelectedDay(-1)}
                    disabled={selectedDayInfo.globalIndex <= 0}
                    title="Попередній день"
                    className="p-2.5 rounded-xl bg-black/25 hover:bg-black/40 text-white disabled:opacity-35 transition"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  {!isViewingToday && (
                    <button
                      type="button"
                      onClick={() => openCalendarDay(academicCalendar.defaultDayKey)}
                      className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm transition"
                    >
                      Сьогодні
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonthIndex(selectedDayInfo.monthIndex);
                      setChildTab('calendar');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition"
                  >
                    <Calendar className="w-4 h-4" />
                    Календар
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftSelectedDay(1)}
                    disabled={selectedDayInfo.globalIndex >= academicCalendar.allDays.length - 1}
                    title="Наступний день"
                    className="p-2.5 rounded-xl bg-black/25 hover:bg-black/40 text-white disabled:opacity-35 transition"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Прогрес-бар 7 місій дня */}
              <div className="bg-black/25 rounded-2xl p-3.5 space-y-2 border border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
                  <span className="text-white">
                    {selectedDayProgress.isFull
                      ? '🎉 Усі 7 місій цього дня виконано! Можеш перепройти будь-яку на 3 зірки!'
                      : `Прогрес дня: виконано ${selectedDayProgress.completed} з ${MISSIONS_PER_DAY} місій`}
                  </span>
                  <span className="text-amber-300 font-black">
                    ⭐ {selectedDayProgress.stars} / {selectedDayProgress.maxStars}
                  </span>
                </div>
                <div className="h-3.5 bg-black/35 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 rounded-full transition-all duration-500"
                    style={{ width: `${Math.round((selectedDayProgress.completed / MISSIONS_PER_DAY) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Сітка 7 місій на цей день */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedDayMissions.map((mission) => {
                const stars = activeChild.missions?.[mission.id]?.stars || 0;
                const subjBadge = SUBJECT_BADGES[mission.subject] || SUBJECT_BADGES.logic;
                return (
                  <div
                    key={mission.id}
                    className={`backdrop-blur rounded-3xl p-5 border-2 transition flex flex-col justify-between gap-4 ${
                      stars === 3
                        ? 'bg-emerald-500/10 border-emerald-400/40'
                        : mission.isWeekendBonus
                        ? 'bg-amber-500/5 border-amber-400/25 hover:border-amber-400/60'
                        : 'bg-white/5 border-white/10 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${mission.gradient} flex items-center justify-center text-3xl shrink-0 shadow-lg`}>
                        {mission.emoji}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="text-xs font-extrabold text-amber-400 uppercase">
                            {mission.isWeekendBonus ? `Бонус ${mission.missionNumber}` : `Місія ${mission.missionNumber}`}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            mission.isWeekendBonus
                              ? 'bg-amber-400/20 text-amber-200 border-amber-400/40'
                              : subjBadge.color
                          }`}>
                            {mission.isWeekendBonus ? '🎁 За старанність' : subjBadge.label}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-white leading-snug">{mission.title}</h3>
                        <p className="text-sm text-indigo-200 font-medium mt-0.5">{mission.desc}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-6 h-6 ${s <= stars ? 'text-amber-400 fill-amber-400' : 'text-white/15 fill-white/15'}`}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        {!mission.isWeekendBonus && (
                          <button
                            type="button"
                            onClick={() => startMission(mission, stars > 0 ? 1 : 0, true)}
                            title="Спочатку переглянути міні-урок"
                            className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-100 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition"
                          >
                            <BookOpen className="w-4 h-4 text-amber-300" />
                            Урок
                          </button>
                        )}
                        <button
                          onClick={() => startMission(mission, stars > 0 ? 1 : 0)}
                          className={`px-5 py-2.5 rounded-xl font-black text-white bg-gradient-to-r ${mission.gradient} shadow-lg hover:opacity-95 active:scale-95 transition flex items-center gap-1.5`}
                        >
                          {stars === 0 ? 'Старт' : stars < 3 ? 'Покращити' : 'Повторити'}
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== КАЛЕНДАР (9 МІСЯЦІВ: ВЕРЕСЕНЬ – ТРАВЕНЬ) ==================== */}
        {childTab === 'calendar' && calendarMonthObj && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
                  <Calendar className="w-7 h-7 text-amber-400" />
                  Календар 2 класу ({academicCalendar.academicYearLabel})
                </h2>
                <p className="text-sm text-indigo-200 font-medium">
                  Обери будь-який день, щоб пройти пропущені місії або перепройти їх на 3 зірки
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCalendarDay(academicCalendar.defaultDayKey)}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-lg transition"
              >
                Перейти на сьогодні
              </button>
            </div>

            {/* Перемикач 9 місяців */}
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
              {academicCalendar.months.map((m) => {
                const ms = childSummary.monthStats[m.index];
                const isSel = m.index === calendarMonthIndex;
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => {
                      if (activeChild.soundEnabled) soundFX.playClick();
                      setCalendarMonthIndex(m.index);
                    }}
                    className={`p-2.5 rounded-2xl border-2 text-center transition flex flex-col items-center gap-0.5 ${
                      isSel
                        ? `bg-gradient-to-br ${m.gradient} text-white border-amber-300 shadow-lg scale-[1.02]`
                        : 'bg-white/5 border-white/10 hover:border-indigo-400/50 text-slate-200'
                    }`}
                  >
                    <span className="text-xl">{m.emoji}</span>
                    <span className="text-xs font-black truncate w-full">{m.name}</span>
                    <span className={`text-[10px] font-bold ${isSel ? 'text-white/90' : 'text-amber-300'}`}>
                      {ms?.pct || 0}%
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Опис обраного місяця */}
            <div className={`bg-gradient-to-r ${calendarMonthObj.gradient} rounded-3xl p-5 text-white shadow-xl space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xl sm:text-2xl font-black">
                    {calendarMonthObj.emoji} {calendarMonthObj.name} {calendarMonthObj.year}
                  </h3>
                  <p className="text-sm text-white/90 font-medium">{calendarMonthObj.theme}</p>
                </div>
                <div className="text-right text-xs sm:text-sm font-black bg-black/25 px-3.5 py-2 rounded-2xl">
                  <p>Будніх місій: {calendarMonthStats.studyDone} / {calendarMonthStats.studyTotal}</p>
                  <p className="text-amber-300">🎁 Вихідних місій: {calendarMonthStats.weekendDone}</p>
                </div>
              </div>
              <div className="h-3 bg-black/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-500"
                  style={{ width: `${calendarMonthStats.pct}%` }}
                />
              </div>
            </div>

            {/* Легенда */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-indigo-200">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" /> Сьогодні
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block" /> Повний день (7/7)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-sky-400 inline-block" /> У процесі (1–6/7)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-fuchsia-400 inline-block" /> 🎁 Вихідний (бонус за старанність)
              </span>
            </div>

            {/* Сітка календаря Пн–Нд */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-3 sm:p-5 space-y-3">
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
                {WEEKDAY_SHORT.map((wd, i) => (
                  <div
                    key={wd}
                    className={`text-xs font-black uppercase py-1 ${
                      i >= 5 ? 'text-amber-300' : 'text-indigo-300'
                    }`}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {Array.from({ length: calendarMonthObj.firstWeekday }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-2xl bg-white/[0.02]" />
                ))}

                {calendarMonthObj.days.map((d) => {
                  const dp = getDayProgress(activeChild.missions || {}, d.dateKey);
                  const isTodayCell = d.dateKey === academicCalendar.todayKey;
                  const isSelectedCell = d.dateKey === selectedDateKey;

                  let cellClass = 'bg-slate-900/70 border-white/10 hover:border-indigo-400 text-slate-200';
                  if (dp.isFull) {
                    cellClass = 'bg-emerald-500/20 border-emerald-400/70 hover:border-emerald-300 text-emerald-100';
                  } else if (dp.completed > 0) {
                    cellClass = 'bg-sky-500/20 border-sky-400/60 hover:border-sky-300 text-sky-100';
                  } else if (d.isWeekend) {
                    cellClass = 'bg-fuchsia-500/10 border-fuchsia-400/30 hover:border-amber-400 text-amber-100';
                  }

                  return (
                    <button
                      key={d.dateKey}
                      type="button"
                      onClick={() => openCalendarDay(d.dateKey)}
                      className={`h-16 sm:h-20 rounded-2xl border-2 p-1.5 sm:p-2 flex flex-col justify-between text-left transition active:scale-95 relative ${cellClass} ${
                        isTodayCell ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-950' : ''
                      } ${isSelectedCell && !isTodayCell ? 'border-amber-300' : ''}`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-sm sm:text-base font-black leading-none">{d.day}</span>
                        {d.isWeekend ? (
                          <span className="text-[11px] leading-none" title="Бонусний вихідний">🎁</span>
                        ) : dp.isFull ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : null}
                      </div>

                      <div className="space-y-1 w-full">
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span className={dp.completed > 0 ? 'text-white' : 'text-slate-400'}>
                            {dp.completed}/{MISSIONS_PER_DAY}
                          </span>
                          {dp.stars > 0 && (
                            <span className="hidden sm:inline text-amber-300">⭐{dp.stars}</span>
                          )}
                        </div>
                        <div className="h-1.5 bg-black/30 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              dp.isFull ? 'bg-emerald-400' : d.isWeekend ? 'bg-amber-400' : 'bg-sky-400'
                            }`}
                            style={{ width: `${Math.round((dp.completed / MISSIONS_PER_DAY) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== ГАРАЖ, АВТОМАГАЗИН І ТЮНІНГ ==================== */}
        {childTab === 'garage' && (
          <GarageView
            activeChild={activeChild}
            onUpdateProfile={handleGarageUpdate}
            soundFX={soundFX}
          />
        )}

        {/* ==================== ПРОХОДЖЕННЯ МІСІЇ (+ МІНІ-УРОК У БУДНІ) ==================== */}
        {childTab === 'play' && activeMission && (
          <div className="max-w-2xl mx-auto">
            {showLessonStep && activeLesson ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => {
                      setShowLessonStep(false);
                      setChildTab('today');
                    }}
                    className="flex items-center gap-1.5 text-white hover:text-amber-300 font-bold bg-white/10 px-4 py-2 rounded-xl border border-white/15"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    До місій дня
                  </button>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-black uppercase">
                    <BookOpen className="w-4 h-4" />
                    Крок 1: Вивчаємо тему
                  </span>
                </div>

                <div className="bg-white text-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl border-4 border-amber-400/70 space-y-6">
                  <div className="flex items-start gap-4">
                    <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${activeMission.gradient} flex items-center justify-center text-4xl shrink-0 shadow-lg`}>
                      {activeMission.emoji}
                    </div>
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-extrabold uppercase mb-1">
                        📖 Міні-урок • {selectedDayInfo?.monthName}
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-black text-indigo-950 leading-tight">
                        {activeLesson.title}
                      </h2>
                      <p className="text-sm sm:text-base text-slate-600 font-medium mt-1">
                        {activeLesson.intro}
                      </p>
                    </div>
                  </div>

                  {/* Правила */}
                  <div className="bg-indigo-50/80 border-2 border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-2.5">
                    <p className="text-xs font-black uppercase text-indigo-700 tracking-wide">
                      Запам’ятай головне:
                    </p>
                    <ul className="space-y-2">
                      {activeLesson.rules.map((rule, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm sm:text-base font-bold text-slate-800">
                          <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Наочні приклади / словничок */}
                  {activeLesson.examples?.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-black uppercase text-slate-500 tracking-wide">
                        ✨ Приклади:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activeLesson.examples.map((ex, idx) => (
                          <div
                            key={idx}
                            className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-3.5 space-y-1"
                          >
                            <p className="text-lg font-black text-indigo-800">{ex.expr}</p>
                            <p className="text-xs sm:text-sm font-semibold text-slate-600">{ex.explain}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Секрет космонавта */}
                  {activeLesson.tip && (
                    <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-start gap-3">
                      <span className="text-2xl leading-none">💡</span>
                      <p className="text-sm font-bold text-amber-950">{activeLesson.tip}</p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (activeChild.soundEnabled) soundFX.playCorrect();
                      setShowLessonStep(false);
                    }}
                    className={`w-full py-4 px-6 rounded-2xl bg-gradient-to-r ${activeMission.gradient} text-white font-black text-lg sm:text-xl shadow-xl hover:opacity-95 active:scale-95 transition flex items-center justify-center gap-2.5`}
                  >
                    <Play className="w-6 h-6 fill-current" />
                    Усе зрозуміло — Почати місію! 🚀
                  </button>
                </div>
              </div>
            ) : missionComplete ? (
              <div className="bg-white text-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl border-4 border-amber-400 text-center space-y-6">
                <ConfettiBurst />
                <div className="text-6xl animate-bounce">🏆</div>
                <div>
                  <h2 className="text-3xl font-black text-indigo-900">Місію виконано!</h2>
                  <p className="text-slate-600 font-medium mt-1">Неймовірна робота, {activeChild.childName}!</p>
                  {missionComplete.isWeekendBonus && (
                    <div className="inline-flex items-center gap-1.5 mt-3 px-3.5 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs font-black">
                      🎁 Бонус вихідного дня за старанність: +{missionComplete.diligenceBonus} ⭐!
                    </div>
                  )}
                  {missionComplete.dayNowFull && (
                    <div className="inline-flex items-center gap-1.5 mt-2 px-3.5 py-1.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-black">
                      🌟 Усі 7 місій цього дня виконано!
                    </div>
                  )}
                </div>
                <div className="flex justify-center gap-3 py-2">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-14 h-14 ${s <= missionComplete.starsEarned ? 'text-amber-400 fill-amber-400 scale-110' : 'text-slate-200 fill-slate-200'}`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
                    <p className="text-xs font-bold text-amber-700 uppercase">Зірки</p>
                    <p className="text-2xl font-black text-amber-600">+{missionComplete.bonusStars} ⭐</p>
                  </div>
                  <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4">
                    <p className="text-xs font-bold text-indigo-700 uppercase">Досвід</p>
                    <p className="text-2xl font-black text-indigo-600">+{missionComplete.xpEarned} XP</p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                  <button
                    onClick={() => startMission(activeMission, missionAttempt + 1, false)}
                    className="px-6 py-3.5 rounded-2xl border-2 border-indigo-200 text-indigo-700 font-bold hover:bg-indigo-50 flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-5 h-5" />
                    Ще раз (нові завдання)
                  </button>
                  <button
                    onClick={() => setChildTab('today')}
                    className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-black shadow-lg"
                  >
                    До місій дня 🚀
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <button
                    onClick={() => setChildTab('today')}
                    className="flex items-center gap-1.5 text-white hover:text-amber-300 font-bold bg-white/10 px-3.5 py-2 rounded-xl border border-white/15 shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Вийти
                  </button>
                  <div className="flex-1 bg-white/15 h-4 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-amber-400 to-emerald-400 h-full transition-all duration-500 rounded-full"
                      style={{ width: `${((currentIdx + 1) / tasks.length) * 100}%` }}
                    />
                  </div>
                  <span className="font-black text-amber-300 text-sm shrink-0">{currentIdx + 1} / {tasks.length}</span>
                  {activeLesson && (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeChild.soundEnabled) soundFX.playClick();
                        setShowRuleModal(true);
                      }}
                      className="flex items-center gap-1.5 text-amber-200 hover:text-white font-bold bg-amber-400/20 hover:bg-amber-400/30 px-3 py-2 rounded-xl border border-amber-400/40 text-xs sm:text-sm shrink-0 transition"
                    >
                      <BookOpen className="w-4 h-4" />
                      Правило
                    </button>
                  )}
                </div>

                {/* Модальне вікно «Підглянути правило» під час місії */}
                {showRuleModal && activeLesson && (
                  <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white text-slate-800 rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl border-4 border-amber-400 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-xs font-extrabold uppercase text-indigo-600">📖 Правило-підказка</span>
                          <h3 className="text-xl font-black text-indigo-950">{activeLesson.title}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowRuleModal(false)}
                          className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <ul className="space-y-2 bg-indigo-50 rounded-2xl p-4 border border-indigo-200">
                        {activeLesson.rules.map((r, i) => (
                          <li key={i} className="text-sm font-bold text-slate-800 flex items-start gap-2">
                            <span className="text-indigo-600 font-black">•</span>
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>

                      {activeLesson.examples?.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {activeLesson.examples.map((ex, i) => (
                            <div key={i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                              <p className="font-black text-indigo-800 text-sm">{ex.expr}</p>
                              <p className="text-xs font-semibold text-slate-600 mt-0.5">{ex.explain}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {activeLesson.tip && (
                        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs sm:text-sm font-bold text-amber-950">
                          💡 {activeLesson.tip}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowRuleModal(false)}
                        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black transition"
                      >
                        Зрозуміло, повернутися до завдання!
                      </button>
                    </div>
                  </div>
                )}

                {tasks[currentIdx] && (
                  <div className="bg-white text-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl border-4 border-indigo-400/40 space-y-6">
                    <div className="text-center space-y-4">
                      <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-extrabold uppercase">
                        {activeMission.emoji} {activeMission.title}
                      </span>

                      {tasks[currentIdx].readingText && (
                        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 sm:p-5 text-left text-base sm:text-lg font-bold text-slate-800 leading-relaxed">
                          {tasks[currentIdx].readingText}
                        </div>
                      )}

                      <h2 className="text-xl sm:text-2xl font-black text-slate-800">{tasks[currentIdx].prompt}</h2>

                      <div className={`py-3 px-2 select-none ${tasks[currentIdx].visualSize || 'text-5xl'}`}>
                        {tasks[currentIdx].visual}
                      </div>
                    </div>

                    {tasks[currentIdx].type === 'expression' && (
                      <div className="max-w-sm mx-auto space-y-4">
                        <p className="text-xs font-extrabold uppercase tracking-wide text-center text-indigo-600">
                          ✍️ Спочатку склади вираз, а потім впиши відповідь:
                        </p>

                        {/* Поля «Вираз = Відповідь» */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setExprFocus('expr')}
                            className={`flex-1 min-h-[60px] px-3 py-2 rounded-2xl border-2 flex flex-col items-center justify-center transition ${
                              exprFocus === 'expr'
                                ? 'bg-indigo-50 border-indigo-500 ring-4 ring-indigo-200'
                                : 'bg-slate-100 border-slate-200 hover:border-indigo-300'
                            }`}
                          >
                            <span className="text-[10px] font-extrabold uppercase text-slate-400">Вираз</span>
                            <span className="text-2xl sm:text-3xl font-black text-indigo-900 leading-tight">
                              {exprInput || <span className="text-slate-300 text-lg">напр. 12 - 5</span>}
                            </span>
                          </button>

                          <span className="text-3xl font-black text-slate-400 shrink-0">=</span>

                          <button
                            type="button"
                            onClick={() => setExprFocus('answer')}
                            className={`w-24 sm:w-28 min-h-[60px] px-2 py-2 rounded-2xl border-2 flex flex-col items-center justify-center transition shrink-0 ${
                              exprFocus === 'answer'
                                ? 'bg-emerald-50 border-emerald-500 ring-4 ring-emerald-200'
                                : 'bg-slate-100 border-slate-200 hover:border-emerald-300'
                            }`}
                          >
                            <span className="text-[10px] font-extrabold uppercase text-slate-400">
                              Відповідь{tasks[currentIdx].unit ? ` (${tasks[currentIdx].unit})` : ''}
                            </span>
                            <span className="text-2xl sm:text-3xl font-black text-emerald-700 leading-tight">
                              {exprAnswerInput || <span className="text-slate-300">?</span>}
                            </span>
                          </button>
                        </div>

                        {/* Кнопки математичних знаків + кнопка «=» для переходу до відповіді */}
                        <div className="flex items-center justify-center gap-2">
                          {(tasks[currentIdx].allowedOps || ['+', '-', '×', ':']).map((op) => (
                            <button
                              key={op}
                              type="button"
                              onClick={() => handleExpressionOp(op)}
                              className="flex-1 py-2.5 rounded-2xl bg-indigo-100 hover:bg-indigo-200 border-2 border-indigo-300 text-2xl font-black text-indigo-800 active:scale-95 transition"
                            >
                              {op}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              if (activeChild?.soundEnabled) soundFX.playClick();
                              setExprFocus('answer');
                            }}
                            title="Перейти до введення відповіді"
                            className={`flex-1 py-2.5 rounded-2xl border-2 text-2xl font-black active:scale-95 transition ${
                              exprFocus === 'answer'
                                ? 'bg-amber-400 border-amber-500 text-slate-950'
                                : 'bg-amber-100 hover:bg-amber-200 border-amber-300 text-amber-800'
                            }`}
                          >
                            =
                          </button>
                        </div>

                        {/* Цифрова клавіатура */}
                        <div className="grid grid-cols-3 gap-2.5">
                          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                            <button
                              key={digit}
                              type="button"
                              onClick={() => handleExpressionDigit(digit)}
                              className="py-3.5 rounded-2xl bg-slate-50 hover:bg-indigo-50 border-2 border-slate-200 text-2xl font-black text-slate-800 active:scale-95 transition"
                            >
                              {digit}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={handleExpressionBackspace}
                            className="py-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-600 flex items-center justify-center active:scale-95 transition"
                          >
                            <Delete className="w-6 h-6" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExpressionDigit('0')}
                            className="py-3.5 rounded-2xl bg-slate-50 hover:bg-indigo-50 border-2 border-slate-200 text-2xl font-black text-slate-800 active:scale-95 transition"
                          >
                            0
                          </button>
                          <button
                            type="button"
                            onClick={handleExpressionSubmit}
                            className="py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-lg flex items-center justify-center active:scale-95 transition shadow"
                          >
                            OK
                          </button>
                        </div>
                      </div>
                    )}

                    {tasks[currentIdx].type === 'numpad' && (
                      <div className="max-w-xs mx-auto space-y-4">
                        <div className="h-16 rounded-2xl bg-slate-100 border-2 border-indigo-300 flex items-center justify-center text-4xl font-black text-indigo-800">
                          {numpadValue || <span className="text-slate-300">?</span>}
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                            <button
                              key={digit}
                              onClick={() => {
                                if (activeChild.soundEnabled) soundFX.playClick();
                                if (numpadValue.length < 3) setNumpadValue((v) => v + digit);
                              }}
                              className="py-3.5 rounded-2xl bg-slate-50 hover:bg-indigo-50 border-2 border-slate-200 text-2xl font-black text-slate-800 active:scale-95 transition"
                            >
                              {digit}
                            </button>
                          ))}
                          <button
                            onClick={() => setNumpadValue((v) => v.slice(0, -1))}
                            className="py-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-600 flex items-center justify-center active:scale-95 transition"
                          >
                            <Delete className="w-6 h-6" />
                          </button>
                          <button
                            onClick={() => {
                              if (activeChild.soundEnabled) soundFX.playClick();
                              if (numpadValue.length < 3) setNumpadValue((v) => v + '0');
                            }}
                            className="py-3.5 rounded-2xl bg-slate-50 hover:bg-indigo-50 border-2 border-slate-200 text-2xl font-black text-slate-800 active:scale-95 transition"
                          >
                            0
                          </button>
                          <button
                            onClick={handleNumpadSubmit}
                            className="py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-lg flex items-center justify-center active:scale-95 transition shadow"
                          >
                            OK
                          </button>
                        </div>
                      </div>
                    )}

                    {tasks[currentIdx].type === 'sequence' && (
                      <div className="space-y-4">
                        <div className="flex justify-center gap-2 flex-wrap min-h-[56px]">
                          {tasks[currentIdx].targetSequence.map((_, i) => (
                            <div
                              key={i}
                              className={`px-4 h-14 rounded-2xl border-2 flex items-center justify-center text-lg font-black ${
                                sequenceBuilt[i]
                                  ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                                  : 'bg-slate-100 border-dashed border-slate-300 text-slate-400'
                              }`}
                            >
                              {sequenceBuilt[i] || `${i + 1}. ?`}
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          {tasks[currentIdx].options.map((w) => (
                            <button
                              key={w}
                              disabled={sequenceBuilt.includes(w)}
                              onClick={() => handleSequenceClick(w)}
                              className={`py-3.5 px-3 rounded-2xl border-2 text-lg font-black transition ${
                                sequenceBuilt.includes(w)
                                  ? 'bg-slate-100 text-slate-300 border-slate-100'
                                  : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-800 active:scale-95'
                              }`}
                            >
                              {w}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {(tasks[currentIdx].type === 'choice' ||
                      (!tasks[currentIdx].type && tasks[currentIdx].options?.length > 0)) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {tasks[currentIdx].options.map((opt, idx) => {
                          const isLong = String(opt).length > 18;
                          const letter = ['А', 'Б', 'В', 'Г'][idx] || `${idx + 1}`;
                          return (
                            <button
                              key={`${opt}-${idx}`}
                              onClick={() => handleChoiceAnswer(opt)}
                              className={`py-4 px-4 rounded-2xl bg-slate-50 hover:bg-indigo-50 border-2 border-slate-200 hover:border-indigo-400 text-slate-800 font-black shadow-sm active:scale-95 transition flex items-center gap-3 ${
                                isLong ? 'text-left text-base sm:text-lg' : 'justify-center text-xl'
                              }`}
                            >
                              {isLong && (
                                <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-black flex items-center justify-center shrink-0">
                                  {letter}
                                </span>
                              )}
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {feedback && (
                      <div
                        className={`p-4 rounded-2xl font-bold text-center text-base flex items-center justify-center gap-2 ${
                          feedback.type === 'correct'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}
                      >
                        {feedback.type === 'correct' ? (
                          <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-600" />
                        ) : (
                          <HelpCircle className="w-6 h-6 shrink-0 text-amber-600" />
                        )}
                        <span>{feedback.text}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== МІЙ ПРОГРЕС ==================== */}
        {childTab === 'progress' && (
          <div className="space-y-6">
            <div className={`bg-gradient-to-r ${currentRank.color} rounded-3xl p-6 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4`}>
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-3xl bg-white/25 flex items-center justify-center text-5xl">
                  {currentRank.icon}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase opacity-90">Твій космічний ранг</p>
                  <h2 className="text-3xl font-black">{currentRank.title}</h2>
                  <p className="text-sm font-semibold opacity-95">{activeChild.xp} XP • {activeChild.stars} ⭐</p>
                </div>
              </div>
              {nextRank && (
                <div className="bg-black/20 rounded-2xl p-4 w-full sm:w-64">
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span>До «{nextRank.title}»</span>
                    <span>{activeChild.xp} / {nextRank.minXp} XP</span>
                  </div>
                  <div className="h-3 bg-black/30 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full"
                      style={{
                        width: `${Math.min(100, Math.round(((activeChild.xp - currentRank.minXp) / (nextRank.minXp - currentRank.minXp)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-center">
                <p className="text-xs font-bold text-indigo-300 uppercase">Місій пройдено</p>
                <p className="text-2xl font-black text-white mt-1">{childSummary.totalCompletedMissions}</p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-center">
                <p className="text-xs font-bold text-emerald-300 uppercase">Повних днів 7/7</p>
                <p className="text-2xl font-black text-emerald-400 mt-1">{childSummary.fullDaysCount}</p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-center">
                <p className="text-xs font-bold text-amber-300 uppercase">🎁 За старанність</p>
                <p className="text-2xl font-black text-amber-400 mt-1">+{activeChild.diligenceStars || 0} ⭐</p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-center">
                <p className="text-xs font-bold text-orange-300 uppercase">Серія днів</p>
                <p className="text-2xl font-black text-orange-400 mt-1">🔥 {activeChild.streak || 0}</p>
              </div>
            </div>

            {(() => {
              const g = normalizeGarage(activeChild.garage);
              const mainCar = g.ownedCars.find((c) => c.instanceId === g.activeInstanceId);
              if (!mainCar) return null;
              const model = getCarById(mainCar.carId);
              return (
                <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-5 border-2 border-amber-400/40 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
                  <div className="w-full sm:w-56 shrink-0 bg-black/30 rounded-2xl p-2 border border-white/10">
                    <CarIllustration
                      carId={mainCar.carId}
                      paint={mainCar.paint}
                      wheels={mainCar.wheels}
                      spoiler={mainCar.spoiler}
                      neon={mainCar.neon}
                      decal={mainCar.decal}
                      className="w-full h-24"
                    />
                  </div>
                  <div className="flex-1 text-center sm:text-left">
                    <p className="text-xs font-extrabold uppercase text-amber-400">🏎️ Моє головне авто</p>
                    <h3 className="text-xl font-black text-white">{model.name}</h3>
                    <p className="text-xs text-indigo-200 font-medium">
                      У твоєму гаражі авто: {g.ownedCars.length}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChildTab('garage')}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition shrink-0"
                  >
                    У Гараж →
                  </button>
                </div>
              );
            })()}

            <div className="bg-white/5 rounded-3xl p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white">🚀 Прогрес за 9 місяців 2 класу</h3>
                <span className="text-2xl font-black text-amber-400">{childSummary.yearProgressPct}%</span>
              </div>
              <div className="h-4 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-400 rounded-full transition-all duration-700"
                  style={{ width: `${childSummary.yearProgressPct}%` }}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                {childSummary.monthStats.map((ms) => (
                  <button
                    key={ms.index}
                    type="button"
                    onClick={() => {
                      setCalendarMonthIndex(ms.index);
                      setChildTab('calendar');
                    }}
                    className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl p-3 text-left transition space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-sm font-black">
                      <span>{ms.emoji} {ms.name}</span>
                      <span className="text-amber-300">{ms.pct}%</span>
                    </div>
                    <div className="h-2 bg-black/30 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 rounded-full"
                        style={{ width: `${ms.pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-indigo-300 font-semibold">
                      Будні: {ms.studyDone}/{ms.studyTotal} • 🎁 Вихідні: {ms.weekendDone}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white/5 rounded-3xl p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-amber-400" />
                  <h3 className="text-lg font-black text-white">Календар активності</h3>
                </div>
                <span className="bg-orange-500/20 text-orange-300 border border-orange-500/30 px-3 py-1 rounded-full font-black text-sm">
                  🔥 {activeChild.streak || 0} дн. поспіль
                </span>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {weekDays.map((d) => (
                  <div
                    key={d.dateStr}
                    className={`flex flex-col items-center p-2.5 rounded-2xl border-2 ${
                      d.done
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : d.isToday
                        ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                        : 'bg-white/5 border-white/10 text-slate-500'
                    }`}
                  >
                    <span className="text-xs font-bold">{d.label}</span>
                    <div className="mt-1.5">
                      {d.done ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                      ) : (
                        <div className="w-6 h-6 rounded-full border-2 border-dashed border-white/20" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== ДОСЯГНЕННЯ ==================== */}
        {childTab === 'achievements' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black text-white">🏅 Мої досягнення</h2>
              <p className="text-sm text-indigo-300 font-medium">
                Відкрито {Object.keys(activeChild.achievements || {}).length} з {ACHIEVEMENTS_LIST.length} бейджів
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ACHIEVEMENTS_LIST.map((ach) => {
                const unlockedDate = activeChild.achievements?.[ach.id];
                const isUnlocked = Boolean(unlockedDate);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-3xl p-5 border-2 flex items-start gap-4 ${
                      isUnlocked ? 'bg-white/10 border-amber-400/60 shadow-lg' : 'bg-white/5 border-white/10 opacity-50'
                    }`}
                  >
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 ${isUnlocked ? 'bg-amber-400/20' : 'bg-white/10'}`}>
                      {isUnlocked ? ach.emoji : <Lock className="w-6 h-6 text-slate-400" />}
                    </div>
                    <div>
                      <h3 className="font-black text-white">{ach.title}</h3>
                      <p className="text-sm text-indigo-200 font-medium mt-0.5">{ach.desc}</p>
                      {isUnlocked && <p className="text-xs font-bold text-amber-400 mt-1.5">Відкрито: {unlockedDate}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Модальне вікно вибору аватара */}
      {showAvatarModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-indigo-500/40 rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-white">✨ Обери свого героя</h3>
              <button onClick={() => setShowAvatarModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {AVATARS.map((av) => {
                const selected = activeChild.avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    onClick={() => {
                      if (activeChild.soundEnabled) soundFX.playCorrect();
                      saveChildProfile({ ...activeChild, avatarId: av.id });
                      setShowAvatarModal(false);
                    }}
                    className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-1.5 transition ${
                      selected
                        ? `bg-gradient-to-br ${av.bg} text-white border-amber-400 shadow-lg`
                        : 'bg-white/5 border-white/10 hover:border-indigo-400 text-slate-200'
                    }`}
                  >
                    <span className="text-4xl">{av.emoji}</span>
                    <span className="font-bold text-xs">{av.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Мобільна навігація дитини (5 вкладок, без батьківського розділу) */}
      {childTab !== 'play' && (
        <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur border-t border-white/10 px-1 py-2 flex justify-around z-30">
          {[
            { id: 'today', label: 'Сьогодні', icon: Sun },
            { id: 'calendar', label: 'Календар', icon: Calendar },
            { id: 'garage', label: 'Гараж', icon: Car },
            { id: 'progress', label: 'Прогрес', icon: Trophy },
            { id: 'achievements', label: 'Нагороди', icon: Award },
          ].map((item) => {
            const Icon = item.icon;
            const active = childTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (activeChild.soundEnabled) soundFX.playClick();
                  setChildTab(item.id);
                }}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[11px] font-bold ${
                  active ? 'text-amber-400 bg-white/10' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}