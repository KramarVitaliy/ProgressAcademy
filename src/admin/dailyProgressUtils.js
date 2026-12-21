// ============================================================================
// УТИЛІТИ ЩОДЕННОГО ТРЕКІНГУ ПРОГРЕСУ ДИТИНИ (ДЛЯ ПАНЕЛІ БАТЬКІВ / АДМІНА)
// ============================================================================
import {
  formatDateKey,
  getTodayDateKey,
  makeDayMissionId,
  MISSIONS_PER_DAY,
  WEEKDAY_SHORT,
  getMondayFirstWeekday,
} from '../curriculum/calendar.js';
import { getMissionsForDay } from '../curriculum/syllabus.js';

// Форматування тривалості навчання українською (напр. "45 с", "4 хв 15 с", "18 хв")
export const formatStudyDuration = (totalSec = 0) => {
  const sec = Math.max(0, Math.round(totalSec || 0));
  if (sec === 0) return '—';
  if (sec < 60) return `${sec} с`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs} год ${remMins} хв` : `${hrs} год`;
  }
  return rem > 0 && mins < 10 ? `${mins} хв ${rem} с` : `${mins} хв`;
};

// Записує завершену місію у щоденний журнал dailyLog[todayStr] та збагачує missions[mission.id]
export const recordDailyMissionSession = ({
  child,
  mission,
  todayStr,
  now = new Date(),
  starsEarned,
  bonusStars,
  xpEarned,
  finalMistakes,
  finalStats,
  durationSec = 0,
  isWeekendBonus = false,
}) => {
  const clampedDuration = Math.min(900, Math.max(3, Math.round(durationSec || 0)));
  const prevMissions = child?.missions || {};
  const prevEntry = prevMissions[mission.id];
  const prevStars = prevEntry?.stars || 0;

  const updatedMissionEntry = {
    stars: Math.max(prevStars, starsEarned),
    bestMistakes:
      typeof prevEntry?.bestMistakes === 'number'
        ? Math.min(prevEntry.bestMistakes, finalMistakes)
        : finalMistakes,
    attempts: (prevEntry?.attempts || 0) + 1,
    lastDurationSec: clampedDuration,
    lastPlayed: todayStr,
    isWeekendBonus: Boolean(isWeekendBonus),
  };

  const tasksFirstTry =
    (finalStats?.math?.[0] || 0) +
    (finalStats?.lang?.[0] || 0) +
    (finalStats?.logic?.[0] || 0);
  const tasksTotal =
    (finalStats?.math?.[1] || 0) +
    (finalStats?.lang?.[1] || 0) +
    (finalStats?.logic?.[1] || 0);

  const prevDailyLog = child?.dailyLog || {};
  const prevDay = prevDailyLog[todayStr] || {};
  const prevUnique = Array.isArray(prevDay.uniqueMissionIds) ? prevDay.uniqueMissionIds : [];
  const nextUnique = prevUnique.includes(mission.id) ? prevUnique : [...prevUnique, mission.id];

  const prevSubj = prevDay.bySubject || {};
  const nextBySubject = {
    math: {
      correct: (prevSubj.math?.correct || 0) + (finalStats?.math?.[0] || 0),
      total: (prevSubj.math?.total || 0) + (finalStats?.math?.[1] || 0),
    },
    lang: {
      correct: (prevSubj.lang?.correct || 0) + (finalStats?.lang?.[0] || 0),
      total: (prevSubj.lang?.total || 0) + (finalStats?.lang?.[1] || 0),
    },
    logic: {
      correct: (prevSubj.logic?.correct || 0) + (finalStats?.logic?.[0] || 0),
      total: (prevSubj.logic?.total || 0) + (finalStats?.logic?.[1] || 0),
    },
  };

  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const prevItems = Array.isArray(prevDay.items) ? prevDay.items : [];
  const newItem = {
    missionId: mission.id,
    title: mission.title,
    emoji: mission.emoji || '🚀',
    subject: mission.subject || 'math',
    curriculumDate: mission.dateKey || todayStr,
    isWeekendBonus: Boolean(isWeekendBonus),
    starsEarned,
    bonusStars,
    xpEarned,
    mistakes: finalMistakes,
    tasksFirstTry,
    tasksTotal,
    durationSec: clampedDuration,
    time: timeStr,
  };

  // Зберігаємо до 25 детальних записів на день (щоб документ Firestore залишався компактним)
  const nextItems = [...prevItems.slice(-24), newItem];

  const updatedDailyLog = {
    ...prevDailyLog,
    [todayStr]: {
      date: todayStr,
      sessionsCount: (prevDay.sessionsCount || 0) + 1,
      uniqueMissionIds: nextUnique,
      tasksFirstTry: (prevDay.tasksFirstTry || 0) + tasksFirstTry,
      tasksTotal: (prevDay.tasksTotal || 0) + tasksTotal,
      mistakes: (prevDay.mistakes || 0) + finalMistakes,
      starsEarned: (prevDay.starsEarned || 0) + bonusStars,
      xpEarned: (prevDay.xpEarned || 0) + xpEarned,
      durationSec: (prevDay.durationSec || 0) + clampedDuration,
      bySubject: nextBySubject,
      lastTime: timeStr,
      items: nextItems,
    },
  };

  return {
    updatedMissionEntry,
    updatedDailyLog,
  };
};

// Будує повну карту реальної активності по днях (об'єднує новий dailyLog + історичні дані з missions.lastPlayed)
export const buildUnifiedDailyActivityMap = (child, academicCalendar) => {
  const result = {};
  const rawLog = child?.dailyLog || {};
  const missionsMap = child?.missions || {};

  // 1. Копіюємо всі точні записи з dailyLog
  for (const [dateKey, entry] of Object.entries(rawLog)) {
    if (!entry || typeof entry !== 'object') continue;
    const uniqueCount = Array.isArray(entry.uniqueMissionIds)
      ? entry.uniqueMissionIds.length
      : entry.sessionsCount || 0;
    const accuracy =
      entry.tasksTotal > 0 ? Math.round((entry.tasksFirstTry / entry.tasksTotal) * 100) : null;
    result[dateKey] = {
      date: dateKey,
      sessionsCount: entry.sessionsCount || uniqueCount || 0,
      uniqueMissionsCount: uniqueCount,
      uniqueMissionIds: Array.isArray(entry.uniqueMissionIds) ? [...entry.uniqueMissionIds] : [],
      tasksFirstTry: entry.tasksFirstTry || 0,
      tasksTotal: entry.tasksTotal || 0,
      accuracy,
      mistakes: entry.mistakes ?? null,
      starsEarned: entry.starsEarned || 0,
      xpEarned: entry.xpEarned || 0,
      durationSec: entry.durationSec || 0,
      bySubject: entry.bySubject || null,
      lastTime: entry.lastTime || null,
      items: Array.isArray(entry.items) ? [...entry.items] : [],
      isHistoricalFallback: false,
    };
  }

  // 2. Доповнюємо історичними проходженнями з child.missions (якщо місії були пройдені до появи dailyLog)
  for (const [missionId, mEntry] of Object.entries(missionsMap)) {
    if (!mEntry || !(mEntry.stars > 0)) continue;
    const curriculumDate = missionId.includes('__m') ? missionId.split('__m')[0] : null;
    const playedDate = mEntry.lastPlayed || curriculumDate;
    if (!playedDate) continue;

    // Якщо в dailyLog цей missionId вже враховано в цей день — пропускаємо
    if (result[playedDate] && !result[playedDate].isHistoricalFallback) {
      if (!result[playedDate].uniqueMissionIds.includes(missionId)) {
        result[playedDate].uniqueMissionIds.push(missionId);
        result[playedDate].uniqueMissionsCount = result[playedDate].uniqueMissionIds.length;
      }
      continue;
    }

    if (!result[playedDate]) {
      result[playedDate] = {
        date: playedDate,
        sessionsCount: 0,
        uniqueMissionsCount: 0,
        uniqueMissionIds: [],
        tasksFirstTry: 0,
        tasksTotal: 0,
        accuracy: null,
        mistakes: null,
        starsEarned: 0,
        xpEarned: 0,
        durationSec: 0,
        bySubject: null,
        lastTime: null,
        items: [],
        isHistoricalFallback: true,
      };
    }

    const bucket = result[playedDate];
    bucket.sessionsCount += mEntry.attempts || 1;
    if (!bucket.uniqueMissionIds.includes(missionId)) {
      bucket.uniqueMissionIds.push(missionId);
      bucket.uniqueMissionsCount = bucket.uniqueMissionIds.length;
    }
    bucket.starsEarned += mEntry.stars || 0;
    bucket.durationSec += mEntry.lastDurationSec || 0;

    // Знаходимо назву місії з програми, якщо можливо
    let title = missionId;
    let emoji = '🚀';
    let subject = 'math';
    if (curriculumDate && academicCalendar?.dayMap?.[curriculumDate]) {
      const dayMissions = getMissionsForDay(academicCalendar.dayMap[curriculumDate]);
      const found = dayMissions.find((dm) => dm.id === missionId);
      if (found) {
        title = found.title;
        emoji = found.emoji;
        subject = found.subject;
      }
    }

    bucket.items.push({
      missionId,
      title,
      emoji,
      subject,
      curriculumDate: curriculumDate || playedDate,
      isWeekendBonus: Boolean(mEntry.isWeekendBonus),
      starsEarned: mEntry.stars,
      bonusStars: mEntry.stars,
      xpEarned: null,
      mistakes: typeof mEntry.bestMistakes === 'number' ? mEntry.bestMistakes : null,
      durationSec: mEntry.lastDurationSec || 0,
      time: null,
    });
  }

  // 3. Якщо є дати в activityDates без записів — позначаємо факт активності
  for (const dStr of child?.activityDates || []) {
    if (!result[dStr]) {
      result[dStr] = {
        date: dStr,
        sessionsCount: 1,
        uniqueMissionsCount: 1,
        uniqueMissionIds: [],
        tasksFirstTry: 0,
        tasksTotal: 0,
        accuracy: null,
        mistakes: null,
        starsEarned: 0,
        xpEarned: 0,
        durationSec: 0,
        bySubject: null,
        lastTime: null,
        items: [],
        isHistoricalFallback: true,
      };
    }
  }

  return result;
};

// Повертає останні N реальних календарних днів (за замовчуванням 14) із показниками активності
export const getRecentDailySeries = (activityMap, daysCount = 14, now = new Date()) => {
  const todayKey = getTodayDateKey(now);
  const series = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateKey = formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
    const wd = getMondayFirstWeekday(d);
    const log = activityMap[dateKey] || null;
    series.push({
      dateKey,
      dayNum: d.getDate(),
      monthNum: d.getMonth() + 1,
      shortDate: `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`,
      weekdayShort: WEEKDAY_SHORT[wd],
      isWeekend: wd >= 5,
      isToday: dateKey === todayKey,
      missionsCount: log?.uniqueMissionsCount || 0,
      sessionsCount: log?.sessionsCount || 0,
      starsEarned: log?.starsEarned || 0,
      xpEarned: log?.xpEarned || 0,
      durationSec: log?.durationSec || 0,
      accuracy: log?.accuracy ?? null,
    });
  }
  return series;
};

// Детальна розбивка 7 місій конкретного дня навчальної програми
export const getCurriculumDayMissionDetails = (child, dayInfo) => {
  if (!dayInfo) return [];
  const missionsMap = child?.missions || {};
  const dayMissions = getMissionsForDay(dayInfo);

  return dayMissions.map((m) => {
    const entry = missionsMap[m.id] || null;
    const stars = entry?.stars || 0;
    return {
      ...m,
      completed: stars > 0,
      stars,
      attempts: entry?.attempts || (stars > 0 ? 1 : 0),
      bestMistakes: typeof entry?.bestMistakes === 'number' ? entry.bestMistakes : null,
      lastDurationSec: entry?.lastDurationSec || 0,
      lastPlayed: entry?.lastPlayed || null,
    };
  });
};

// Короткий статус «Сьогодні» для картки дитини у верхньому списку Панелі Батьків
export const getChildTodayQuickStatus = (child, academicCalendar, now = new Date()) => {
  const todayKey = getTodayDateKey(now);
  const missionsMap = child?.missions || {};

  let todayCurriculumDone = 0;
  if (academicCalendar?.dayMap?.[todayKey]) {
    for (let slot = 0; slot < MISSIONS_PER_DAY; slot++) {
      if (missionsMap[makeDayMissionId(todayKey, slot)]?.stars > 0) {
        todayCurriculumDone += 1;
      }
    }
  }

  const activityMap = buildUnifiedDailyActivityMap(child, academicCalendar);
  const todayLog = activityMap[todayKey] || null;
  const missionsPlayedToday = todayLog?.uniqueMissionsCount || 0;

  return {
    todayKey,
    studiedToday: missionsPlayedToday > 0 || todayCurriculumDone > 0,
    todayCurriculumDone,
    missionsPlayedToday,
    starsToday: todayLog?.starsEarned || 0,
    durationSecToday: todayLog?.durationSec || 0,
    accuracyToday: todayLog?.accuracy ?? null,
  };
};
