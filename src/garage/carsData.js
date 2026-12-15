// ============================================================================
// КАТАЛОГ АВТОМОБІЛІВ ТА ТЮНІНГУ (ОРИГІНАЛЬНІ МОДЕЛІ БЕЗ ТОРГОВИХ МАРОК)
// Усі силуети натхненні культовими авто, але мають оригінальні назви й дизайн
// ============================================================================

export const CARS_CATALOG = [
  {
    id: 'city-spark',
    name: 'Іскра Міні',
    category: 'Міський хетчбек',
    desc: 'Швидкий і спритний міський компакт — чудовий старт для твого першого гаража!',
    price: 10,
    defaultColor: '#38bdf8',
    badge: 'Старт',
    stats: { speed: 62, handling: 88, style: 70 },
  },
  {
    id: 'rally-subi',
    name: 'Тайфун Ралі',
    category: 'Ралійний седан',
    desc: 'Легендарний повнопривідний боєць із повітрозабірником на капоті для будь-яких трас!',
    price: 25,
    defaultColor: '#2563eb',
    badge: 'Ралі',
    stats: { speed: 80, handling: 90, style: 82 },
  },
  {
    id: 'samurai-mk2',
    name: 'Самурай MK-II',
    category: 'JDM Дрифт-седан',
    desc: 'Культовий японський 4-дверний спорт-седан 90-х із довгим капотом та ідеальним балансом для дрифту!',
    price: 35,
    defaultColor: '#f8fafc',
    badge: '🔥 Хіт дрифту',
    featured: true,
    stats: { speed: 86, handling: 94, style: 96 },
  },
  {
    id: 'horizon-gt',
    name: 'Горизонт GT',
    category: 'Спорткупе',
    desc: 'Стрімке вуличне купе з фірмовим спортивним силуетом і характером чемпіона.',
    price: 55,
    defaultColor: '#94a3b8',
    badge: 'Спорт',
    stats: { speed: 92, handling: 91, style: 94 },
  },
  {
    id: 'thunder-v8',
    name: 'Грім V8',
    category: 'Класичний фастбек',
    desc: 'Потужний класичний масл-кар із довгим мускулистим капотом і гучним мотором!',
    price: 65,
    defaultColor: '#dc2626',
    badge: 'Класика',
    stats: { speed: 90, handling: 78, style: 95 },
  },
  {
    id: 'titan-4x4',
    name: 'Титан 4×4',
    category: 'Позашляховик',
    desc: 'Незламний квадратний всюдихід із запасним колесом — проїде навіть по Марсу!',
    price: 80,
    defaultColor: '#10b981',
    badge: '4×4',
    stats: { speed: 74, handling: 86, style: 92 },
  },
  {
    id: 'cyber-wedge',
    name: 'Кібер-Клин',
    category: 'Електропікап майбутнього',
    desc: 'Футуристичний кутастий електропікап із суцільною світловою смугою!',
    price: 95,
    defaultColor: '#cbd5e1',
    badge: 'Майбутнє',
    stats: { speed: 88, handling: 82, style: 97 },
  },
  {
    id: 'hyper-nova',
    name: 'Гіпер-Нова',
    category: 'Гіперкар',
    desc: 'Надшвидкий космічний суперкар із клиноподібним кузовом — вершина колекції!',
    price: 140,
    defaultColor: '#f59e0b',
    badge: '👑 Легенда',
    stats: { speed: 100, handling: 96, style: 100 },
  },
];

// Опції тюнінгу: фарба кузова
export const PAINT_OPTIONS = [
  { id: 'pearl', name: 'Білий Перл', hex: '#f8fafc', darkHex: '#cbd5e1', price: 0 },
  { id: 'silver', name: 'Срібло Металік', hex: '#94a3b8', darkHex: '#475569', price: 5 },
  { id: 'crimson', name: 'Полум’я', hex: '#ef4444', darkHex: '#991b1b', price: 8 },
  { id: 'cobalt', name: 'Космічний Синій', hex: '#2563eb', darkHex: '#1e3a8a', price: 8 },
  { id: 'emerald', name: 'Смарагд', hex: '#10b981', darkHex: '#065f46', price: 10 },
  { id: 'solar', name: 'Сонячний', hex: '#facc15', darkHex: '#ca8a04', price: 10 },
  { id: 'chameleon', name: 'Хамелеон', hex: '#a855f7', darkHex: '#581c87', price: 14 },
  { id: 'midnight', name: 'Чорний Ніндзя', hex: '#1e293b', darkHex: '#020617', price: 14 },
  { id: 'gold', name: 'Золотий Чемпіон', hex: '#f59e0b', darkHex: '#92400e', price: 20 },
];

// Опції тюнінгу: диски
export const WHEEL_OPTIONS = [
  { id: 'classic', name: 'Класичні', price: 0, rimColor: '#cbd5e1', accent: '#64748b' },
  { id: 'sport5', name: 'Спорт 5-спиць', price: 8, rimColor: '#e2e8f0', accent: '#38bdf8' },
  { id: 'gold-drift', name: 'Золоті Дрифт', price: 14, rimColor: '#fbbf24', accent: '#b45309' },
  { id: 'cyber-turbo', name: 'Кібер-Турбо', price: 18, rimColor: '#22d3ee', accent: '#6366f1' },
];

// Опції тюнінгу: спойлер
export const SPOILER_OPTIONS = [
  { id: 'none', name: 'Без спойлера', price: 0 },
  { id: 'lip', name: 'Ліп-спойлер', price: 8 },
  { id: 'sport', name: 'Спорт-крило', price: 14 },
  { id: 'gt-wing', name: 'GT-Антикрило', price: 22 },
];

// Опції тюнінгу: неон під днищем
export const NEON_OPTIONS = [
  { id: 'none', name: 'Без неону', hex: null, price: 0 },
  { id: 'cyan', name: 'Блакитний', hex: '#22d3ee', price: 10 },
  { id: 'pink', name: 'Неон-Рожевий', hex: '#f472b6', price: 10 },
  { id: 'lime', name: 'Лаймовий', hex: '#a3e635', price: 12 },
  { id: 'fire', name: 'Вогняний', hex: '#fb923c', price: 15 },
];

// Опції тюнінгу: вініл / наліпки
export const DECAL_OPTIONS = [
  { id: 'none', name: 'Чистий кузов', price: 0 },
  { id: 'stripe', name: 'Гоночна смуга', price: 8 },
  { id: 'bolt', name: 'Блискавка ⚡', price: 12 },
  { id: 'stars', name: 'Космо-зірки ✨', price: 14 },
  { id: 'dragon', name: 'Дрифт-полум’я 🔥', price: 20 },
];

export const getCarById = (carId) => CARS_CATALOG.find((c) => c.id === carId) || CARS_CATALOG[0];

// Повернення 70% від вартості авто + куплених деталей тюнінгу при продажі
export const getCarSellPrice = (ownedCar) => {
  const model = getCarById(ownedCar.carId);
  const basePrice = model?.price || 10;
  const unlocked = ownedCar.unlockedParts || {};

  let partsSpent = 0;
  const sumParts = (list, ids = []) => {
    for (const id of ids) {
      const found = list.find((item) => item.id === id);
      if (found && found.price > 0) partsSpent += found.price;
    }
  };

  sumParts(PAINT_OPTIONS, unlocked.paint);
  sumParts(WHEEL_OPTIONS, unlocked.wheels);
  sumParts(SPOILER_OPTIONS, unlocked.spoiler);
  sumParts(NEON_OPTIONS, unlocked.neon);
  sumParts(DECAL_OPTIONS, unlocked.decal);

  return Math.max(5, Math.round((basePrice + partsSpent) * 0.7));
};

// Створює новий запис купленої машини в гаражі
export const createOwnedCarEntry = (carModel) => {
  const defaultPaint =
    PAINT_OPTIONS.find((p) => p.hex.toLowerCase() === carModel.defaultColor?.toLowerCase()) ||
    PAINT_OPTIONS[0];

  return {
    instanceId: `car_${carModel.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    carId: carModel.id,
    boughtAt: new Date().toISOString().slice(0, 10),
    paint: defaultPaint.id,
    wheels: 'classic',
    spoiler: 'none',
    neon: 'none',
    decal: 'none',
    unlockedParts: {
      paint: Array.from(new Set(['pearl', defaultPaint.id])),
      wheels: ['classic'],
      spoiler: ['none'],
      neon: ['none'],
      decal: ['none'],
    },
  };
};

// Безпечна нормалізація об’єкта гаража зі старого чи нового профілю Firestore
export const normalizeGarage = (rawGarage) => {
  const owned = Array.isArray(rawGarage?.ownedCars) ? rawGarage.ownedCars : [];
  const activeInstanceId =
    rawGarage?.activeInstanceId && owned.some((c) => c.instanceId === rawGarage.activeInstanceId)
      ? rawGarage.activeInstanceId
      : owned[0]?.instanceId || null;

  return {
    ownedCars: owned,
    activeInstanceId,
    tunedOnce: Boolean(rawGarage?.tunedOnce),
  };
};
