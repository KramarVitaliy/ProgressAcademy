import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Star,
  TrendingUp,
  ListChecks,
  History,
  Gift,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  MISSIONS_PER_DAY,
  WEEKDAY_SHORT,
  WEEKDAY_FULL,
  makeDayMissionId,
  getMondayFirstWeekday,
} from '../curriculum/calendar';
import {
  buildUnifiedDailyActivityMap,
  getRecentDailySeries,
  getCurriculumDayMissionDetails,
  formatStudyDuration,
} from './dailyProgressUtils';

const SUBJECT_LABELS = {
  math: { title: 'Математика', badge: 'bg-blue-500/20 text-blue-300 border-blue-400/30' },
  lang: { title: 'Укр. мова і читання', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' },
  logic: { title: 'Логіка, ЯДС, Англ.', badge: 'bg-amber-500/20 text-amber-300 border-amber-400/30' },
};

const formatHumanDate = (dateKey, todayKey) => {
  if (!dateKey) return '';
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  const [y, m, d] = parts;
  const dateObj = new Date(y, m - 1, d);
  const wd = WEEKDAY_FULL[getMondayFirstWeekday(dateObj)] || '';
  const ddmm = `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
  if (dateKey === todayKey) return `Сьогодні • ${ddmm} (${wd})`;
  return `${ddmm} (${wd})`;
};

export default function AdminDailyTracker({ child, academicCalendar }) {
  const todayKey = academicCalendar.todayKey;
  const defaultInspectKey = academicCalendar.defaultDayKey;

  const [viewTab, setViewTab] = useState('calendar'); // 'calendar' | 'journal'
  const [adminMonthIdx, setAdminMonthIdx] = useState(
    () => academicCalendar.dayMap[defaultInspectKey]?.monthIndex ?? 0
  );
  const [inspectedDateKey, setInspectedDateKey] = useState(defaultInspectKey);
  const [expandedJournalDate, setExpandedJournalDate] = useState(todayKey);

  // При перемиканні між дітьми скидаємо вибір на поточний день
  useEffect(() => {
    setInspectedDateKey(defaultInspectKey);
    setAdminMonthIdx(academicCalendar.dayMap[defaultInspectKey]?.monthIndex ?? 0);
    setExpandedJournalDate(todayKey);
  }, [child?.id, defaultInspectKey, todayKey, academicCalendar.dayMap]);

  // Повна карта реальної активності дитини по днях
  const activityMap = useMemo(
    () => buildUnifiedDailyActivityMap(child, academicCalendar),
    [child, academicCalendar]
  );

  // Серія останніх 14 календарних днів
  const recent14Days = useMemo(
    () => getRecentDailySeries(activityMap, 14, new Date()),
    [activityMap]
  );

  // Підрахунок виконання плану сьогодні + за останні 7 днів + пропущених будніх днів до сьогодні
  const overviewMetrics = useMemo(() => {
    const missionsMap = child?.missions || {};

    let todayPlanDone = 0;
    let todayPlanStars = 0;
    if (academicCalendar.dayMap[todayKey]) {
      for (let slot = 0; slot < MISSIONS_PER_DAY; slot++) {
        const st = missionsMap[makeDayMissionId(todayKey, slot)]?.stars || 0;
        if (st > 0) {
          todayPlanDone += 1;
          todayPlanStars += st;
        }
      }
    }

    const todayActual = activityMap[todayKey] || null;
    const last7 = recent14Days.slice(-7);
    const activeDaysLast7 = last7.filter((d) => d.missionsCount > 0).length;
    const durationLast7Sec = last7.reduce((acc, d) => acc + (d.durationSec || 0), 0);
    const missionsLast7 = last7.reduce((acc, d) => acc + (d.missionsCount || 0), 0);

    // Рахуємо навчальні будні від початку навчального року до сьогодні включно
    let missedStudyDays = 0;
    let partialStudyDays = 0;
    let completedStudyDaysUpToToday = 0;

    for (const d of academicCalendar.allDays) {
      if (d.dateKey > todayKey) break;
      if (d.isWeekend) continue;
      let done = 0;
      for (let slot = 0; slot < MISSIONS_PER_DAY; slot++) {
        if (missionsMap[makeDayMissionId(d.dateKey, slot)]?.stars > 0) done += 1;
      }
      if (done === 0 && d.dateKey < todayKey) missedStudyDays += 1;
      else if (done > 0 && done < MISSIONS_PER_DAY) partialStudyDays += 1;
      else if (done >= MISSIONS_PER_DAY) completedStudyDaysUpToToday += 1;
    }

    return {
      todayPlanDone,
      todayPlanStars,
      todayActualMissions: todayActual?.uniqueMissionsCount || 0,
      todayActualStars: todayActual?.starsEarned || 0,
      todayDurationSec: todayActual?.durationSec || 0,
      todayAccuracy: todayActual?.accuracy ?? null,
      activeDaysLast7,
      durationLast7Sec,
      missionsLast7,
      missedStudyDays,
      partialStudyDays,
      completedStudyDaysUpToToday,
    };
  }, [child?.missions, academicCalendar, todayKey, activityMap, recent14Days]);

  // Відсортований список усіх реальних дат, коли дитина займалася (від найсвіжішої)
  const journalEntries = useMemo(() => {
    return Object.values(activityMap).sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [activityMap]);

  const selectedMonthObj = academicCalendar.months[adminMonthIdx] || academicCalendar.months[0];
  const inspectedDayInfo = academicCalendar.dayMap[inspectedDateKey] || null;
  const inspectedCurriculumMissions = useMemo(
    () => getCurriculumDayMissionDetails(child, inspectedDayInfo),
    [child, inspectedDayInfo]
  );
  const inspectedActualLog = activityMap[inspectedDateKey] || null;

  const handleSelectDate = (dateKey) => {
    setInspectedDateKey(dateKey);
    if (academicCalendar.dayMap[dateKey]) {
      setAdminMonthIdx(academicCalendar.dayMap[dateKey].monthIndex);
    }
  };

  return (
    <div className="bg-slate-900 rounded-3xl p-5 sm:p-6 border border-white/10 space-y-6">
      {/* Заголовок секції */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-black text-white flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-emerald-400" />
            Щоденний контроль прогресу: {child.childName}
          </h3>
          <p className="text-xs text-slate-400 font-medium mt-0.5">
            Відстежуйте виконання щоденного плану з 7 місій, час навчання, точність і пропущені дні
          </p>
        </div>

        {/* Перемикач режимів */}
        <div className="flex rounded-2xl bg-slate-950 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setViewTab('calendar')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black flex items-center gap-1.5 transition ${
              viewTab === 'calendar'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            По днях програми
          </button>
          <button
            type="button"
            onClick={() => setViewTab('journal')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black flex items-center gap-1.5 transition ${
              viewTab === 'journal'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-4 h-4" />
            Журнал дат ({journalEntries.length})
          </button>
        </div>
      </div>

      {/* 4 KPI-картки (Сьогодні + 7 днів + Борги) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* План на сьогодні */}
        <div className="bg-slate-950/80 rounded-2xl p-4 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>ПЛАН НА СЬОГОДНІ</span>
            <span className="text-amber-300">⭐ {overviewMetrics.todayPlanStars}/21</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-white">
              {overviewMetrics.todayPlanDone} / {MISSIONS_PER_DAY}
            </span>
            <span
              className={`text-xs font-black px-2 py-0.5 rounded-full ${
                overviewMetrics.todayPlanDone >= MISSIONS_PER_DAY
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : overviewMetrics.todayPlanDone > 0
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'bg-white/10 text-slate-400'
              }`}
            >
              {overviewMetrics.todayPlanDone >= MISSIONS_PER_DAY
                ? 'Виконано!'
                : overviewMetrics.todayPlanDone > 0
                ? 'У процесі'
                : 'Ще 0/7'}
            </span>
          </div>
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 rounded-full transition-all"
              style={{ width: `${Math.round((overviewMetrics.todayPlanDone / MISSIONS_PER_DAY) * 100)}%` }}
            />
          </div>
        </div>

        {/* Фактично пройдено сьогодні */}
        <div className="bg-slate-950/80 rounded-2xl p-4 border border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>АКТИВНІСТЬ СЬОГОДНІ</span>
            {overviewMetrics.todayAccuracy !== null && (
              <span className="text-emerald-400">Точність {overviewMetrics.todayAccuracy}%</span>
            )}
          </div>
          <p className="text-2xl font-black text-white">
            {overviewMetrics.todayActualMissions} міс.
          </p>
          <p className="text-xs text-slate-400 font-medium">
            {overviewMetrics.todayActualMissions > 0
              ? `Зароблено сьогодні: +${overviewMetrics.todayActualStars} ⭐`
              : 'Сьогодні дитина ще не проходила місій'}
          </p>
        </div>

        {/* Час навчання */}
        <div className="bg-slate-950/80 rounded-2xl p-4 border border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>ЧАС НАВЧАННЯ</span>
            <Clock className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-indigo-300">
            {formatStudyDuration(overviewMetrics.todayDurationSec)}
          </p>
          <p className="text-xs text-slate-400 font-medium">
            За 7 днів: {formatStudyDuration(overviewMetrics.durationLast7Sec)} ({overviewMetrics.activeDaysLast7}/7 дн. активні)
          </p>
        </div>

        {/* Пропущені та неповні навчальні дні */}
        <div className="bg-slate-950/80 rounded-2xl p-4 border border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>ДИСЦИПЛІНА (БУДНІ)</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                overviewMetrics.missedStudyDays > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            />
          </div>
          <p className="text-2xl font-black text-white">
            {overviewMetrics.completedStudyDaysUpToToday} дн. 7/7
          </p>
          <p className="text-xs text-slate-400 font-medium">
            Неповних: <span className="text-sky-300 font-bold">{overviewMetrics.partialStudyDays}</span> •
            Пропущено: <span className="text-rose-300 font-bold">{overviewMetrics.missedStudyDays}</span>
          </p>
        </div>
      </div>

      {/* Стрічка-графік активності за останні 14 днів */}
      <div className="bg-slate-950/70 rounded-2xl p-4 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wide text-slate-300">
            📊 Щоденна активність за останні 14 днів (натисніть на день для деталей)
          </span>
          <span className="text-xs font-bold text-indigo-300">
            За 7 днів пройдено: {overviewMetrics.missionsLast7} місій
          </span>
        </div>

        <div className="grid grid-cols-7 sm:grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 items-end pt-2">
          {recent14Days.map((d) => {
            const heightPct = d.missionsCount > 0 ? Math.min(100, Math.max(18, Math.round((d.missionsCount / 7) * 100))) : 8;
            const isSelected = d.dateKey === inspectedDateKey;
            const barColor =
              d.missionsCount >= 7
                ? 'bg-emerald-400'
                : d.missionsCount > 0
                ? 'bg-indigo-400'
                : 'bg-white/10';

            return (
              <button
                key={d.dateKey}
                type="button"
                onClick={() => handleSelectDate(d.dateKey)}
                title={`${d.shortDate} (${d.weekdayShort}): ${d.missionsCount} місій`}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition ${
                  isSelected
                    ? 'bg-indigo-900/50 border-amber-400'
                    : d.isToday
                    ? 'bg-white/5 border-indigo-400/50'
                    : 'border-transparent hover:bg-white/5'
                }`}
              >
                <span className="text-[10px] font-black text-amber-300 h-3.5">
                  {d.missionsCount > 0 ? d.missionsCount : ''}
                </span>
                <div className="w-full h-14 bg-white/5 rounded-lg flex items-end p-0.5">
                  <div
                    className={`w-full rounded-md transition-all ${barColor}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className={`text-[10px] font-bold leading-none ${d.isWeekend ? 'text-amber-300' : 'text-slate-300'}`}>
                  {d.weekdayShort}
                </span>
                <span className="text-[9px] text-slate-500 font-semibold leading-none">
                  {d.shortDate}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== РЕЖИМ 1: КАЛЕНДАР ПРОГРАМИ + ІНСПЕКТОР ДНЯ ==================== */}
      {viewTab === 'calendar' && (
        <div className="space-y-4">
          {/* Перемикач 9 місяців */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {academicCalendar.months.map((m) => {
              const isSel = m.index === adminMonthIdx;
              return (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => setAdminMonthIdx(m.index)}
                  className={`px-3 py-2 rounded-xl text-xs font-black shrink-0 border transition flex items-center gap-1.5 ${
                    isSel
                      ? 'bg-indigo-600 text-white border-amber-400 shadow'
                      : 'bg-slate-950/80 text-slate-300 border-white/10 hover:border-indigo-400/50'
                  }`}
                >
                  <span>{m.emoji}</span>
                  <span>{m.name}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Сітка днів обраного місяця */}
            <div className="lg:col-span-7 bg-slate-950/80 rounded-2xl p-4 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-black text-white text-sm">
                  {selectedMonthObj.emoji} {selectedMonthObj.name} {selectedMonthObj.year}
                </h4>
                <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-bold text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> 7/7
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> 1–6/7
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block" /> Пропуск
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-fuchsia-400 inline-block" /> 🎁 Вихідний
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center">
                {WEEKDAY_SHORT.map((wd, idx) => (
                  <div
                    key={wd}
                    className={`text-[11px] font-black uppercase py-1 ${
                      idx >= 5 ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: selectedMonthObj.firstWeekday }).map((_, i) => (
                  <div key={`emp-${i}`} className="h-14 rounded-xl bg-white/[0.02]" />
                ))}

                {selectedMonthObj.days.map((d) => {
                  const missionsMap = child?.missions || {};
                  let done = 0;
                  let stars = 0;
                  for (let slot = 0; slot < MISSIONS_PER_DAY; slot++) {
                    const st = missionsMap[makeDayMissionId(d.dateKey, slot)]?.stars || 0;
                    if (st > 0) {
                      done += 1;
                      stars += st;
                    }
                  }
                  const isFull = done >= MISSIONS_PER_DAY;
                  const isMissedPastWeekday = !d.isWeekend && d.dateKey < todayKey && done === 0;
                  const isTodayCell = d.dateKey === todayKey;
                  const isInspected = d.dateKey === inspectedDateKey;

                  let cls = 'bg-slate-900 border-white/10 text-slate-300 hover:border-indigo-400/60';
                  if (isFull) {
                    cls = 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100';
                  } else if (done > 0) {
                    cls = 'bg-sky-500/20 border-sky-400/60 text-sky-100';
                  } else if (isMissedPastWeekday) {
                    cls = 'bg-rose-500/10 border-rose-400/40 text-rose-200';
                  } else if (d.isWeekend) {
                    cls = 'bg-fuchsia-500/10 border-fuchsia-400/25 text-amber-100';
                  }

                  return (
                    <button
                      key={d.dateKey}
                      type="button"
                      onClick={() => setInspectedDateKey(d.dateKey)}
                      className={`h-14 rounded-xl border p-1.5 flex flex-col justify-between text-left transition ${cls} ${
                        isInspected ? 'ring-2 ring-amber-400' : isTodayCell ? 'ring-1 ring-indigo-400' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-black leading-none">{d.day}</span>
                        {d.isWeekend ? (
                          <span className="text-[10px] leading-none">🎁</span>
                        ) : isFull ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span>{done}/7</span>
                        {stars > 0 && <span className="text-amber-300">⭐{stars}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Інспектор конкретного обраного дня */}
            <div className="lg:col-span-5 bg-slate-950/80 rounded-2xl p-4 border border-white/10 space-y-4">
              <div className="border-b border-white/10 pb-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase text-indigo-300">
                    Деталі за обраний день
                  </span>
                  {inspectedDayInfo?.isWeekend && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black flex items-center gap-1">
                      <Gift className="w-3 h-3" /> Бонусний вихідний
                    </span>
                  )}
                </div>
                <h4 className="text-lg font-black text-white">
                  {inspectedDayInfo
                    ? `${inspectedDayInfo.label} ${inspectedDayInfo.year} • ${inspectedDayInfo.weekdayFull}`
                    : formatHumanDate(inspectedDateKey, todayKey)}
                </h4>
                {inspectedActualLog && (
                  <p className="text-xs text-emerald-300 font-bold">
                    Фактична активність у цю дату: {inspectedActualLog.uniqueMissionsCount} міс.
                    {inspectedActualLog.durationSec > 0
                      ? ` • ${formatStudyDuration(inspectedActualLog.durationSec)}`
                      : ''}
                    {inspectedActualLog.accuracy !== null
                      ? ` • Точність ${inspectedActualLog.accuracy}%`
                      : ''}
                  </p>
                )}
              </div>

              {inspectedDayInfo ? (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {inspectedCurriculumMissions.map((m) => {
                    const subj = SUBJECT_LABELS[m.subject] || SUBJECT_LABELS.logic;
                    return (
                      <div
                        key={m.id}
                        className={`rounded-xl p-3 border flex items-center justify-between gap-3 ${
                          m.completed
                            ? 'bg-emerald-500/10 border-emerald-400/30'
                            : 'bg-white/[0.03] border-white/10'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="text-xl leading-none mt-0.5">{m.emoji}</span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-black uppercase text-slate-400">
                                #{m.missionNumber}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${subj.badge}`}>
                                {m.isWeekendBonus ? 'Бонус' : subj.title}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm font-black text-white truncate">
                              {m.title}
                            </p>
                            {m.completed && (
                              <p className="text-[11px] text-slate-400 font-medium">
                                {m.bestMistakes === 0
                                  ? '💎 Без помилок'
                                  : m.bestMistakes !== null
                                  ? `Помилок: ${m.bestMistakes}`
                                  : 'Пройдено'}
                                {m.attempts > 1 ? ` • Спроб: ${m.attempts}` : ''}
                                {m.lastDurationSec > 0 ? ` • ${formatStudyDuration(m.lastDurationSec)}` : ''}
                                {m.lastPlayed ? ` • ${m.lastPlayed}` : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {m.completed ? (
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-4 h-4 ${
                                    s <= m.stars
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-white/15 fill-white/15'
                                  }`}
                                />
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold text-slate-500">Не пройдено</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Ця дата поза межами навчального календаря (Вересень – Травень). Перегляньте вкладку «Журнал дат».
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== РЕЖИМ 2: ХРОНОЛОГІЧНИЙ ЖУРНАЛ АКТИВНОСТІ ==================== */}
      {viewTab === 'journal' && (
        <div className="space-y-3">
          {journalEntries.length === 0 ? (
            <div className="bg-slate-950/70 rounded-2xl p-8 text-center border border-white/10 space-y-2">
              <ListChecks className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="font-black text-white">Ще немає записів щоденної активності</p>
              <p className="text-xs text-slate-400">
                Як тільки {child.childName} пройде першу місію, тут з’явиться детальний щоденний журнал із часом, точністю та оцінками.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {journalEntries.map((dayEntry) => {
                const isOpen = expandedJournalDate === dayEntry.date;
                return (
                  <div
                    key={dayEntry.date}
                    className="bg-slate-950/80 rounded-2xl border border-white/10 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedJournalDate(isOpen ? null : dayEntry.date)}
                      className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-white/[0.03] transition text-left"
                    >
                      <div className="space-y-0.5">
                        <p className="font-black text-white text-sm sm:text-base">
                          {formatHumanDate(dayEntry.date, todayKey)}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-400">
                          <span className="text-emerald-300">
                            ✅ Місій: {dayEntry.uniqueMissionsCount}
                            {dayEntry.sessionsCount > dayEntry.uniqueMissionsCount
                              ? ` (спроб: ${dayEntry.sessionsCount})`
                              : ''}
                          </span>
                          {dayEntry.durationSec > 0 && (
                            <span className="text-indigo-300">
                              ⏱️ {formatStudyDuration(dayEntry.durationSec)}
                            </span>
                          )}
                          {dayEntry.accuracy !== null && (
                            <span
                              className={
                                dayEntry.accuracy >= 80 ? 'text-emerald-400' : 'text-amber-300'
                              }
                            >
                              🎯 Точність: {dayEntry.accuracy}%
                            </span>
                          )}
                          {dayEntry.mistakes !== null && (
                            <span>Помилок: {dayEntry.mistakes}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right text-xs font-black">
                          {dayEntry.starsEarned > 0 && (
                            <span className="text-amber-300">+{dayEntry.starsEarned} ⭐</span>
                          )}
                          {dayEntry.xpEarned > 0 && (
                            <span className="text-indigo-300 ml-2">+{dayEntry.xpEarned} XP</span>
                          )}
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-5 h-5 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-2 border-t border-white/10 space-y-3">
                        {/* Розбивка точності по предметах за цей день */}
                        {dayEntry.bySubject && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {(['math', 'lang', 'logic']).map((sKey) => {
                              const st = dayEntry.bySubject[sKey];
                              if (!st || !st.total) return null;
                              const acc = Math.round((st.correct / st.total) * 100);
                              return (
                                <div
                                  key={sKey}
                                  className="bg-white/5 rounded-xl px-3 py-2 border border-white/10 flex items-center justify-between text-xs font-bold"
                                >
                                  <span className="text-slate-300">{SUBJECT_LABELS[sKey].title}</span>
                                  <span className="text-white">
                                    {acc}% ({st.correct}/{st.total})
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Хронологія виконаних місій у цей день */}
                        {dayEntry.items.length > 0 ? (
                          <div className="space-y-1.5">
                            {dayEntry.items.map((it, idx) => (
                              <div
                                key={`${it.missionId}-${idx}`}
                                className="bg-slate-900/90 rounded-xl px-3 py-2 border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {it.time && (
                                    <span className="font-mono text-[11px] text-indigo-300 bg-indigo-500/15 px-1.5 py-0.5 rounded">
                                      {it.time}
                                    </span>
                                  )}
                                  <span>{it.emoji}</span>
                                  <span className="font-bold text-white truncate">{it.title}</span>
                                  {it.curriculumDate && it.curriculumDate !== dayEntry.date && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                      за {it.curriculumDate}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2.5 font-bold text-slate-300">
                                  {it.durationSec > 0 && (
                                    <span className="text-slate-400">
                                      {formatStudyDuration(it.durationSec)}
                                    </span>
                                  )}
                                  {it.mistakes !== null && (
                                    <span className={it.mistakes === 0 ? 'text-emerald-400' : 'text-amber-300'}>
                                      {it.mistakes === 0 ? '0 помилок' : `${it.mistakes} пом.`}
                                    </span>
                                  )}
                                  <span className="text-amber-300">
                                    {'⭐'.repeat(Math.max(1, it.starsEarned || 1))}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">
                            Зафіксовано активність у цей день (детальний лог доступний для нових проходжень).
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
