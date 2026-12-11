// ============================================================================
// КАЛЕНДАР НАВЧАЛЬНОГО РОКУ (9 МІСЯЦІВ: ВЕРЕСЕНЬ – ТРАВЕНЬ)
// Пн–Пт: основні навчальні дні (7 місій за вивченим матеріалом)
// Сб–Нд: бонусні вихідні дні (7 ігрових місій без нового матеріалу + бонус за старанність)
// ============================================================================

export const ACADEMIC_MONTHS = [
  {
    index: 0,
    calendarMonth: 8, // 0-based JS month: September
    slug: 'sep',
    name: 'Вересень',
    genitive: 'вересня',
    emoji: '🍂',
    theme: 'Старт 2 класу: рахунок до 20, звуки й осінній світ',
    gradient: 'from-amber-500 to-orange-600',
  },
  {
    index: 1,
    calendarMonth: 9, // October
    slug: 'oct',
    name: 'Жовтень',
    genitive: 'жовтня',
    emoji: '🍁',
    theme: 'Числа до 100, наголос і перенос слів, природа восени',
    gradient: 'from-orange-500 to-rose-600',
  },
  {
    index: 2,
    calendarMonth: 10, // November
    slug: 'nov',
    name: 'Листопад',
    genitive: 'листопада',
    emoji: '🌧️',
    theme: 'Дії до 100 без переходу, апостроф, здоров’я і сім’я',
    gradient: 'from-sky-500 to-indigo-600',
  },
  {
    index: 3,
    calendarMonth: 11, // December
    slug: 'dec',
    name: 'Грудень',
    genitive: 'грудня',
    emoji: '❄️',
    theme: 'Дії до 100 з переходом, види речень і зимові дива',
    gradient: 'from-cyan-500 to-blue-600',
  },
  {
    index: 4,
    calendarMonth: 0, // January
    slug: 'jan',
    name: 'Січень',
    genitive: 'січня',
    emoji: '⛄',
    theme: 'Величини, час, периметр, велика буква й Україна',
    gradient: 'from-blue-500 to-violet-600',
  },
  {
    index: 5,
    calendarMonth: 1, // February
    slug: 'feb',
    name: 'Лютий',
    genitive: 'лютого',
    emoji: '🚀',
    theme: 'Таблиця множення на 2–3, іменники і таємниці космосу',
    gradient: 'from-indigo-500 to-purple-600',
  },
  {
    index: 6,
    calendarMonth: 2, // March
    slug: 'mar',
    name: 'Березень',
    genitive: 'березня',
    emoji: '🌷',
    theme: 'Множення і ділення на 4–5, прикметники та весна',
    gradient: 'from-emerald-500 to-teal-600',
  },
  {
    index: 7,
    calendarMonth: 3, // April
    slug: 'apr',
    name: 'Квітень',
    genitive: 'квітня',
    emoji: '🌿',
    theme: 'Множення і ділення на 6–9, дієслова та екологія',
    gradient: 'from-teal-500 to-green-600',
  },
  {
    index: 8,
    calendarMonth: 4, // May
    slug: 'may',
    name: 'Травень',
    genitive: 'травня',
    emoji: '☀️',
    theme: 'Великий марафон: підсумок усього 2 класу НУШ',
    gradient: 'from-yellow-500 to-amber-600',
  },
];

export const WEEKDAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
export const WEEKDAY_FULL = [
  'Понеділок',
  'Вівторок',
  'Середа',
  'Четвер',
  'П’ятниця',
  'Субота',
  'Неділя',
];

export const MISSIONS_PER_DAY = 7;

export const formatDateKey = (year, month0, day) =>
  `${year}-${String(month0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export const getTodayDateKey = (now = new Date()) =>
  formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());

export const getYesterdayDateKey = (now = new Date()) => {
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
};

// Визначає стартовий рік поточного навчального року (наприклад, для грудня 2026 -> 2026/2027, для лютого 2027 -> 2026/2027)
export const getAcademicStartYear = (now = new Date()) => {
  const m = now.getMonth(); // 0..11
  const y = now.getFullYear();
  if (m >= 8) return y; // Вересень – Грудень
  if (m <= 4) return y - 1; // Січень – Травень
  return y; // Літо (Червень – Серпень) -> готуємо новий навчальний рік
};

// Перетворює JS getDay() (0=Нд..6=Сб) у 0=Пн..6=Нд
export const getMondayFirstWeekday = (dateObj) => (dateObj.getDay() + 6) % 7;

// Детермінований числовий хеш для рядка (стабільний для кожної дати та місії)
export const hashString = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

// Детермінований PRNG (Mulberry32)
export const createSeededRng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Будує повний календар на 9 місяців (Вересень – Травень)
export const buildAcademicCalendar = (now = new Date()) => {
  const startYear = getAcademicStartYear(now);
  const months = [];
  const allDays = [];
  const dayMap = {};

  let studyDayNumber = 0;
  let weekendDayNumber = 0;

  for (const mMeta of ACADEMIC_MONTHS) {
    const year = mMeta.calendarMonth >= 8 ? startYear : startYear + 1;
    const daysInMonth = new Date(year, mMeta.calendarMonth + 1, 0).getDate();
    const firstWeekday = getMondayFirstWeekday(new Date(year, mMeta.calendarMonth, 1));

    const monthDays = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(year, mMeta.calendarMonth, day);
      const weekday = getMondayFirstWeekday(dateObj); // 0=Пн..6=Нд
      const isWeekend = weekday >= 5;
      if (isWeekend) weekendDayNumber += 1;
      else studyDayNumber += 1;

      const dateKey = formatDateKey(year, mMeta.calendarMonth, day);
      const dayInfo = {
        dateKey,
        year,
        calendarMonth: mMeta.calendarMonth,
        monthIndex: mMeta.index, // 0 (Вересень) .. 8 (Травень)
        monthName: mMeta.name,
        monthGenitive: mMeta.genitive,
        monthEmoji: mMeta.emoji,
        monthTheme: mMeta.theme,
        monthGradient: mMeta.gradient,
        day,
        weekday,
        weekdayShort: WEEKDAY_SHORT[weekday],
        weekdayFull: WEEKDAY_FULL[weekday],
        weekOfMonth: Math.floor((day - 1) / 7) + 1,
        isWeekend,
        studyDayNumber: isWeekend ? null : studyDayNumber,
        weekendDayNumber: isWeekend ? weekendDayNumber : null,
        globalIndex: allDays.length,
        label: `${day} ${mMeta.genitive}`,
      };

      monthDays.push(dayInfo);
      allDays.push(dayInfo);
      dayMap[dateKey] = dayInfo;
    }

    months.push({
      ...mMeta,
      year,
      daysInMonth,
      firstWeekday, // кількість порожніх клітинок перед 1-м числом (Пн=0..Нд=6)
      days: monthDays,
      studyDaysCount: monthDays.filter((d) => !d.isWeekend).length,
      weekendDaysCount: monthDays.filter((d) => d.isWeekend).length,
    });
  }

  const todayKey = getTodayDateKey(now);
  const defaultDayKey = dayMap[todayKey] ? todayKey : allDays[0].dateKey;

  return {
    startYear,
    endYear: startYear + 1,
    academicYearLabel: `${startYear}/${startYear + 1}`,
    months,
    allDays,
    dayMap,
    todayKey,
    defaultDayKey,
    isTodayInAcademicYear: Boolean(dayMap[todayKey]),
  };
};

// Генерує ключ місії для збереження у Firestore (сумісний із існуючим полем missions)
export const makeDayMissionId = (dateKey, slotIndex) => `${dateKey}__m${slotIndex + 1}`;
