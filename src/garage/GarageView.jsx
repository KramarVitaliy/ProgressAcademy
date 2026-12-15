import React, { useState, useMemo } from 'react';
import {
  Car,
  ShoppingBag,
  Wrench,
  Star,
  Check,
  Sparkles,
  Trash2,
  Crown,
  Lock,
  X,
  Box,
} from 'lucide-react';
import CarIllustration from './CarIllustration';
import CarViewer3D from './CarViewer3D';
import {
  CARS_CATALOG,
  PAINT_OPTIONS,
  WHEEL_OPTIONS,
  SPOILER_OPTIONS,
  NEON_OPTIONS,
  DECAL_OPTIONS,
  getCarById,
  getCarSellPrice,
  createOwnedCarEntry,
  normalizeGarage,
} from './carsData';

const TUNING_CATEGORIES = [
  { id: 'paint', label: '🎨 Фарба', options: PAINT_OPTIONS },
  { id: 'wheels', label: '🛞 Диски', options: WHEEL_OPTIONS },
  { id: 'spoiler', label: '🪽 Спойлер', options: SPOILER_OPTIONS },
  { id: 'neon', label: '✨ Неон', options: NEON_OPTIONS },
  { id: 'decal', label: '⚡ Вініл', options: DECAL_OPTIONS },
];

export default function GarageView({ activeChild, onUpdateProfile, soundFX }) {
  const garage = useMemo(() => normalizeGarage(activeChild?.garage), [activeChild?.garage]);
  const stars = activeChild?.stars || 0;

  // Якщо в гаражі ще порожньо — одразу відкриваємо Автомагазин, щоб дитина побачила машини
  const [subTab, setSubTab] = useState(() => (garage.ownedCars.length > 0 ? 'garage' : 'shop'));
  const [tuningCarId, setTuningCarId] = useState(
    () => garage.activeInstanceId || garage.ownedCars[0]?.instanceId || null
  );
  const [tuningCategory, setTuningCategory] = useState('paint');
  const [previewOverride, setPreviewOverride] = useState(null); // { category, option }
  const [sellConfirmCar, setSellConfirmCar] = useState(null);
  const [inspect3DCar, setInspect3DCar] = useState(null); // { carId, paint, wheels, spoiler, neon, decal, shopModel?, ownedInstanceId? }
  const [tuningViewMode, setTuningViewMode] = useState('3d'); // '3d' | '2d'
  const [notice, setNotice] = useState(null); // { type: 'ok' | 'warn', text }

  const showNotice = (text, type = 'ok') => {
    setNotice({ type, text });
    setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const selectedTuningCar = useMemo(() => {
    if (garage.ownedCars.length === 0) return null;
    return (
      garage.ownedCars.find((c) => c.instanceId === tuningCarId) ||
      garage.ownedCars.find((c) => c.instanceId === garage.activeInstanceId) ||
      garage.ownedCars[0]
    );
  }, [garage, tuningCarId]);

  // Покупка автомобіля в магазині
  const handleBuyCar = async (carModel) => {
    if (stars < carModel.price) {
      if (activeChild?.soundEnabled) soundFX?.playWrong();
      showNotice(`Потрібно ще ${carModel.price - stars} ⭐ — проходь місії, щоб накопичити!`, 'warn');
      return;
    }

    const newEntry = createOwnedCarEntry(carModel);
    const nextGarage = {
      ...garage,
      ownedCars: [...garage.ownedCars, newEntry],
      activeInstanceId: newEntry.instanceId,
    };

    const ok = await onUpdateProfile({
      stars: stars - carModel.price,
      garage: nextGarage,
      triggerAchievement: 'first-car',
    });

    if (ok) {
      if (activeChild?.soundEnabled) soundFX?.playVictory();
      setTuningCarId(newEntry.instanceId);
      setPreviewOverride(null);
      setSubTab('garage');
      showNotice(`Вітаємо! «${carModel.name}» тепер у твоєму гаражі! 🏎️`);
    }
  };

  // Продаж автомобіля з гаража (повернення 70% вартості авто + тюнінгу)
  const handleConfirmSell = async () => {
    if (!sellConfirmCar) return;
    const refund = getCarSellPrice(sellConfirmCar);
    const model = getCarById(sellConfirmCar.carId);
    const remaining = garage.ownedCars.filter((c) => c.instanceId !== sellConfirmCar.instanceId);
    const nextActiveId =
      garage.activeInstanceId === sellConfirmCar.instanceId
        ? remaining[0]?.instanceId || null
        : garage.activeInstanceId;

    const ok = await onUpdateProfile({
      stars: stars + refund,
      garage: {
        ...garage,
        ownedCars: remaining,
        activeInstanceId: nextActiveId,
      },
    });

    if (ok) {
      if (activeChild?.soundEnabled) soundFX?.playCorrect();
      if (tuningCarId === sellConfirmCar.instanceId) {
        setTuningCarId(nextActiveId);
      }
      setPreviewOverride(null);
      showNotice(`Продано «${model.name}»! Повернулося +${refund} ⭐ у гаманець.`);
    }
    setSellConfirmCar(null);
  };

  // Вибір головної машини в гаражі
  const handleSetActiveCar = async (instanceId) => {
    if (activeChild?.soundEnabled) soundFX?.playClick();
    await onUpdateProfile({
      garage: {
        ...garage,
        activeInstanceId: instanceId,
      },
    });
    showNotice('Головне авто оновлено! ⭐');
  };

  // Вибір або примірка деталі тюнінгу
  const handleSelectTuningOption = async (category, option) => {
    if (!selectedTuningCar) return;
    const unlockedList = selectedTuningCar.unlockedParts?.[category] || [];
    const isUnlocked = option.price === 0 || unlockedList.includes(option.id);

    if (isUnlocked) {
      // Вже куплено — застосовуємо одразу безкоштовно
      setPreviewOverride(null);
      if (selectedTuningCar[category] === option.id) return;
      if (activeChild?.soundEnabled) soundFX?.playCorrect();

      const updatedCars = garage.ownedCars.map((c) =>
        c.instanceId === selectedTuningCar.instanceId ? { ...c, [category]: option.id } : c
      );
      await onUpdateProfile({
        garage: {
          ...garage,
          ownedCars: updatedCars,
          tunedOnce: true,
        },
        triggerAchievement: option.price > 0 ? 'tuning-master' : null,
      });
      showNotice(`Встановлено: ${option.name}! ✨`);
    } else {
      // Ще не куплено — вмикаємо живу примірку на подіумі!
      if (activeChild?.soundEnabled) soundFX?.playClick();
      setPreviewOverride({ category, option });
    }
  };

  // Покупка приміряної деталі тюнінгу
  const handleBuyPreviewPart = async () => {
    if (!selectedTuningCar || !previewOverride) return;
    const { category, option } = previewOverride;
    if (stars < option.price) {
      if (activeChild?.soundEnabled) soundFX?.playWrong();
      showNotice(`Бракує ${option.price - stars} ⭐ для «${option.name}»!`, 'warn');
      return;
    }

    const updatedCars = garage.ownedCars.map((c) => {
      if (c.instanceId !== selectedTuningCar.instanceId) return c;
      const prevUnlocked = c.unlockedParts || {};
      const catList = prevUnlocked[category] || [];
      return {
        ...c,
        [category]: option.id,
        unlockedParts: {
          ...prevUnlocked,
          [category]: Array.from(new Set([...catList, option.id])),
        },
      };
    });

    const ok = await onUpdateProfile({
      stars: stars - option.price,
      garage: {
        ...garage,
        ownedCars: updatedCars,
        tunedOnce: true,
      },
      triggerAchievement: 'tuning-master',
    });

    if (ok) {
      if (activeChild?.soundEnabled) soundFX?.playAchievement();
      setPreviewOverride(null);
      showNotice(`Куплено і встановлено «${option.name}»! 🔧✨`);
    }
  };

  const activeCategoryObj =
    TUNING_CATEGORIES.find((c) => c.id === tuningCategory) || TUNING_CATEGORIES[0];

  return (
    <div className="space-y-6">
      {/* Шапка Гаража + баланс зірок + перемикач 3 підвкладок */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 rounded-3xl p-5 sm:p-6 border-2 border-indigo-400/30 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2.5">
              <Car className="w-7 h-7 text-amber-400" />
              Мій Гараж та Автомагазин
            </h2>
            <p className="text-xs sm:text-sm text-indigo-200 font-medium mt-0.5">
              Купуй круті авто за зароблені зірочки, роби тюнінг і збирай власну колекцію!
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-4 py-2 rounded-2xl bg-amber-400/20 border border-amber-400/50 text-amber-300 font-black text-sm sm:text-base flex items-center gap-1.5">
              <Star className="w-5 h-5 fill-amber-300 text-amber-300" />
              <span>{stars} ⭐</span>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15 text-white font-black text-sm">
              🏎️ {garage.ownedCars.length}
            </div>
          </div>
        </div>

        {/* Підвкладки: Мій Гараж | Автомагазин | Тюнінг */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'garage', label: `Мій Гараж (${garage.ownedCars.length})`, icon: Car },
            { id: 'shop', label: 'Автомагазин', icon: ShoppingBag },
            { id: 'tuning', label: 'Тюнінг', icon: Wrench },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (activeChild?.soundEnabled) soundFX?.playClick();
                  setSubTab(tab.id);
                  setPreviewOverride(null);
                }}
                className={`py-2.5 px-3 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition ${
                  active
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg'
                    : 'bg-white/5 hover:bg-white/10 text-indigo-200 border border-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Сповіщення про покупку / продаж / тюнінг */}
      {notice && (
        <div
          className={`p-3.5 rounded-2xl font-bold text-sm text-center border ${
            notice.type === 'warn'
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-100'
              : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* ==================== 1. МІЙ ГАРАЖ ==================== */}
      {subTab === 'garage' && (
        <div className="space-y-4">
          {garage.ownedCars.length === 0 ? (
            <div className="bg-white/5 border-2 border-dashed border-indigo-400/40 rounded-3xl p-8 sm:p-10 text-center space-y-4">
              <div className="max-w-xs mx-auto opacity-85">
                <CarIllustration carId="samurai-mk2" paint="pearl" wheels="gold-drift" spoiler="sport" neon="cyan" />
              </div>
              <h3 className="text-2xl font-black text-white">Твій гараж поки що порожній!</h3>
              <p className="text-sm text-indigo-200 max-w-md mx-auto font-medium">
                Заглянь в Автомагазин — першу машинку можна купити вже за 10 ⭐, а легендарний дрифт-седан «Самурай MK-II» чекає за 35 ⭐!
              </p>
              <button
                type="button"
                onClick={() => setSubTab('shop')}
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black shadow-lg inline-flex items-center gap-2 hover:opacity-95 active:scale-95 transition"
              >
                <ShoppingBag className="w-5 h-5" />
                Відкрити Автомагазин
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {garage.ownedCars.map((owned) => {
                const model = getCarById(owned.carId);
                const isMain = garage.activeInstanceId === owned.instanceId;
                const sellPrice = getCarSellPrice(owned);
                return (
                  <div
                    key={owned.instanceId}
                    className={`rounded-3xl p-5 border-2 transition space-y-4 ${
                      isMain
                        ? 'bg-gradient-to-br from-indigo-900/60 to-slate-900 border-amber-400 shadow-xl shadow-amber-500/10'
                        : 'bg-white/5 border-white/10 hover:border-indigo-400/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xl font-black text-white">{model.name}</h3>
                          {isMain && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                              <Crown className="w-3 h-3" /> Головне
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-indigo-300 font-bold">{model.category}</p>
                      </div>
                      <span className="text-[11px] font-bold text-slate-400">{owned.boughtAt}</span>
                    </div>

                    {/* Живий рендер машини (клік відкриває 3D-огляд) */}
                    <button
                      type="button"
                      onClick={() => {
                        if (activeChild?.soundEnabled) soundFX?.playClick();
                        setInspect3DCar({
                          carId: owned.carId,
                          paint: owned.paint,
                          wheels: owned.wheels,
                          spoiler: owned.spoiler,
                          neon: owned.neon,
                          decal: owned.decal,
                          ownedInstanceId: owned.instanceId,
                        });
                      }}
                      title="Відкрити огляд 360° у 3D"
                      className="w-full bg-slate-950/70 hover:bg-slate-950 rounded-2xl p-3 border border-white/10 hover:border-indigo-400/60 transition relative group"
                    >
                      <span className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-indigo-500/30 border border-indigo-400/50 text-indigo-100 text-[10px] font-black flex items-center gap-1 group-hover:bg-indigo-500/50 transition">
                        <Box className="w-3 h-3" /> 3D
                      </span>
                      <CarIllustration
                        carId={owned.carId}
                        paint={owned.paint}
                        wheels={owned.wheels}
                        spoiler={owned.spoiler}
                        neon={owned.neon}
                        decal={owned.decal}
                        className="w-full h-36"
                      />
                    </button>

                    {/* Кнопки дій */}
                    <div className="flex flex-wrap items-center gap-2">
                      {!isMain && (
                        <button
                          type="button"
                          onClick={() => handleSetActiveCar(owned.instanceId)}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm transition"
                        >
                          ⭐ Головне
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (activeChild?.soundEnabled) soundFX?.playClick();
                          setTuningCarId(owned.instanceId);
                          setPreviewOverride(null);
                          setSubTab('tuning');
                        }}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:opacity-95 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow transition"
                      >
                        <Wrench className="w-4 h-4" />
                        Тюнінг
                      </button>
                      <button
                        type="button"
                        onClick={() => setSellConfirmCar(owned)}
                        className="py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold text-xs sm:text-sm flex items-center gap-1 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        +{sellPrice} ⭐
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. АВТОМАГАЗИН ==================== */}
      {subTab === 'shop' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CARS_CATALOG.map((car) => {
            const ownedCount = garage.ownedCars.filter((c) => c.carId === car.id).length;
            const canAfford = stars >= car.price;
            const defaultPaint =
              PAINT_OPTIONS.find((p) => p.hex.toLowerCase() === car.defaultColor?.toLowerCase())?.id ||
              'pearl';

            return (
              <div
                key={car.id}
                className={`rounded-3xl p-5 border-2 flex flex-col justify-between gap-4 transition ${
                  car.featured
                    ? 'bg-gradient-to-br from-amber-500/15 via-indigo-950 to-slate-900 border-amber-400/70 shadow-xl shadow-amber-500/10'
                    : 'bg-white/5 border-white/10 hover:border-indigo-400/50'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span
                          className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                            car.featured
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/30'
                          }`}
                        >
                          {car.badge}
                        </span>
                        {ownedCount > 0 && (
                          <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                            ✅ У гаражі ({ownedCount})
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl font-black text-white">{car.name}</h3>
                      <p className="text-xs text-indigo-300 font-bold">{car.category}</p>
                    </div>
                    <div className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-300 font-black text-base shrink-0">
                      {car.price} ⭐
                    </div>
                  </div>

                  {/* Прев’ю силуету (клік відкриває 360° 3D-огляд перед покупкою) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (activeChild?.soundEnabled) soundFX?.playClick();
                      setInspect3DCar({
                        carId: car.id,
                        paint: defaultPaint,
                        wheels: car.featured ? 'gold-drift' : 'classic',
                        spoiler: car.featured ? 'lip' : 'none',
                        neon: 'none',
                        decal: 'none',
                        shopModel: car,
                      });
                    }}
                    title="Оглянути авто в 3D перед покупкою"
                    className="w-full bg-slate-950/75 hover:bg-slate-950 rounded-2xl p-3 border border-white/10 hover:border-amber-400/60 transition relative group"
                  >
                    <span className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-indigo-500/30 border border-indigo-400/50 text-indigo-100 text-[10px] font-black flex items-center gap-1 group-hover:bg-amber-400 group-hover:text-slate-950 group-hover:border-amber-300 transition">
                      <Box className="w-3 h-3" /> Огляд 3D
                    </span>
                    <CarIllustration
                      carId={car.id}
                      paint={defaultPaint}
                      wheels={car.featured ? 'gold-drift' : 'classic'}
                      spoiler={car.featured ? 'lip' : 'none'}
                      className="w-full h-32"
                    />
                  </button>

                  <p className="text-xs sm:text-sm text-indigo-200 font-medium">{car.desc}</p>

                  {/* Характеристики */}
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-bold">
                    {[
                      { label: 'Швидкість', val: car.stats.speed, bar: 'bg-sky-400' },
                      { label: 'Керування', val: car.stats.handling, bar: 'bg-emerald-400' },
                      { label: 'Стиль', val: car.stats.style, bar: 'bg-amber-400' },
                    ].map((st) => (
                      <div key={st.label} className="bg-black/25 rounded-xl p-2 space-y-1">
                        <div className="flex justify-between text-slate-300">
                          <span>{st.label}</span>
                          <span className="text-white">{st.val}</span>
                        </div>
                        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div className={`h-full ${st.bar} rounded-full`} style={{ width: `${st.val}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleBuyCar(car)}
                  className={`w-full py-3 rounded-2xl font-black text-sm sm:text-base transition flex items-center justify-center gap-2 ${
                    canAfford
                      ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white shadow-lg hover:opacity-95 active:scale-95'
                      : 'bg-white/10 text-slate-400 border border-white/10 hover:bg-white/15'
                  }`}
                >
                  {canAfford ? (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      Купити за {car.price} ⭐
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      Потрібно ще {car.price - stars} ⭐
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== 3. ТЮНІНГ-СТУДІЯ ==================== */}
      {subTab === 'tuning' && (
        <div className="space-y-5">
          {!selectedTuningCar ? (
            <div className="bg-white/5 border border-white/10 rounded-3xl p-8 text-center space-y-4">
              <Wrench className="w-12 h-12 text-amber-400 mx-auto" />
              <h3 className="text-xl font-black text-white">Спочатку купи авто для тюнінгу!</h3>
              <p className="text-sm text-indigo-200">
                Як тільки у твоєму гаражі з’явиться перша машина, ти зможеш перефарбовувати її, ставити диски, спойлери, неон і наліпки.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('shop')}
                className="px-6 py-3 rounded-2xl bg-amber-400 text-slate-950 font-black"
              >
                Перейти в Автомагазин
              </button>
            </div>
          ) : (
            <>
              {/* Вибір авто, якщо їх 2+ */}
              {garage.ownedCars.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {garage.ownedCars.map((c) => {
                    const m = getCarById(c.carId);
                    const isSel = c.instanceId === selectedTuningCar.instanceId;
                    return (
                      <button
                        key={c.instanceId}
                        type="button"
                        onClick={() => {
                          setTuningCarId(c.instanceId);
                          setPreviewOverride(null);
                        }}
                        className={`px-4 py-2 rounded-xl font-black text-xs sm:text-sm shrink-0 border-2 transition ${
                          isSel
                            ? 'bg-indigo-600 text-white border-amber-400'
                            : 'bg-white/5 text-indigo-200 border-white/10 hover:border-indigo-400/50'
                        }`}
                      >
                        🏎️ {m.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Подіум із живим 3D / 2D прев’ю авто */}
              <div className="bg-gradient-to-b from-slate-900 via-indigo-950/90 to-slate-950 rounded-3xl p-4 sm:p-6 border-2 border-indigo-400/40 shadow-2xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-extrabold uppercase text-amber-400">
                      🔧 3D Тюнінг-майстерня
                    </span>
                    <h3 className="text-2xl font-black text-white">
                      {getCarById(selectedTuningCar.carId).name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {previewOverride && (
                      <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-200 text-xs font-black flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        Примірка
                      </span>
                    )}
                    <div className="flex rounded-xl bg-black/40 p-1 border border-white/10">
                      <button
                        type="button"
                        onClick={() => setTuningViewMode('3d')}
                        className={`px-3 py-1 rounded-lg text-xs font-black transition ${
                          tuningViewMode === '3d' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        3D
                      </button>
                      <button
                        type="button"
                        onClick={() => setTuningViewMode('2d')}
                        className={`px-3 py-1 rounded-lg text-xs font-black transition ${
                          tuningViewMode === '2d' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        2D
                      </button>
                    </div>
                  </div>
                </div>

                {tuningViewMode === '3d' ? (
                  <CarViewer3D
                    carId={selectedTuningCar.carId}
                    paint={
                      previewOverride?.category === 'paint'
                        ? previewOverride.option.id
                        : selectedTuningCar.paint
                    }
                    wheels={
                      previewOverride?.category === 'wheels'
                        ? previewOverride.option.id
                        : selectedTuningCar.wheels
                    }
                    spoiler={
                      previewOverride?.category === 'spoiler'
                        ? previewOverride.option.id
                        : selectedTuningCar.spoiler
                    }
                    neon={
                      previewOverride?.category === 'neon'
                        ? previewOverride.option.id
                        : selectedTuningCar.neon
                    }
                    decal={
                      previewOverride?.category === 'decal'
                        ? previewOverride.option.id
                        : selectedTuningCar.decal
                    }
                    heightClass="h-72 sm:h-96"
                  />
                ) : (
                  <div className="bg-black/40 rounded-2xl p-4 border border-white/10">
                    <CarIllustration
                      carId={selectedTuningCar.carId}
                      paint={
                        previewOverride?.category === 'paint'
                          ? previewOverride.option.id
                          : selectedTuningCar.paint
                      }
                      wheels={
                        previewOverride?.category === 'wheels'
                          ? previewOverride.option.id
                          : selectedTuningCar.wheels
                      }
                      spoiler={
                        previewOverride?.category === 'spoiler'
                          ? previewOverride.option.id
                          : selectedTuningCar.spoiler
                      }
                      neon={
                        previewOverride?.category === 'neon'
                          ? previewOverride.option.id
                          : selectedTuningCar.neon
                      }
                      decal={
                        previewOverride?.category === 'decal'
                          ? previewOverride.option.id
                          : selectedTuningCar.decal
                      }
                      className="w-full h-44 sm:h-52"
                    />
                  </div>
                )}

                {/* Панель покупки, якщо активована примірка платної деталі */}
                {previewOverride && (
                  <div className="bg-amber-500/15 border-2 border-amber-400/50 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-amber-200 uppercase">Примірка деталі</p>
                      <p className="text-base font-black text-white">
                        {previewOverride.option.name} — {previewOverride.option.price} ⭐
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewOverride(null)}
                        className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm"
                      >
                        Скасувати
                      </button>
                      <button
                        type="button"
                        onClick={handleBuyPreviewPart}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs sm:text-sm shadow-lg hover:opacity-95 active:scale-95 transition"
                      >
                        Купити за {previewOverride.option.price} ⭐
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Категорії тюнінгу */}
              <div className="flex flex-wrap gap-2">
                {TUNING_CATEGORIES.map((cat) => {
                  const active = cat.id === tuningCategory;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        if (activeChild?.soundEnabled) soundFX?.playClick();
                        setTuningCategory(cat.id);
                      }}
                      className={`px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm transition ${
                        active
                          ? 'bg-indigo-600 text-white shadow-lg border-2 border-amber-400'
                          : 'bg-white/5 hover:bg-white/10 text-indigo-200 border border-white/10'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Опції обраної категорії */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {activeCategoryObj.options.map((opt) => {
                  const unlockedList = selectedTuningCar.unlockedParts?.[tuningCategory] || [];
                  const isUnlocked = opt.price === 0 || unlockedList.includes(opt.id);
                  const isEquipped = selectedTuningCar[tuningCategory] === opt.id;
                  const isPreviewing =
                    previewOverride?.category === tuningCategory &&
                    previewOverride?.option.id === opt.id;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectTuningOption(tuningCategory, opt)}
                      className={`p-3.5 rounded-2xl border-2 text-left transition space-y-2 ${
                        isEquipped
                          ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-lg'
                          : isPreviewing
                          ? 'bg-amber-500/20 border-amber-400 text-white shadow-lg'
                          : 'bg-white/5 border-white/10 hover:border-indigo-400/60 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        {opt.hex ? (
                          <span
                            className="w-7 h-7 rounded-full border-2 border-white/50 shadow shrink-0"
                            style={{ backgroundColor: opt.hex }}
                          />
                        ) : opt.rimColor ? (
                          <span
                            className="w-7 h-7 rounded-full border-4 border-slate-900 shadow shrink-0"
                            style={{ backgroundColor: opt.rimColor }}
                          />
                        ) : (
                          <span className="text-lg leading-none">🔧</span>
                        )}

                        {isEquipped ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-300 uppercase">
                            <Check className="w-3.5 h-3.5" /> Стоїть
                          </span>
                        ) : isUnlocked ? (
                          <span className="text-[10px] font-black text-indigo-300 uppercase">
                            Куплено
                          </span>
                        ) : (
                          <span className="text-xs font-black text-amber-300">{opt.price} ⭐</span>
                        )}
                      </div>
                      <p className="font-black text-xs sm:text-sm leading-tight">{opt.name}</p>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Модальне вікно 3D-огляду авто (з Гаража або Автомагазину) */}
      {inspect3DCar && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="bg-slate-900 border-2 border-indigo-400/50 rounded-3xl p-4 sm:p-6 max-w-3xl w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-extrabold uppercase text-amber-400 flex items-center gap-1">
                  <Box className="w-3.5 h-3.5" /> Інтерактивний 3D-шоурум 360°
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-white">
                  {getCarById(inspect3DCar.carId).name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspect3DCar(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <CarViewer3D
              carId={inspect3DCar.carId}
              paint={inspect3DCar.paint}
              wheels={inspect3DCar.wheels}
              spoiler={inspect3DCar.spoiler}
              neon={inspect3DCar.neon}
              decal={inspect3DCar.decal}
              heightClass="h-72 sm:h-[420px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-indigo-200 font-medium">
                {getCarById(inspect3DCar.carId).desc}
              </p>
              <div className="flex items-center gap-2 ml-auto">
                {inspect3DCar.ownedInstanceId && (
                  <button
                    type="button"
                    onClick={() => {
                      setTuningCarId(inspect3DCar.ownedInstanceId);
                      setTuningViewMode('3d');
                      setInspect3DCar(null);
                      setSubTab('tuning');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-black text-sm flex items-center gap-1.5 shadow-lg"
                  >
                    <Wrench className="w-4 h-4" />
                    Тюнінг у 3D
                  </button>
                )}
                {inspect3DCar.shopModel && (
                  <button
                    type="button"
                    onClick={async () => {
                      const model = inspect3DCar.shopModel;
                      setInspect3DCar(null);
                      await handleBuyCar(model);
                    }}
                    className={`px-5 py-2.5 rounded-xl font-black text-sm flex items-center gap-1.5 shadow-lg ${
                      stars >= inspect3DCar.shopModel.price
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Купити за {inspect3DCar.shopModel.price} ⭐
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Модальне вікно підтвердження продажу авто */}
      {sellConfirmCar && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-rose-500/40 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-center">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSellConfirmCar(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <CarIllustration
              carId={sellConfirmCar.carId}
              paint={sellConfirmCar.paint}
              wheels={sellConfirmCar.wheels}
              spoiler={sellConfirmCar.spoiler}
              neon={sellConfirmCar.neon}
              decal={sellConfirmCar.decal}
              className="w-full h-28"
            />
            <h3 className="text-xl font-black text-white">
              Продати «{getCarById(sellConfirmCar.carId).name}»?
            </h3>
            <p className="text-sm text-slate-300 font-medium">
              Ти отримаєш <span className="text-amber-300 font-black">+{getCarSellPrice(sellConfirmCar)} ⭐</span> назад у гаманець (70% вартості авто та його тюнінгу).
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSellConfirmCar(null)}
                className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold"
              >
                Залишити
              </button>
              <button
                type="button"
                onClick={handleConfirmSell}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black"
              >
                Продати
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
