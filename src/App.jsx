import React, { useState, useEffect, useMemo } from 'react';
import {
  signInWithPopup,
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
  ArrowLeft, RotateCcw, Play, HelpCircle, ChevronRight, Shield,
  Compass, Calendar, AlertCircle, Trash2, Edit3, Check, X,
  Copy, Link2, UserPlus, LogOut, RefreshCw, Delete, Users,
  Mail, Unlink, Crown, Sun
} from 'lucide-react';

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
  { id: 'scout', title: 'Зоряний Слідопит', minXp: 120, icon: '🧭', color: 'from-sky-400 to-blue-500' },
  { id: 'explorer', title: 'Дослідник Планет', minXp: 280, icon: '🔭', color: 'from-indigo-400 to-purple-500' },
  { id: 'pilot', title: 'Космічний Пілот', minXp: 480, icon: '🛸', color: 'from-violet-500 to-fuchsia-600' },
  { id: 'captain', title: 'Капітан Екіпажу', minXp: 720, icon: '🚀', color: 'from-amber-400 to-orange-500' },
  { id: 'commander', title: 'Командор Галактики', minXp: 1000, icon: '👑', color: 'from-rose-500 to-amber-500' },
];

const MODULES = [
  {
    id: 'math',
    title: 'Планета Математики',
    subtitle: 'Математика • 2 клас',
    icon: Calculator,
    emoji: '🪐',
    gradient: 'from-blue-500 to-indigo-600',
    lightBg: 'bg-blue-50',
    missions: [
      { id: 'math-1', title: 'Рахунок до 20 (Турбо-старт)', desc: 'Додавання і віднімання з переходом через десяток', emoji: '⚡' },
      { id: 'math-2', title: 'Числа до 100', desc: 'Десятки, одиниці та порівняння чисел', emoji: '💯' },
      { id: 'math-3', title: 'Дії до 100 (без переходу)', desc: 'Приклади типу 42+25 та 68-34', emoji: '➕' },
      { id: 'math-4', title: 'Дії до 100 (з переходом)', desc: 'Приклади типу 37+8, 52-9, 46+27', emoji: '🔥' },
      { id: 'math-5', title: 'Величини, час і геометрія', desc: 'см/дм/м, гривні, годинник та периметр', emoji: '📏' },
      { id: 'math-6', title: 'Таблиця множення (2–5)', desc: 'Множення і просте ділення на 2, 3, 4, 5', emoji: '✖️' },
      { id: 'math-7', title: 'Космічні задачі (1–2 дії)', desc: 'Текстові задачі рівня 2 класу', emoji: '🎯' },
    ],
  },
  {
    id: 'lang',
    title: 'Галактика Слова',
    subtitle: 'Українська мова та читання',
    icon: BookOpen,
    emoji: '📚',
    gradient: 'from-emerald-500 to-teal-600',
    lightBg: 'bg-emerald-500/20',
    missions: [
      { id: 'lang-1', title: 'Звуки та букви', desc: 'Голосні, приголосні та звуковий аналіз', emoji: '🔤' },
      { id: 'lang-2', title: 'Склади, наголос і перенос', desc: 'Наголошений склад, перенос, апостроф і «ь»', emoji: '👏' },
      { id: 'lang-3', title: 'Велика буква та знаки', desc: 'Знаки (. ? !) та власні назви України', emoji: '❗' },
      { id: 'lang-5', title: 'Читання з розумінням', desc: 'Цікаві тексти та запитання за змістом', emoji: '📖' },
      { id: 'lang-4', title: 'Речення, слова та значення', desc: 'Головні слова, частини мови, антоніми й синоніми', emoji: '🧩' },
    ],
  },
  {
    id: 'logic',
    title: 'Сузір’я Логіки і Світу',
    subtitle: 'Логіка, ЯДС та Англійська',
    icon: Brain,
    emoji: '🌟',
    gradient: 'from-amber-500 to-orange-600',
    lightBg: 'bg-amber-50',
    missions: [
      { id: 'logic-1', title: 'Логіка та закономірності', desc: 'Числові ряди, зайве та кмітливість', emoji: '🧠' },
      { id: 'logic-2', title: 'Я досліджую світ', desc: 'Природа, ПДР, безпека та символи України', emoji: '🌍' },
      { id: 'logic-3', title: 'Англійська база', desc: 'Кольори, числа до 20, сім’я, тварини', emoji: '🇬🇧' },
    ],
  },
];

const ALL_MISSIONS = MODULES.flatMap((m) => m.missions.map((mis) => ({ ...mis, moduleId: m.id })));

const ACHIEVEMENTS_LIST = [
  { id: 'first-start', title: 'Перший старт', desc: 'Пройди свою першу місію 2 класу', emoji: '🚀' },
  { id: 'no-mistakes', title: 'Без жодної помилки', desc: 'Пройди місію на 3 зірки без помилок', emoji: '💎' },
  { id: 'daily-hero', title: 'Герой дня', desc: 'Виконай «Місію дня»', emoji: '☀️' },
  { id: 'streak-3', title: 'Серія 3 дні', desc: 'Займайся 3 дні поспіль', emoji: '🔥' },
  { id: 'streak-7', title: 'Серія 7 днів', desc: 'Цілий тиждень занять без перерви!', emoji: '⚡' },
  { id: 'hundred-lord', title: 'Володар сотні', desc: 'Пройди всі місії з числами до 100', emoji: '💯' },
  { id: 'mult-master', title: 'Майстер множення', desc: 'Пройди місію «Таблиця множення»', emoji: '✖️' },
  { id: 'word-expert', title: 'Знавець слів', desc: 'Пройди 3 місії у Галактиці Слова', emoji: '🦉' },
  { id: 'space-reader', title: 'Космічний читач', desc: 'Пройди місію «Читання з розумінням»', emoji: '📖' },
  { id: 'polyglot', title: 'Юний поліглот', desc: 'Пройди місію «Англійська база»', emoji: '🇬🇧' },
  { id: 'stars-30', title: 'Зоряний колекціонер', desc: 'Збери 30 зірок', emoji: '⭐' },
  { id: 'universal-hero', title: 'Універсальний герой', desc: 'Пройди всі 15 місій 2 класу!', emoji: '🏆' },
];

// ============================================================================
// 4. ДОПОМІЖНІ ФУНКЦІЇ
// ============================================================================
const getTodayStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getYesterdayStr = () => {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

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
  childEmail: preAssignedEmail ? preAssignedEmail.trim().toLowerCase() : '',
  childPhotoURL: null,
  stars: 0,
  xp: 0,
  streak: 0,
  lastActiveDate: null,
  activityDates: [],
  dailyQuestCompletedDate: null,
  missions: {},
  achievements: {},
  stats: {
    math: { correct: 0, total: 0 },
    lang: { correct: 0, total: 0 },
    logic: { correct: 0, total: 0 },
  },
  soundEnabled: true,
  createdAt: getTodayStr(),
});

const shuffle = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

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

const makeNumOptions = (correct, min = 0, max = 100) => {
  const set = new Set([correct]);
  while (set.size < 4) {
    const delta = shuffle([-10, -2, -1, 1, 2, 10])[0];
    const cand = correct + delta;
    if (cand >= min && cand <= max && cand !== correct) {
      set.add(cand);
    } else {
      const r = randomInt(min, max);
      if (r !== correct) set.add(r);
    }
  }
  return shuffle(Array.from(set).map(String));
};

// ============================================================================
// 5. ГЕНЕРАТОР ЗАВДАНЬ ДЛЯ 2 КЛАСУ (НУШ) — ПО 6 ЗАВДАНЬ НА МІСІЮ
// ============================================================================
function generateTasksForMission(missionId) {
  if (missionId === 'math-1') {
    // Рахунок до 20 з переходом через десяток (мікс choice та numpad)
    const pairs = [
      { a: 8, b: 7, op: '+' },
      { a: 15, b: 8, op: '-' },
      { a: 9, b: 6, op: '+' },
      { a: 13, b: 7, op: '-' },
      { a: 7, b: 5, op: '+' },
      { a: 14, b: 6, op: '-' },
      { a: 8, b: 6, op: '+' },
      { a: 16, b: 9, op: '-' },
    ];
    return shuffle(pairs).slice(0, 6).map((p, idx) => {
      const ans = p.op === '+' ? p.a + p.b : p.a - p.b;
      const hint =
        p.op === '+'
          ? `Доповни ${p.a} до 10 (додай ${10 - p.a}), а потім додай решту ${p.b - (10 - p.a)}.`
          : `Відніми від ${p.a} спочатку ${p.a - 10} (до 10), а потім ще ${p.b - (p.a - 10)}.`;
      return {
        type: idx % 2 === 1 ? 'numpad' : 'choice',
        subject: 'math',
        prompt: idx % 2 === 1 ? 'Введи відповідь на клавіатурі:' : 'Обчисли приклад:',
        visual: `${p.a} ${p.op} ${p.b} = ?`,
        visualSize: 'text-5xl font-black text-indigo-700',
        options: makeNumOptions(ans, 1, 20),
        answer: String(ans),
        hint,
      };
    });
  }

  if (missionId === 'math-2') {
    const pool = [
      { type: 'choice', prompt: 'Скільки десятків у числі 74?', visual: '74', answer: '7', options: ['7', '4', '70', '11'], hint: 'Перша цифра зліва у двоцифровому числі показує десятки.' },
      { type: 'choice', prompt: 'Скільки одиниць у числі 58?', visual: '58', answer: '8', options: ['8', '5', '50', '13'], hint: 'Остання цифра справа показує одиниці.' },
      { type: 'numpad', prompt: 'Запиши число, в якому 6 десятків і 3 одиниці:', visual: '6 дес. + 3 од.', answer: '63', hint: '60 + 3 = 63.' },
      { type: 'choice', prompt: 'Порівняй числа: 49 ⬜ 51', visual: '49  ⬜  51', answer: '<', options: ['>', '<', '='], hint: 'У числі 49 — 4 десятки, а в 51 — 5 десятків. 49 менше за 51.' },
      { type: 'choice', prompt: 'Порівняй числа: 82 ⬜ 79', visual: '82  ⬜  79', answer: '>', options: ['>', '<', '='], hint: '8 десятків більше, ніж 7 десятків.' },
      { type: 'numpad', prompt: 'Яке число стоїть між 89 і 91?', visual: '89, ❓, 91', answer: '90', hint: 'Після 89 йде кругле число 90.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'math',
      visualSize: 'text-5xl font-black text-blue-700',
      options: t.options ? shuffle(t.options) : [],
    }));
  }

  if (missionId === 'math-3') {
    const examples = [
      { a: 42, b: 25, op: '+' },
      { a: 68, b: 34, op: '-' },
      { a: 50, b: 37, op: '+' },
      { a: 89, b: 40, op: '-' },
      { a: 31, b: 46, op: '+' },
      { a: 75, b: 23, op: '-' },
    ];
    return shuffle(examples).map((e, idx) => {
      const ans = e.op === '+' ? e.a + e.b : e.a - e.b;
      return {
        type: idx % 2 === 1 ? 'numpad' : 'choice',
        subject: 'math',
        prompt: 'Обчисли вираз (десятки з десятками, одиниці з одиницями):',
        visual: `${e.a} ${e.op} ${e.b} = ?`,
        visualSize: 'text-5xl font-black text-indigo-700',
        options: makeNumOptions(ans, 10, 99),
        answer: String(ans),
        hint: `Спочатку виконай дію з десятками, а потім з одиницями. Відповідь: ${ans}.`,
      };
    });
  }

  if (missionId === 'math-4') {
    const examples = [
      { a: 37, b: 8, op: '+' },
      { a: 52, b: 9, op: '-' },
      { a: 46, b: 27, op: '+' },
      { a: 64, b: 18, op: '-' },
      { a: 28, b: 15, op: '+' },
      { a: 71, b: 26, op: '-' },
    ];
    return shuffle(examples).map((e, idx) => {
      const ans = e.op === '+' ? e.a + e.b : e.a - e.b;
      return {
        type: idx % 2 === 0 ? 'choice' : 'numpad',
        subject: 'math',
        prompt: 'Обчисли приклад з переходом через десяток:',
        visual: `${e.a} ${e.op} ${e.b} = ?`,
        visualSize: 'text-5xl font-black text-rose-600',
        options: makeNumOptions(ans, 10, 99),
        answer: String(ans),
        hint: `Розклади друге число на зручні частини. Правильна відповідь — ${ans}.`,
      };
    });
  }

  if (missionId === 'math-5') {
    const pool = [
      { type: 'choice', prompt: 'Скільки сантиметрів у 3 дм?', visual: '📏 3 дм = ❓ см', answer: '30 см', options: ['30 см', '3 см', '300 см', '13 см'], hint: '1 дм = 10 см, отже 3 дм = 30 см.' },
      { type: 'choice', prompt: 'Скільки дециметрів у 1 метрі?', visual: '📏 1 м = ❓ дм', answer: '10 дм', options: ['10 дм', '100 дм', '5 дм', '20 дм'], hint: 'В одному метрі рівно 10 дециметрів.' },
      { type: 'numpad', prompt: 'Скільки хвилин в 1 годині?', visual: '⏰ 1 год = ❓ хв', answer: '60', hint: 'Хвилинна стрілка робить повне коло за 60 хвилин.' },
      { type: 'choice', prompt: 'Було 50 грн. Купили зошит за 18 грн. Скільки здачі залишилось?', visual: '💵 50 грн - 18 грн', answer: '32 грн', options: ['32 грн', '38 грн', '42 грн', '22 грн'], hint: '50 - 10 = 40, і 40 - 8 = 32 грн.' },
      { type: 'numpad', prompt: 'Знайди периметр трикутника зі сторонами 4 см, 5 см і 6 см:', visual: '🔺 4 см, 5 см, 6 см', answer: '15', hint: 'Периметр — це сума всіх сторін: 4 + 5 + 6 = 15.' },
      { type: 'numpad', prompt: 'Знайди периметр квадрата зі стороною 5 см:', visual: '🟦 сторона 5 см', answer: '20', hint: 'У квадрата 4 рівні сторони: 5 + 5 + 5 + 5 = 20.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'math',
      visualSize: 'text-3xl sm:text-4xl font-black text-indigo-700',
      options: t.options ? shuffle(t.options) : [],
    }));
  }

  if (missionId === 'math-6') {
    const pool = [
      { type: 'choice', prompt: 'Заміни додавання множенням: 4 + 4 + 4', visual: '4 + 4 + 4', answer: '4 × 3', options: ['4 × 3', '4 × 4', '3 × 3', '4 + 3'], hint: 'Число 4 повторюється 3 рази, отже це 4 × 3.' },
      { type: 'numpad', prompt: 'Обчисли: 2 × 7 = ?', visual: '2 × 7 = ?', answer: '14', hint: '7 + 7 = 14.' },
      { type: 'numpad', prompt: 'Обчисли: 3 × 6 = ?', visual: '3 × 6 = ?', answer: '18', hint: '6 + 6 + 6 = 18.' },
      { type: 'choice', prompt: 'Обчисли: 4 × 5 = ?', visual: '4 × 5 = ?', answer: '20', options: ['20', '16', '25', '15'], hint: 'П’ять разів по 4 — це 20.' },
      { type: 'choice', prompt: 'Обчисли ділення: 16 : 2 = ?', visual: '16 : 2 = ?', answer: '8', options: ['8', '6', '9', '7'], hint: 'Яке число треба помножити на 2, щоб отримати 16? Це 8.' },
      { type: 'numpad', prompt: 'Обчисли ділення: 25 : 5 = ?', visual: '25 : 5 = ?', answer: '5', hint: '5 × 5 = 25, тому 25 : 5 = 5.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'math',
      visualSize: 'text-5xl font-black text-blue-700',
      options: t.options ? shuffle(t.options) : [],
    }));
  }

  if (missionId === 'math-7') {
    const pool = [
      {
        type: 'choice',
        prompt: 'На станції було 14 ракет 🚀, а супутників — на 6 менше. Скільки супутників було на станції?',
        visual: '🚀 14   |   🛰️ на 6 менше',
        answer: '8',
        options: ['8', '20', '7', '9'],
        hint: '«На 6 менше» означає віднімання: 14 - 6 = 8.',
      },
      {
        type: 'numpad',
        prompt: 'У першій коробці 12 батарейок, а в другій — на 5 більше. Скільки батарейок у другій коробці?',
        visual: '🔋 12  +  5',
        answer: '17',
        hint: '«На 5 більше» означає додавання: 12 + 5 = 17.',
      },
      {
        type: 'choice',
        prompt: 'Задача на 2 дії: У космонавта було 20 кристалів. 6 він віддав другу, а потім знайшов ще 4. Скільки кристалів стало?',
        visual: '💎 20 ➡️ -6 ➡️ +4',
        answer: '18',
        options: ['18', '10', '22', '16'],
        hint: '1) 20 - 6 = 14. 2) 14 + 4 = 18.',
      },
      {
        type: 'choice',
        prompt: 'На одній планеті 15 роботів, а на другій — 9. На скільки більше роботів на першій планеті?',
        visual: '🤖 15  vs  🤖 9',
        answer: 'На 6',
        options: ['На 6', 'На 5', 'На 7', 'На 24'],
        hint: 'Щоб дізнатися, на скільки одне число більше за інше, треба від більшого відняти менше: 15 - 9 = 6.',
      },
      {
        type: 'numpad',
        prompt: 'У 3 космонавтів по 4 яблука. Скільки всього яблук у космонавтів?',
        visual: '👨‍🚀🍎🍎🍎🍎 × 3',
        answer: '12',
        hint: '4 × 3 = 12 яблук.',
      },
      {
        type: 'choice',
        prompt: 'Задача на 2 дії: На полиці стояло 8 книг про космос і 7 книг про динозаврів. 5 книг взяли почитати. Скільки залишилось?',
        visual: '📚 (8 + 7) - 5',
        answer: '10',
        options: ['10', '15', '11', '9'],
        hint: '1) 8 + 7 = 15 книг було. 2) 15 - 5 = 10 залишилось.',
      },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'math',
      visualSize: 'text-3xl font-bold text-indigo-700',
      options: t.options ? shuffle(t.options) : [],
    }));
  }

  if (missionId === 'lang-1') {
    const pool = [
      { type: 'choice', prompt: 'Скільки голосних звуків у слові «РАКЕТА»?', visual: '🚀 РАКЕТА', answer: '3', options: ['3', '2', '4', '6'], hint: 'Голосні у цьому слові: А, Е, А — разом 3.' },
      { type: 'choice', prompt: 'Яка літера завжди позначає м’якість попереднього приголосного?', visual: '🔤', answer: 'Ь (м’який знак)', options: ['Ь (м’який знак)', 'А', 'О', 'У'], hint: 'М’який знак (ь) не має свого звука, але пом’якшує приголосний.' },
      { type: 'choice', prompt: 'Яке слово стоїть ПЕРШИМ за алфавітом?', visual: 'А, Б, В, Г...', answer: 'Абрикос', options: ['Абрикос', 'Банан', 'Вишня', 'Груша'], hint: 'Алфавіт починається з літери А.' },
      { type: 'choice', prompt: 'Яка літера стоїть в алфавіті після літери «Д»?', visual: 'А, Б, В, Г, Ґ, Д, ❓', answer: 'Е', options: ['Е', 'Є', 'Ж', 'З'], hint: 'Після Д в українському алфавіті йде Е.' },
      { type: 'choice', prompt: 'У якому слові перший приголосний звук М’ЯКИЙ?', visual: '🦁 / 🦊', answer: 'Ліс', options: ['Ліс', 'Кіт', 'Мак', 'Сон'], hint: 'Перед літерою «і» приголосний [л’] звучить м’яко (Ліс).' },
      { type: 'sequence', prompt: 'Розташуй слова в алфавітному порядку:', visual: '🔤', targetSequence: ['Весна', 'Зима', 'Літо'], options: ['Літо', 'Весна', 'Зима'], answer: 'ВеснаЗимаЛіто', hint: 'Дивись на перші літери: В, потім З, потім Л.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'lang',
      visualSize: 'text-4xl font-black text-emerald-700',
      options: shuffle(t.options),
    }));
  }

  if (missionId === 'lang-2') {
    const pool = [
      { type: 'choice', prompt: 'Як правильно поділити слово «ЗЕМЛЯ» для переносу?', visual: '🌍 ЗЕМЛЯ', answer: 'Зем-ля', options: ['Зем-ля', 'Зе-мля', 'З-емля', 'Земл-я'], hint: 'Слова переносяться по складах, одну букву не відриваємо.' },
      { type: 'choice', prompt: 'Який склад наголошений у слові «СО-НЕЧ-КО»?', visual: '☀️ СОНЕЧКО', answer: 'СО (1-й)', options: ['СО (1-й)', 'НЕЧ (2-й)', 'КО (3-й)'], hint: 'Поклич слово: СО́нечко! Наголос падає на перший склад.' },
      { type: 'choice', prompt: 'У якому слові потрібно поставити АПОСТРОФ?', visual: '✍️', answer: 'М’яч', options: ['М’яч', 'Сніг', 'День', 'Ліс'], hint: 'Після «м» перед «я» чуємо роздільну вимову — м’яч.' },
      { type: 'choice', prompt: 'Яке слово НЕ МОЖНА переносити з рядка в рядок?', visual: '🚫', answer: 'Осінь', options: ['Осінь', 'Школа', 'Книга', 'Ракета'], hint: 'У слові «О-сінь» перший склад складається з однієї літери, яку не можна залишати в рядку.' },
      { type: 'choice', prompt: 'Скільки складів у слові «УКРАЇНА»?', visual: '🇺🇦 УКРАЇНА', answer: '4', options: ['4', '3', '5', '2'], hint: 'У-кра-ї-на — 4 голосних, отже 4 склади.' },
      { type: 'choice', prompt: 'Обери слово, написане правильно:', visual: '🐦', answer: 'Солов’ї', options: ['Солов’ї', 'Соловї', 'Соловьї'], hint: 'Після «в» перед «ї» пишемо апостроф: солов’ї.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'lang',
      visualSize: 'text-4xl font-black text-emerald-700',
      options: shuffle(t.options),
    }));
  }

  if (missionId === 'lang-3') {
    const pool = [
      { type: 'choice', prompt: 'Яке це речення за метою висловлювання: «Чи любиш ти дивитися на зорі?»', visual: '❓', answer: 'Питальне', options: ['Питальне', 'Розповідне', 'Спонукальне'], hint: 'У реченні про щось запитують і в кінці стоїть знак «?».' },
      { type: 'choice', prompt: 'Який знак поставимо в кінці: «Яка неймовірна комета пролетіла ⬜»', visual: '☄️', answer: '!', options: ['!', '?', '.'], hint: 'Це речення передає сильне захоплення — ставимо знак оклику!' },
      { type: 'choice', prompt: 'Обери правильний запис назви нашої столиці:', visual: '🇺🇦', answer: 'місто Київ', options: ['місто Київ', 'Місто київ', 'місто київ'], hint: 'Назви міст завжди пишуться з великої літери.' },
      { type: 'choice', prompt: 'Обери правильний запис клички тварини:', visual: '🐶', answer: 'песик Сірко', options: ['песик Сірко', 'песик сірко', 'Песик сірко'], hint: 'Клички тварин завжди пишуться з великої літери.' },
      { type: 'choice', prompt: 'Обери правильний запис назви річки:', visual: '🌊', answer: 'річка Дніпро', options: ['річка Дніпро', 'річка дніпро', 'Річка дніпро'], hint: 'Назви річок — це власні назви, пишемо з великої літери.' },
      { type: 'choice', prompt: 'Яке речення написане без помилок?', visual: '✍️', answer: 'Тарас поїхав у Львів.', options: ['Тарас поїхав у Львів.', 'Тарас поїхав у львів.', 'тарас поїхав у Львів.'], hint: 'Імена людей та назви міст пишемо з великої літери.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'lang',
      visualSize: 'text-5xl',
      options: shuffle(t.options),
    }));
  }

  if (missionId === 'lang-4') {
    const pool = [
      { type: 'choice', prompt: 'На яке питання відповідає слово «КОСМОНАВТ»?', visual: '👨‍🚀', answer: 'Хто?', options: ['Хто?', 'Що?', 'Який?', 'Що робить?'], hint: 'Космонавт — це істота (людина), тому ставимо питання Хто?' },
      { type: 'choice', prompt: 'На яке питання відповідає слово «ПЛАНЕТА»?', visual: '🪐', answer: 'Що?', options: ['Що?', 'Хто?', 'Яка?', 'Що робить?'], hint: 'Планета — неістота, тому питання Що?' },
      { type: 'choice', prompt: 'Обери слово — НАЗВУ ОЗНАКИ (який? яка? яке?):', visual: '✨', answer: 'Швидкий', options: ['Швидкий', 'Біжить', 'Ракета', 'Сонце'], hint: 'Який? — Швидкий! Це ознака предмета.' },
      { type: 'choice', prompt: 'Обери слово — НАЗВУ ДІЇ (що робить?):', visual: '🏃‍♂️', answer: 'Летить', options: ['Летить', 'Зелений', 'Комета', 'Зірка'], hint: 'Що робить? — Летить! Це дія.' },
      { type: 'choice', prompt: 'Яке слово описує ознаку слова «СОНЦЕ»?', visual: '☀️', answer: 'Яскраве', options: ['Яскраве', 'Світить', 'Небо', 'Промінь'], hint: 'Сонце (яке?) — яскраве.' },
      { type: 'choice', prompt: 'До якої групи належить слово «МАЛЮЄ»?', visual: '🎨', answer: 'Слово-дія', options: ['Слово-дія', 'Назва предмета', 'Назва ознаки'], hint: 'Малює відповідає на питання «що робить?» — це дія.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'lang',
      visualSize: 'text-5xl',
      options: shuffle(t.options),
    }));
  }

  if (missionId === 'lang-5') {
    const pool = [
      {
        type: 'choice',
        readingText: 'У суботу Данилко разом із татом майстрував модель ракети. Вони вирізали корпус із картону і пофарбували його у срібний колір. На ракеті хлопчик намалював синьо-жовтий прапор. Ввечері вони поставили модель на полицю біля вікна.',
        prompt: 'Якого кольору стала модель ракети?',
        visual: '🚀🎨',
        answer: 'Срібного',
        options: ['Срібного', 'Червоного', 'Зеленого', 'Чорного'],
        hint: 'Перечитай друге речення тексту.',
      },
      {
        type: 'choice',
        readingText: 'Дельфіни — дуже розумні морські тварини. Вони живуть у зграях і завжди допомагають одне одному в біді. Дельфіни спілкуються за допомогою спеціальних звуків і свисту. Люди часто бачать, як вони весело вистрибують із води.',
        prompt: 'Як спілкуються дельфіни?',
        visual: '🐬🌊',
        answer: 'Звуками і свистом',
        options: ['Звуками і свистом', 'Словами', 'Лише рухами хвоста', 'Вони мовчать'],
        hint: 'Подивися на третє речення тексту.',
      },
      {
        type: 'choice',
        readingText: 'Восени білочка готується до холодної зими. Вона збирає горішки, жолуді та сушить грибочки на гілках. Усі запаси звірятко ховає у своєму теплому дуплі. Взимку білочка не спить, а ласує припасами.',
        prompt: 'Де білочка ховає свої запаси?',
        visual: '🐿️🌰',
        answer: 'У дуплі',
        options: ['У дуплі', 'Під снігом', 'У норі під землею', 'У гнізді'],
        hint: 'У третьому реченні сказано, куди вона ховає запаси.',
      },
      {
        type: 'choice',
        readingText: 'Восени білочка готується до холодної зими. Вона збирає горішки, жолуді та сушить грибочки на гілках. Взимку білочка не спить, а ласує припасами.',
        prompt: 'Яка головна думка цього тексту?',
        visual: '🐿️❄️',
        answer: 'Білочка дбайливо готується до зими',
        options: ['Білочка дбайливо готується до зими', 'Білочка спить усю зиму', 'Восени опадає листя', 'Гриби ростуть на деревах'],
        hint: 'Подумай, про що розповідається в усьому тексті загалом.',
      },
      {
        type: 'choice',
        readingText: 'Одного разу астроном побачив у телескоп нову комету. Вона мала довгий яскравий хвіст, що світився у темному небі. Комета летіла дуже швидко повз планету Марс.',
        prompt: 'Через який прилад астроном побачив комету?',
        visual: '🔭☄️',
        answer: 'Через телескоп',
        options: ['Через телескоп', 'Через мікроскоп', 'Через окуляри', 'Через бінокль'],
        hint: 'Прочитай перше речення тексту.',
      },
      {
        type: 'choice',
        readingText: 'Бджоли — справжні трудівниці. За один день одна бджілка може облетіти сотні квітів, щоб зібрати солодкий нектар. З нектару у вулику бджоли роблять корисний мед.',
        prompt: 'З чого бджоли роблять мед?',
        visual: '🐝🍯',
        answer: 'З нектару',
        options: ['З нектару', 'З води', 'З листя', 'З цукру'],
        hint: 'Дивись останнє речення тексту.',
      },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'lang',
      visualSize: 'text-5xl',
      options: shuffle(t.options),
    }));
  }

  if (missionId === 'logic-1') {
    const pool = [
      { type: 'numpad', prompt: 'Продовж числовий ряд: 12, 16, 20, ❓', visual: '12, 16, 20, ❓', answer: '24', hint: 'Кожне наступне число збільшується на 4 (20 + 4 = 24).' },
      { type: 'numpad', prompt: 'Продовж числовий ряд: 45, 40, 35, ❓', visual: '45, 40, 35, ❓', answer: '30', hint: 'Числа зменшуються на 5 (35 - 5 = 30).' },
      { type: 'choice', prompt: 'Знайди зайве слово за ознакою:', visual: '🔍', answer: 'Дельфін', options: ['Дельфін', 'Щука', 'Карась', 'Акула'], hint: 'Три — це риби, а дельфін — ссавець!' },
      { type: 'choice', prompt: 'Задача на кмітливість: На столі горіло 5 свічок. 2 свічки погасили. Скільки свічок залишилось на столі?', visual: '🕯️🕯️🕯️🕯️🕯️', answer: '5 (2 просто згасли)', options: ['5 (2 просто згасли)', '3', '2', '0'], hint: 'Свічки нікуди не зникли зі столу — вони просто перестали горіти!' },
      { type: 'choice', prompt: 'Петрик вищий за Іванка, а Іванко вищий за Максима. Хто найвищий?', visual: '👦 👦 👦', answer: 'Петрик', options: ['Петрик', 'Іванко', 'Максим'], hint: 'Петрик вищий за Іванка, який уже вищий за Максима.' },
      { type: 'choice', prompt: 'Яка фігура зайва: Квадрат, Трикутник, Круг, Прямокутник?', visual: '🟦 🔺 🟢 ▭', answer: 'Круг', options: ['Круг', 'Квадрат', 'Трикутник', 'Прямокутник'], hint: 'У круга немає кутів, а в інших фігур є.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'logic',
      visualSize: 'text-4xl font-black text-amber-700',
      options: t.options ? shuffle(t.options) : [],
    }));
  }

  if (missionId === 'logic-2') {
    const pool = [
      { type: 'choice', prompt: 'Скільки місяців має один рік?', visual: '📅', answer: '12', options: ['12', '10', '4', '7'], hint: 'У році 4 пори року по 3 місяці: 4 × 3 = 12.' },
      { type: 'choice', prompt: 'Який місяць іде після вересня?', visual: '🍂', answer: 'Жовтень', options: ['Жовтень', 'Листопад', 'Серпень', 'Грудень'], hint: 'Осінні місяці: вересень, жовтень, листопад.' },
      { type: 'choice', prompt: 'На який сигнал світлофора можна переходити дорогу?', visual: '🚦', answer: 'Зелений', options: ['Зелений', 'Червоний', 'Жовтий'], hint: 'Зелений сигнал дозволяє рух, але все одно подивись ліворуч і праворуч!' },
      { type: 'choice', prompt: 'Що є Державним Гербом України?', visual: '🇺🇦', answer: 'Тризуб', options: ['Тризуб', 'Калина', 'Лелека', 'Соняшник'], hint: 'Золотий Тризуб на синьому щиті — Державний Герб України.' },
      { type: 'choice', prompt: 'За яким номером телефону викликають пожежно-рятувальну службу?', visual: '🚒', answer: '101', options: ['101', '102', '103', '104'], hint: '101 — пожежні, 102 — поліція, 103 — швидка.' },
      { type: 'choice', prompt: 'Яке явище природи буває ТІЛЬКИ взимку?', visual: '❄️', answer: 'Заметіль', options: ['Заметіль', 'Веселка', 'Дощ', 'Туман'], hint: 'Заметіль — це сильний вітер зі снігом.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'logic',
      visualSize: 'text-5xl',
      options: shuffle(t.options),
    }));
  }

  if (missionId === 'logic-3') {
    const pool = [
      { type: 'choice', prompt: 'Як англійською буде число «15»?', visual: '🇬🇧 15', answer: 'Fifteen', options: ['Fifteen', 'Five', 'Fifty', 'Fourteen'], hint: '5 — five, а 15 — fifteen.' },
      { type: 'choice', prompt: 'Який це колір: «GREEN»?', visual: '🎨 GREEN', answer: 'Зелений 🟢', options: ['Зелений 🟢', 'Синій 🔵', 'Жовтий 🟡', 'Червоний 🔴'], hint: 'Green — зелений (як трава).' },
      { type: 'choice', prompt: 'Як перекладається слово «BROTHER»?', visual: '👦', answer: 'Брат', options: ['Брат', 'Сестра', 'Тато', 'Дідусь'], hint: 'Brother — брат, sister — сестра.' },
      { type: 'choice', prompt: 'Обери переклад слова «PENCIL»:', visual: '✏️', answer: 'Олівець', options: ['Олівець', 'Книга', 'Рюкзак', 'Парта'], hint: 'Pencil — це олівець.' },
      { type: 'choice', prompt: 'Як відповісти на запитання «What is your name?»', visual: '👋', answer: 'My name is ...', options: ['My name is ...', 'I am seven', 'Goodbye!', 'Thank you!'], hint: 'Запитують, як тебе звати, тому відповідаємо: My name is...' },
      { type: 'choice', prompt: 'Хто такий «ELEPHANT»?', visual: '🐾', answer: 'Слон 🐘', options: ['Слон 🐘', 'Лев 🦁', 'Мавпа 🐒', 'Ведмідь 🐻'], hint: 'Elephant — великий слон.' },
    ];
    return shuffle(pool).map((t) => ({
      ...t,
      subject: 'logic',
      visualSize: 'text-4xl font-black text-indigo-700',
      options: shuffle(t.options),
    }));
  }

  // Місія дня (5 випадкових завдань з усіх 3 світів)
  if (missionId === 'daily-quest') {
    return [
      generateTasksForMission('math-1')[0],
      generateTasksForMission('math-6')[0],
      generateTasksForMission('lang-3')[0],
      generateTasksForMission('lang-4')[0],
      generateTasksForMission('logic-1')[0],
    ];
  }

  return [];
}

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

  // Стан дитячого інтерфейсу
  const [childTab, setChildTab] = useState('home'); // 'home' | 'daily' | 'progress' | 'achievements' | 'play'
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState('math');
  const [activeMission, setActiveMission] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [taskHadMistake, setTaskHadMistake] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [numpadValue, setNumpadValue] = useState('');
  const [sequenceBuilt, setSequenceBuilt] = useState([]);
  const [missionComplete, setMissionComplete] = useState(null);
  const [sessionStats, setSessionStats] = useState({ math: [0, 0], lang: [0, 0], logic: [0, 0] });
  const [achievementToast, setAchievementToast] = useState(null);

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
  const isAdmin = Boolean(user && userEmail === ADMIN_EMAIL);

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

  // 3A) Для АДМІНІСТРАТОРА: реальна підписка на всі профілі дітей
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
      },
      (err) => {
        console.error('Помилка читання профілів адміном:', err);
        setDbError('Не вдалося синхронізувати профілі. Перевірте правила безпеки Firestore (firestore.rules).');
        setProfileLoading(false);
      }
    );

    return () => unsubChildren();
  }, [user, isAdmin]);

  // 3B) Прив’язка профілю дитини за 6-значним кодом запрошення
  const claimProfileByCode = async (rawCode) => {
    if (!user || !db || isAdmin) return false;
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
        setAuthError('Код запрошення не знайдено. Перевір правильність символів і спробуй ще раз.');
        return false;
      }

      const { profileId } = codeSnap.data() || {};
      if (!profileId) {
        setAuthError('Некоректний код запрошення. Попроси новий код.');
        return false;
      }

      await updateDoc(doc(db, CHILDREN_COLLECTION, profileId), {
        childUid: user.uid,
        childEmail: userEmail,
        childPhotoURL: user.photoURL || null,
        claimedInviteCode: cleanCode,
      });

      setBoundChildDocId(profileId);
      setUrlInviteCode(null);
      setInviteInput('');
      clearInviteParamFromUrl();
      setChildTab('home');
      return true;
    } catch (err) {
      console.error('Помилка прив’язки за кодом:', err);
      if (err?.code === 'permission-denied') {
        setAuthError('Цей код уже використано для іншого Google-акаунта або профіль закріплений за іншим Email.');
      } else {
        setAuthError('Не вдалося підключити профіль. Перевір інтернет-з’єднання та спробуй ще раз.');
      }
      return false;
    } finally {
      setCheckingInvite(false);
    }
  };

  // 3C) Для ДИТИНИ: пошук профілю за UID -> за Email (автов’язка) -> за ?invite=КОД
  useEffect(() => {
    if (!user || !db || isAdmin || boundChildDocId) return;
    let cancelled = false;

    const resolveChildProfile = async () => {
      setProfileLoading(true);
      setDbError('');
      setAuthError('');
      try {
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

        // 3. Якщо є ?invite=КОД у посиланні — прив’язуємося автоматично
        if (urlInviteCode) {
          const ok = await claimProfileByCode(urlInviteCode);
          if (cancelled) return;
          if (ok) return;
        }

        // 4. Профіль ще не прив’язано — показуємо екран введення 6-значного коду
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
          if (data.childUid === user.uid) {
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
    setChildTab('home');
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
  const startMission = (mission) => {
    if (!activeChild) return;
    if (activeChild.soundEnabled) soundFX.playClick();
    const generated = generateTasksForMission(mission.id);
    setActiveMission(mission);
    setTasks(generated);
    setCurrentIdx(0);
    setMistakes(0);
    setTaskHadMistake(false);
    setFeedback(null);
    setNumpadValue('');
    setSequenceBuilt([]);
    setMissionComplete(null);
    setSessionStats({ math: [0, 0], lang: [0, 0], logic: [0, 0] });
    setChildTab('play');
  };

  const finishMission = async (finalMistakes, finalStats) => {
    if (!activeChild || !activeMission) return;
    const isDaily = activeMission.id === 'daily-quest';
    const starsEarned = finalMistakes === 0 ? 3 : finalMistakes <= 2 ? 2 : 1;
    const bonusStars = isDaily ? 6 : starsEarned;
    const xpEarned = isDaily ? 50 : starsEarned * 15 + 15;

    const todayStr = getTodayStr();
    const yesterdayStr = getYesterdayStr();
    const prevDates = activeChild.activityDates || [];
    const newDates = prevDates.includes(todayStr) ? prevDates : [...prevDates, todayStr];

    let newStreak = activeChild.streak || 0;
    if (activeChild.lastActiveDate !== todayStr) {
      newStreak = activeChild.lastActiveDate === yesterdayStr ? newStreak + 1 : 1;
    }

    const updatedMissions = { ...(activeChild.missions || {}) };
    if (!isDaily) {
      const prevStars = updatedMissions[activeMission.id]?.stars || 0;
      updatedMissions[activeMission.id] = {
        stars: Math.max(prevStars, starsEarned),
        lastPlayed: todayStr,
      };
    }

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
    const newXpTotal = (activeChild.xp || 0) + xpEarned;

    const completedIds = Object.keys(updatedMissions).filter((k) => updatedMissions[k]?.stars > 0);
    const langDoneCount = completedIds.filter((id) => id.startsWith('lang-')).length;

    const updatedAchievements = { ...(activeChild.achievements || {}) };
    const newlyUnlocked = [];
    const checkAch = (id, condition) => {
      if (condition && !updatedAchievements[id]) {
        updatedAchievements[id] = todayStr;
        const found = ACHIEVEMENTS_LIST.find((a) => a.id === id);
        if (found) newlyUnlocked.push(found);
      }
    };

    checkAch('first-start', completedIds.length >= 1 || isDaily);
    checkAch('no-mistakes', finalMistakes === 0);
    checkAch('daily-hero', isDaily);
    checkAch('streak-3', newStreak >= 3);
    checkAch('streak-7', newStreak >= 7);
    checkAch(
      'hundred-lord',
      updatedMissions['math-2']?.stars > 0 &&
        updatedMissions['math-3']?.stars > 0 &&
        updatedMissions['math-4']?.stars > 0
    );
    checkAch('mult-master', updatedMissions['math-6']?.stars > 0);
    checkAch('word-expert', langDoneCount >= 3);
    checkAch('space-reader', updatedMissions['lang-5']?.stars > 0);
    checkAch('polyglot', updatedMissions['logic-3']?.stars > 0);
    checkAch('stars-30', newStarsTotal >= 30);
    checkAch('universal-hero', completedIds.length >= ALL_MISSIONS.length);

    const updatedChild = {
      ...activeChild,
      stars: newStarsTotal,
      xp: newXpTotal,
      streak: newStreak,
      lastActiveDate: todayStr,
      activityDates: newDates,
      dailyQuestCompletedDate: isDaily ? todayStr : activeChild.dailyQuestCompletedDate,
      missions: updatedMissions,
      achievements: updatedAchievements,
      stats: mergedStats,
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

    setMissionComplete({ starsEarned, bonusStars, xpEarned });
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
  // 10. СТАРТОВИЙ ЕКРАН (ЄДИНИЙ ВХІД ЧЕРЕЗ GOOGLE)
  // ============================================================================
  if (appMode === 'landing') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 flex flex-col items-center justify-center p-4 sm:p-6 text-white relative overflow-hidden">
        <div className="max-w-md w-full space-y-6 relative z-10">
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
                🎟️ Знайдено запрошення: {urlInviteCode}
              </div>
            )}
          </div>

          <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 shadow-2xl space-y-5 border-2 border-amber-400/50">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/20 text-3xl flex items-center justify-center shrink-0">
                👨‍🚀
              </div>
              <div>
                <h2 className="text-xl font-black text-white">Ласкаво просимо! 🚀</h2>
                <p className="text-xs text-indigo-200 font-medium">
                  {urlInviteCode
                    ? 'Увійди через Google, щоб активувати своє запрошення'
                    : 'Увійди через Google-акаунт, щоб продовжити космічну подорож'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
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
              Прогрес, зірки та досягнення синхронізуються автоматично на телефоні, планшеті й ПК.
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
                <p className="text-xs font-bold text-indigo-100 truncate">{userEmail}</p>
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

    const completedCount = selectedAdminChild
      ? Object.keys(selectedAdminChild.missions || {}).filter((k) => selectedAdminChild.missions[k]?.stars > 0).length
      : 0;
    const progressPct = Math.round((completedCount / ALL_MISSIONS.length) * 100);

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
                const done = Object.keys(child.missions || {}).filter((k) => child.missions[k]?.stars > 0).length;
                const pct = Math.round((done / ALL_MISSIONS.length) * 100);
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
                      <span>🔥 {child.streak || 0} дн.</span>
                      <span>⚡ {child.xp || 0} XP</span>
                    </div>

                    <div className={`text-xs font-bold px-3 py-1.5 rounded-xl truncate ${
                      child.childUid
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}>
                      {child.childUid
                        ? `✅ Підключено: ${child.childEmail || 'Google'}`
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
                    return `Чудовий результат! Пройдено ${completedCount} з ${ALL_MISSIONS.length} місій (${progressPct}%). Підтримуйте щоденну серію по 15 хвилин!`;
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
                      setChildTab('home');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-sm hover:bg-emerald-500/30 flex items-center gap-1.5"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Переглянути як {selectedAdminChild.childName}
                  </button>
                  {selectedAdminChild.childUid && (
                    <button
                      onClick={() => setConfirmModal({ type: 'unlink', child: selectedAdminChild })}
                      className="px-4 py-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold text-sm hover:bg-indigo-500/30 flex items-center gap-1.5"
                    >
                      <Unlink className="w-4 h-4" />
                      Відв’язати Google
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
                      fresh.childPhotoURL = confirmModal.child.childPhotoURL;
                      await saveChildProfile(fresh);
                    } else if (confirmModal.type === 'unlink') {
                      const ok = await saveChildProfile({
                        ...confirmModal.child,
                        childUid: null,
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
  const completedMissionsCount = Object.keys(activeChild.missions || {}).filter(
    (k) => activeChild.missions[k]?.stars > 0
  ).length;
  const overallProgress = Math.round((completedMissionsCount / ALL_MISSIONS.length) * 100);
  const todayDoneDaily = activeChild.dailyQuestCompletedDate === getTodayStr();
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
              setChildTab('home');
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

        {/* 4 вкладки (Десктоп) */}
        {childTab !== 'play' && (
          <nav className="hidden sm:block bg-black/20 border-t border-white/5">
            <div className="max-w-5xl mx-auto px-4 flex gap-2 py-2">
              {[
                { id: 'home', label: 'Мапа Світів', icon: Compass },
                { id: 'daily', label: 'Місія дня', icon: Sun },
                { id: 'progress', label: 'Мій Прогрес', icon: Trophy },
                { id: 'achievements', label: 'Досягнення', icon: Award },
              ].map((item) => {
                const Icon = item.icon;
                const active = childTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setChildTab(item.id)}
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
        {/* ==================== МАПА СВІТІВ ==================== */}
        {childTab === 'home' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {MODULES.map((mod) => {
                const isSel = selectedModuleId === mod.id;
                const doneInMod = mod.missions.filter((m) => activeChild.missions?.[m.id]?.stars > 0).length;
                return (
                  <button
                    key={mod.id}
                    onClick={() => {
                      if (activeChild.soundEnabled) soundFX.playClick();
                      setSelectedModuleId(mod.id);
                    }}
                    className={`p-4 rounded-2xl border-2 text-left transition flex items-center gap-3.5 ${
                      isSel
                        ? `bg-gradient-to-br ${mod.gradient} text-white border-amber-300/60 shadow-xl scale-[1.01]`
                        : 'bg-white/5 border-white/10 hover:border-indigo-400/50 text-slate-200'
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 ${isSel ? 'bg-white/20' : 'bg-white/10'}`}>
                      {mod.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-bold uppercase ${isSel ? 'text-white/80' : 'text-indigo-300'}`}>{mod.subtitle}</p>
                      <h3 className="text-lg font-black truncate">{mod.title}</h3>
                      <p className={`text-xs font-semibold mt-0.5 ${isSel ? 'text-white/90' : 'text-slate-400'}`}>
                        Пройдено: {doneInMod} з {mod.missions.length}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {(() => {
              const currentMod = MODULES.find((m) => m.id === selectedModuleId);
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentMod.missions.map((mission, idx) => {
                    const stars = activeChild.missions?.[mission.id]?.stars || 0;
                    return (
                      <div
                        key={mission.id}
                        className="bg-white/5 backdrop-blur rounded-3xl p-5 border border-white/10 hover:border-amber-400/50 transition flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center text-3xl shrink-0">
                            {mission.emoji}
                          </div>
                          <div>
                            <span className="text-xs font-extrabold text-amber-400 uppercase">Місія {idx + 1}</span>
                            <h4 className="text-lg font-black text-white">{mission.title}</h4>
                            <p className="text-sm text-indigo-200 font-medium">{mission.desc}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-white/10">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`w-6 h-6 ${s <= stars ? 'text-amber-400 fill-amber-400' : 'text-white/15 fill-white/15'}`}
                              />
                            ))}
                          </div>
                          <button
                            onClick={() => startMission(mission)}
                            className={`px-5 py-2.5 rounded-xl font-black text-white bg-gradient-to-r ${currentMod.gradient} shadow-lg hover:opacity-95 active:scale-95 transition flex items-center gap-1.5`}
                          >
                            {stars > 0 ? 'Повторити' : 'Старт'}
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* ==================== МІСІЯ ДНЯ ==================== */}
        {childTab === 'daily' && (
          <div className="max-w-2xl mx-auto bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 rounded-3xl p-6 sm:p-10 text-white shadow-2xl text-center space-y-6">
            <div className="w-24 h-24 rounded-3xl bg-white/25 backdrop-blur flex items-center justify-center text-6xl mx-auto">
              ☀️
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 bg-white/25 px-3 py-1 rounded-full text-xs font-black uppercase mb-2">
                <Sparkles className="w-4 h-4" /> Подвійні зірки (+6 ⭐) + день у серію!
              </span>
              <h2 className="text-3xl sm:text-4xl font-black">Космічна Місія дня</h2>
              <p className="text-white/95 font-medium mt-2">
                {todayDoneDaily
                  ? 'Ти вже виконав сьогоднішню Місію дня! Можеш зіграти ще раз для додаткового тренування.'
                  : '5 випадкових завдань із Математики, Української мови та Логіки. Готовий до зльоту?'}
              </p>
            </div>
            <button
              onClick={() => startMission({ id: 'daily-quest', title: 'Місія дня', emoji: '☀️' })}
              className="px-8 py-4 bg-white text-orange-600 font-black rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition inline-flex items-center gap-2 text-xl"
            >
              <Play className="w-6 h-6 fill-current" />
              {todayDoneDaily ? 'Зіграти ще раз' : 'Почати Місію дня!'}
            </button>
          </div>
        )}

        {/* ==================== ПРОХОДЖЕННЯ МІСІЇ ==================== */}
        {childTab === 'play' && activeMission && (
          <div className="max-w-2xl mx-auto">
            {missionComplete ? (
              <div className="bg-white text-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl border-4 border-amber-400 text-center space-y-6">
                <ConfettiBurst />
                <div className="text-6xl animate-bounce">🏆</div>
                <div>
                  <h2 className="text-3xl font-black text-indigo-900">Місію виконано!</h2>
                  <p className="text-slate-600 font-medium mt-1">Неймовірна робота, {activeChild.childName}!</p>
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
                    onClick={() => startMission(activeMission)}
                    className="px-6 py-3.5 rounded-2xl border-2 border-indigo-200 text-indigo-700 font-bold hover:bg-indigo-50 flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-5 h-5" />
                    Ще раз
                  </button>
                  <button
                    onClick={() => setChildTab('home')}
                    className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-black shadow-lg"
                  >
                    До Мапи Світів 🚀
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <button
                    onClick={() => setChildTab('home')}
                    className="flex items-center gap-1.5 text-white hover:text-amber-300 font-bold bg-white/10 px-4 py-2 rounded-xl border border-white/15"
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
                  <span className="font-black text-amber-300 text-sm">{currentIdx + 1} / {tasks.length}</span>
                </div>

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

                    {tasks[currentIdx].type === 'choice' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {tasks[currentIdx].options.map((opt, idx) => (
                          <button
                            key={`${opt}-${idx}`}
                            onClick={() => handleChoiceAnswer(opt)}
                            className="py-4 px-4 rounded-2xl bg-slate-50 hover:bg-indigo-50 border-2 border-slate-200 hover:border-indigo-400 text-slate-800 text-xl font-black shadow-sm active:scale-95 transition"
                          >
                            {opt}
                          </button>
                        ))}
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

            <div className="bg-white/5 rounded-3xl p-6 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white">🚀 Шлях 2 класу</h3>
                <span className="text-2xl font-black text-amber-400">{overallProgress}%</span>
              </div>
              <div className="h-5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-400 rounded-full transition-all duration-700"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
              <p className="text-sm text-indigo-200 font-medium">Пройдено {completedMissionsCount} з {ALL_MISSIONS.length} місій.</p>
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

      {/* Мобільна навігація дитини (4 вкладки, без батьківського розділу) */}
      {childTab !== 'play' && (
        <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur border-t border-white/10 px-2 py-2 flex justify-around z-30">
          {[
            { id: 'home', label: 'Світи', icon: Compass },
            { id: 'daily', label: 'Місія дня', icon: Sun },
            { id: 'progress', label: 'Прогрес', icon: Trophy },
            { id: 'achievements', label: 'Нагороди', icon: Award },
          ].map((item) => {
            const Icon = item.icon;
            const active = childTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setChildTab(item.id)}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-xs font-bold ${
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