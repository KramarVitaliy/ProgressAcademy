// ============================================================================
// ГЕНЕРАТОР ЗАВДАНЬ НА ВЕСЬ НАВЧАЛЬНИЙ РІК (2 КЛАС НУШ: ВЕРЕСЕНЬ – ТРАВЕНЬ)
// - Повністю процедурна математика (тисячі унікальних прикладів і задач)
// - Розширені тематичні банки з Укр. мови, Читання, ЯДС, Англійської та Логіки
// - Прив’язка до вивченого матеріалу місяця (monthIndex: 0..8)
// - Вихідні місії (Сб–Нд): ігрові, без нового матеріалу, лише повторення і кмітливість
// ============================================================================
import { createSeededRng, hashString } from './calendar.js';

const TASKS_PER_MISSION = 5;

const randInt = (rng, min, max) => Math.floor(rng() * (max - min + 1)) + min;

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

const seededShuffle = (rng, arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// Безпечний парсер і обчислювач простих арифметичних виразів (+, -, ×, :) з урахуванням порядку дій
export function parseAndEvalExpression(rawExpr) {
  const cleaned = String(rawExpr || '')
    .replace(/\s+/g, '')
    .replace(/\*/g, '×')
    .replace(/\//g, ':')
    .replace(/÷/g, ':');

  if (!cleaned) return { ok: false, error: 'empty' };

  const tokens = cleaned.match(/\d+|[+\-×:]/g);
  if (!tokens || tokens.join('') !== cleaned) return { ok: false, error: 'syntax' };
  if (tokens.length < 3 || tokens.length % 2 === 0) return { ok: false, error: 'incomplete' };

  const numbers = [];
  const ops = [];
  for (let i = 0; i < tokens.length; i++) {
    if (i % 2 === 0) {
      if (!/^\d+$/.test(tokens[i])) return { ok: false, error: 'syntax' };
      numbers.push(Number(tokens[i]));
    } else {
      if (!/^[+\-×:]$/.test(tokens[i])) return { ok: false, error: 'syntax' };
      ops.push(tokens[i]);
    }
  }

  const nums1 = [numbers[0]];
  const ops1 = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const nextNum = numbers[i + 1];
    if (op === '×') {
      nums1[nums1.length - 1] = nums1[nums1.length - 1] * nextNum;
    } else if (op === ':') {
      if (nextNum === 0 || nums1[nums1.length - 1] % nextNum !== 0) {
        return { ok: false, error: 'division' };
      }
      nums1[nums1.length - 1] = nums1[nums1.length - 1] / nextNum;
    } else {
      ops1.push(op);
      nums1.push(nextNum);
    }
  }

  let value = nums1[0];
  for (let i = 0; i < ops1.length; i++) {
    if (ops1[i] === '+') value += nums1[i + 1];
    else value -= nums1[i + 1];
  }

  return { ok: true, value, numbers, ops };
}

export function validateExpressionTask(exprInput, answerInput, task) {
  const trimmedExpr = String(exprInput || '').trim();
  const trimmedAns = String(answerInput || '').trim();

  if (!trimmedExpr) {
    return { status: 'missing-expr', message: 'Спочатку склади вираз із чисел задачі!' };
  }

  const parsed = parseAndEvalExpression(trimmedExpr);
  if (!parsed.ok) {
    return {
      status: 'bad-expr',
      message: 'Перевір запис виразу — між числами має стояти знак дії (+, -, × або :).',
    };
  }

  const expectedNums = [...(task.expectedNumbers || [])].sort((a, b) => a - b);
  const actualNums = [...parsed.numbers].sort((a, b) => a - b);
  const numbersMatch =
    expectedNums.length === actualNums.length &&
    expectedNums.every((n, i) => n === actualNums[i]);

  const expectedOps = task.expectedOps ? [...task.expectedOps].sort() : null;
  const actualOps = [...parsed.ops].sort();
  const opsMatch =
    !expectedOps ||
    (expectedOps.length === actualOps.length &&
      expectedOps.every((op, i) => op === actualOps[i]));

  const expectedVal = Number(task.answer);
  const exprValid = numbersMatch && opsMatch && parsed.value === expectedVal;

  if (!exprValid) {
    return {
      status: 'wrong-expr',
      message: !numbersMatch
        ? 'Використай саме ті числа, що є в умові задачі!'
        : task.hint
        ? `Перевір дію у виразі! Підказка: ${task.hint}`
        : 'Перевір знак дії у виразі — перечитай умову задачі уважно.',
    };
  }

  if (!trimmedAns) {
    return {
      status: 'missing-answer',
      message: 'Вираз правильний! 👍 Тепер впиши відповідь після знаку «=».',
    };
  }

  if (Number(trimmedAns) !== expectedVal) {
    return {
      status: 'wrong-answer',
      message: 'Вираз складено правильно! 🎉 Але перевір обчислення відповіді.',
    };
  }

  return { status: 'correct' };
}

const makeNumOptions = (rng, correct, min = 0, max = 100) => {
  const set = new Set([correct]);
  const deltas = [-10, -3, -2, -1, 1, 2, 3, 10];
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard += 1;
    const cand = correct + pick(rng, deltas);
    if (cand >= min && cand <= max && cand !== correct) {
      set.add(cand);
    } else {
      const r = randInt(rng, min, max);
      if (r !== correct) set.add(r);
    }
  }
  return seededShuffle(rng, Array.from(set).map(String));
};

// Вибір завдань із банку з пріоритетом поточного місяця + повторення вивченого
const selectFromBank = (rng, bank, monthIndex, count, weekendOnlyLearned = false) => {
  const learned = bank.filter((item) => item.month <= monthIndex);
  if (learned.length === 0) return [];

  if (weekendOnlyLearned) {
    return seededShuffle(rng, learned).slice(0, count);
  }

  const currentFocus = learned.filter((item) => item.month === monthIndex);
  const previousReview = learned.filter((item) => item.month < monthIndex);

  const chosen = [];
  const shuffledFocus = seededShuffle(rng, currentFocus);
  const shuffledReview = seededShuffle(rng, previousReview);

  // ~70-80% завдань із теми поточного місяця, решта — спіральне повторення
  const targetFocusCount = previousReview.length > 0 ? Math.max(1, count - 1) : count;
  chosen.push(...shuffledFocus.slice(0, targetFocusCount));
  if (chosen.length < count) {
    chosen.push(...shuffledReview.slice(0, count - chosen.length));
  }
  if (chosen.length < count) {
    const usedSet = new Set(chosen);
    for (const item of shuffledFocus) {
      if (chosen.length >= count) break;
      if (!usedSet.has(item)) chosen.push(item);
    }
  }
  return seededShuffle(rng, chosen).slice(0, count);
};

// ============================================================================
// 1. ПРОЦЕДУРНІ ГЕНЕРАТОРИ МАТЕМАТИКИ (2 КЛАС НУШ)
// ============================================================================

// Місяць 0 (Вересень): додавання і віднімання в межах 20 з переходом через десяток
const genAddSubTo20 = (rng, forceChoice = false) => {
  const isAdd = rng() > 0.5;
  let a, b, ans, hint;
  if (isAdd) {
    a = randInt(rng, 5, 9);
    b = randInt(rng, 11 - a, 9);
    ans = a + b;
    hint = `Доповни ${a} до 10 (додай ${10 - a}), а потім додай ще ${b - (10 - a)}.`;
  } else {
    a = randInt(rng, 11, 18);
    const minB = a - 9;
    b = randInt(rng, Math.max(2, minB), Math.min(9, a - 2));
    ans = a - b;
    hint = `Відніми від ${a} спочатку ${a - 10} (до 10), а потім ще ${b - (a - 10)}.`;
  }
  const useNumpad = !forceChoice && rng() > 0.45;
  return {
    type: useNumpad ? 'numpad' : 'choice',
    subject: 'math',
    prompt: useNumpad ? 'Введи відповідь на клавіатурі:' : 'Обчисли приклад:',
    visual: `${a} ${isAdd ? '+' : '-'} ${b} = ?`,
    visualSize: 'text-5xl font-black text-indigo-700',
    options: makeNumOptions(rng, ans, 1, 20),
    answer: String(ans),
    hint,
  };
};

// Місяць 1 (Жовтень): десятки й одиниці, круглі десятки, сусіди чисел, порівняння до 100
const genNumbersTo100 = (rng) => {
  const mode = randInt(rng, 0, 4);
  if (mode === 0) {
    const tens = randInt(rng, 2, 9);
    const ones = randInt(rng, 1, 9);
    const num = tens * 10 + ones;
    const askTens = rng() > 0.5;
    const ans = askTens ? tens : ones;
    return {
      type: 'choice',
      subject: 'math',
      prompt: askTens ? `Скільки десятків у числі ${num}?` : `Скільки одиниць у числі ${num}?`,
      visual: `${num}`,
      visualSize: 'text-5xl font-black text-blue-700',
      options: seededShuffle(rng, Array.from(new Set([String(ans), String(askTens ? ones : tens), String(tens * 10), String(tens + ones)])).slice(0, 4)),
      answer: String(ans),
      hint: askTens ? 'Перша цифра зліва у двоцифровому числі показує десятки.' : 'Друга цифра справа показує одиниці.',
    };
  }
  if (mode === 1) {
    const tens = randInt(rng, 2, 9);
    const ones = randInt(rng, 1, 9);
    const ans = tens * 10 + ones;
    return {
      type: 'numpad',
      subject: 'math',
      prompt: `Запиши число, в якому ${tens} дес. і ${ones} од.:`,
      visual: `${tens} дес. + ${ones} од.`,
      visualSize: 'text-4xl font-black text-blue-700',
      options: [],
      answer: String(ans),
      hint: `${tens * 10} + ${ones} = ${ans}.`,
    };
  }
  if (mode === 2) {
    const isAdd = rng() > 0.5;
    let a, b, ans;
    if (isAdd) {
      a = randInt(rng, 1, 6) * 10;
      b = randInt(rng, 1, 9 - a / 10) * 10;
      ans = a + b;
    } else {
      a = randInt(rng, 4, 9) * 10;
      b = randInt(rng, 1, a / 10 - 1) * 10;
      ans = a - b;
    }
    return {
      type: rng() > 0.5 ? 'numpad' : 'choice',
      subject: 'math',
      prompt: 'Обчисли дію з круглими десятками:',
      visual: `${a} ${isAdd ? '+' : '-'} ${b} = ?`,
      visualSize: 'text-5xl font-black text-indigo-700',
      options: makeNumOptions(rng, ans, 10, 99),
      answer: String(ans),
      hint: `Працюй із десятками: ${a / 10} ${isAdd ? '+' : '-'} ${b / 10} = ${ans / 10} дес., тобто ${ans}.`,
    };
  }
  if (mode === 3) {
    const mid = randInt(rng, 20, 98);
    return {
      type: 'numpad',
      subject: 'math',
      prompt: `Яке число стоїть між ${mid - 1} і ${mid + 1}?`,
      visual: `${mid - 1}, ❓, ${mid + 1}`,
      visualSize: 'text-4xl font-black text-blue-700',
      options: [],
      answer: String(mid),
      hint: `Після ${mid - 1} одразу йде число ${mid}.`,
    };
  }
  const a = randInt(rng, 12, 98);
  let b = randInt(rng, 12, 98);
  if (rng() > 0.85) b = a;
  const ans = a > b ? '>' : a < b ? '<' : '=';
  return {
    type: 'choice',
    subject: 'math',
    prompt: `Порівняй числа: ${a} ⬜ ${b}`,
    visual: `${a}  ⬜  ${b}`,
    visualSize: 'text-5xl font-black text-indigo-700',
    options: ['>', '<', '='],
    answer: ans,
    hint: `Спочатку порівняй десятки (${Math.floor(a / 10)} і ${Math.floor(b / 10)}), а якщо рівні — одиниці.`,
  };
};

// Місяць 2 (Листопад): дії до 100 БЕЗ переходу через десяток + невідомий компонент
const genAddSub100NoCarry = (rng) => {
  const mode = randInt(rng, 0, 2);
  if (mode === 0) {
    const aT = randInt(rng, 1, 6);
    const bT = randInt(rng, 1, 8 - aT);
    const aO = randInt(rng, 1, 7);
    const bO = randInt(rng, 1, 9 - aO);
    const a = aT * 10 + aO;
    const b = bT * 10 + bO;
    const ans = a + b;
    return {
      type: rng() > 0.5 ? 'numpad' : 'choice',
      subject: 'math',
      prompt: 'Обчисли (десятки з десятками, одиниці з одиницями):',
      visual: `${a} + ${b} = ?`,
      visualSize: 'text-5xl font-black text-indigo-700',
      options: makeNumOptions(rng, ans, 15, 99),
      answer: String(ans),
      hint: `${aT * 10} + ${bT * 10} = ${(aT + bT) * 10}, та ${aO} + ${bO} = ${aO + bO}. Разом ${ans}.`,
    };
  }
  if (mode === 1) {
    const aT = randInt(rng, 4, 9);
    const bT = randInt(rng, 1, aT - 1);
    const aO = randInt(rng, 3, 9);
    const bO = randInt(rng, 1, aO);
    const a = aT * 10 + aO;
    const b = bT * 10 + bO;
    const ans = a - b;
    return {
      type: rng() > 0.5 ? 'numpad' : 'choice',
      subject: 'math',
      prompt: 'Обчисли різницю:',
      visual: `${a} - ${b} = ?`,
      visualSize: 'text-5xl font-black text-indigo-700',
      options: makeNumOptions(rng, ans, 5, 95),
      answer: String(ans),
      hint: `${aT * 10} - ${bT * 10} = ${(aT - bT) * 10}, та ${aO} - ${bO} = ${aO - bO}. Разом ${ans}.`,
    };
  }
  const part1 = randInt(rng, 2, 5) * 10;
  const unknown = randInt(rng, 11, 38);
  const sum = part1 + unknown;
  return {
    type: 'choice',
    subject: 'math',
    prompt: 'Знайди невідомий доданок:',
    visual: `${part1} + ❓ = ${sum}`,
    visualSize: 'text-4xl font-black text-violet-700',
    options: makeNumOptions(rng, unknown, 5, 60),
    answer: String(unknown),
    hint: `Щоб знайти невідомий доданок, від суми відніми відомий: ${sum} - ${part1} = ${unknown}.`,
  };
};

// Місяць 3 (Грудень): дії до 100 З переходом через десяток + дужки
const genAddSub100Carry = (rng) => {
  const mode = randInt(rng, 0, 2);
  if (mode === 0) {
    const aT = randInt(rng, 2, 6);
    const bT = rng() > 0.4 ? randInt(rng, 1, 8 - aT) : 0;
    const aO = randInt(rng, 4, 9);
    const bO = randInt(rng, 11 - aO, 9);
    const a = aT * 10 + aO;
    const b = bT * 10 + bO;
    const ans = a + b;
    return {
      type: rng() > 0.5 ? 'numpad' : 'choice',
      subject: 'math',
      prompt: 'Обчисли приклад із переходом через десяток:',
      visual: `${a} + ${b} = ?`,
      visualSize: 'text-5xl font-black text-rose-600',
      options: makeNumOptions(rng, ans, 20, 99),
      answer: String(ans),
      hint: `Спочатку додай до круглого числа, а потім решту. Відповідь: ${ans}.`,
    };
  }
  if (mode === 1) {
    const aT = randInt(rng, 4, 9);
    const bT = rng() > 0.4 ? randInt(rng, 1, aT - 2) : 0;
    const aO = randInt(rng, 1, 7);
    const bO = randInt(rng, aO + 1, 9);
    const a = aT * 10 + aO;
    const b = bT * 10 + bO;
    const ans = a - b;
    return {
      type: rng() > 0.5 ? 'numpad' : 'choice',
      subject: 'math',
      prompt: 'Обчисли віднімання з переходом через десяток:',
      visual: `${a} - ${b} = ?`,
      visualSize: 'text-5xl font-black text-rose-600',
      options: makeNumOptions(rng, ans, 5, 95),
      answer: String(ans),
      hint: `Розклади ${b} на зручні частини й віднімай покроково. Відповідь: ${ans}.`,
    };
  }
  const a = randInt(rng, 12, 35);
  const b = randInt(rng, 5, 18);
  const c = randInt(rng, 4, 15);
  const isOuterSub = rng() > 0.4;
  const ans = isOuterSub ? a + b - c : a - c + b;
  const visual = isOuterSub ? `(${a} + ${b}) - ${c} = ?` : `(${a} - ${c}) + ${b} = ?`;
  return {
    type: 'choice',
    subject: 'math',
    prompt: 'Спочатку виконай дію в дужках:',
    visual,
    visualSize: 'text-4xl font-black text-indigo-700',
    options: makeNumOptions(rng, ans, 5, 90),
    answer: String(ans),
    hint: isOuterSub
      ? `1) ${a} + ${b} = ${a + b}. 2) ${a + b} - ${c} = ${ans}.`
      : `1) ${a} - ${c} = ${a - c}. 2) ${a - c} + ${b} = ${ans}.`,
  };
};

// Місяць 4 (Січень): величини (см/дм/м), час, гривні, периметр фігур
const genUnitsTimeGeometry = (rng) => {
  const mode = randInt(rng, 0, 5);
  if (mode === 0) {
    const dm = randInt(rng, 2, 9);
    const cm = dm * 10;
    return {
      type: 'choice',
      subject: 'math',
      prompt: `Скільки сантиметрів у ${dm} дм?`,
      visual: `📏 ${dm} дм = ❓ см`,
      visualSize: 'text-4xl font-black text-indigo-700',
      options: seededShuffle(rng, [`${cm} см`, `${dm} см`, `${dm + 10} см`, `${cm + 10} см`]),
      answer: `${cm} см`,
      hint: `1 дм = 10 см, отже ${dm} дм = ${cm} см.`,
    };
  }
  if (mode === 1) {
    const dm = randInt(rng, 1, 7);
    const extra = randInt(rng, 2, 8);
    const total = dm * 10 + extra;
    return {
      type: 'numpad',
      subject: 'math',
      prompt: `Переведи в сантиметри: ${dm} дм ${extra} см = ? см`,
      visual: `📏 ${dm} дм ${extra} см`,
      visualSize: 'text-4xl font-black text-indigo-700',
      options: [],
      answer: String(total),
      hint: `${dm} дм = ${dm * 10} см, плюс ${extra} см = ${total} см.`,
    };
  }
  if (mode === 2) {
    const side = randInt(rng, 3, 9);
    const perim = side * 4;
    return {
      type: 'numpad',
      subject: 'math',
      prompt: `Знайди периметр квадрата зі стороною ${side} см:`,
      visual: `🟦 сторона ${side} см`,
      visualSize: 'text-4xl font-black text-blue-700',
      options: [],
      answer: String(perim),
      hint: `У квадрата 4 рівні сторони: ${side} + ${side} + ${side} + ${side} = ${perim} см.`,
    };
  }
  if (mode === 3) {
    const a = randInt(rng, 3, 8);
    const b = randInt(rng, 4, 9);
    const c = randInt(rng, 3, 8);
    const perim = a + b + c;
    return {
      type: 'numpad',
      subject: 'math',
      prompt: `Знайди периметр трикутника зі сторонами ${a} см, ${b} см і ${c} см:`,
      visual: `🔺 ${a} см, ${b} см, ${c} см`,
      visualSize: 'text-3xl sm:text-4xl font-black text-indigo-700',
      options: [],
      answer: String(perim),
      hint: `Периметр — сума всіх сторін: ${a} + ${b} + ${c} = ${perim} см.`,
    };
  }
  if (mode === 4) {
    const a = randInt(rng, 4, 9);
    const b = randInt(rng, 2, a - 1);
    const perim = (a + b) * 2;
    return {
      type: 'choice',
      subject: 'math',
      prompt: `Знайди периметр прямокутника зі сторонами ${a} см і ${b} см:`,
      visual: `▭ ${a} см × ${b} см`,
      visualSize: 'text-4xl font-black text-indigo-700',
      options: makeNumOptions(rng, perim, 8, 45).map((v) => `${v} см`),
      answer: `${perim} см`,
      hint: `Додай усі 4 сторони: ${a} + ${b} + ${a} + ${b} = ${perim} см.`,
    };
  }
  const budget = pick(rng, [50, 60, 80, 100]);
  const price = randInt(rng, 12, budget - 15);
  const change = budget - price;
  const item = pick(rng, ['зошит', 'набір наліпок', 'пенал', 'комікс', 'конструктор']);
  return {
    type: 'expression',
    subject: 'math',
    prompt: `Було ${budget} грн. Купили ${item} за ${price} грн. Скільки гривень здачі залишилось?`,
    visual: '💵',
    visualSize: 'text-5xl',
    expectedNumbers: [budget, price],
    expectedOps: ['-'],
    allowedOps: ['+', '-'],
    unit: 'грн',
    answer: String(change),
    hint: `Щоб дізнатися здачу, від початкової суми відніми ціну покупки (${budget} - ${price}).`,
  };
};

// Місяці 5–8 (Лютий–Травень): множення і ділення на вказані таблиці
const genMultDiv = (rng, tables, allowTwoStep = false) => {
  const factor = pick(rng, tables);
  const other = randInt(rng, 2, 9);
  const mode = allowTwoStep ? randInt(rng, 0, 3) : randInt(rng, 0, 2);

  if (mode === 0) {
    // Пряме множення
    const prod = factor * other;
    const swap = rng() > 0.5;
    const left = swap ? other : factor;
    const right = swap ? factor : other;
    return {
      type: rng() > 0.45 ? 'numpad' : 'choice',
      subject: 'math',
      prompt: 'Обчисли добуток:',
      visual: `${left} × ${right} = ?`,
      visualSize: 'text-5xl font-black text-blue-700',
      options: makeNumOptions(rng, prod, 2, 90),
      answer: String(prod),
      hint: `Згадай таблицю множення на ${factor}: ${left} × ${right} = ${prod}.`,
    };
  }
  if (mode === 1) {
    // Ділення
    const dividend = factor * other;
    return {
      type: rng() > 0.5 ? 'numpad' : 'choice',
      subject: 'math',
      prompt: 'Обчисли частку (ділення):',
      visual: `${dividend} : ${factor} = ?`,
      visualSize: 'text-5xl font-black text-indigo-700',
      options: makeNumOptions(rng, other, 1, 10),
      answer: String(other),
      hint: `Подумай, яке число треба помножити на ${factor}, щоб отримати ${dividend}: ${factor} × ${other} = ${dividend}.`,
    };
  }
  if (mode === 2 && factor <= 5 && other <= 5) {
    // Заміна додавання множенням
    const repeated = Array(other).fill(factor).join(' + ');
    const ans = `${factor} × ${other}`;
    const opts = seededShuffle(rng, Array.from(new Set([
      ans,
      `${factor} × ${other + 1}`,
      `${factor + 1} × ${other}`,
      `${factor} + ${other}`,
    ])));
    return {
      type: 'choice',
      subject: 'math',
      prompt: `Заміни додавання множенням: ${repeated}`,
      visual: repeated,
      visualSize: 'text-3xl sm:text-4xl font-black text-blue-700',
      options: opts,
      answer: ans,
      hint: `Число ${factor} повторюється ${other} разів, тому це ${factor} × ${other}.`,
    };
  }
  // Вираз на 2 дії з множенням
  const prod = factor * randInt(rng, 2, 6);
  const extra = randInt(rng, 5, 25);
  const isAdd = rng() > 0.45;
  const f2 = prod / factor;
  const ans = isAdd ? prod + extra : prod + extra - prod >= 0 ? prod + extra : prod;
  if (isAdd) {
    return {
      type: 'choice',
      subject: 'math',
      prompt: 'Спочатку виконай множення, потім додавання:',
      visual: `${factor} × ${f2} + ${extra} = ?`,
      visualSize: 'text-4xl font-black text-indigo-700',
      options: makeNumOptions(rng, prod + extra, 6, 95),
      answer: String(prod + extra),
      hint: `1) ${factor} × ${f2} = ${prod}. 2) ${prod} + ${extra} = ${prod + extra}.`,
    };
  }
  const big = prod + randInt(rng, 6, 30);
  const diff = big - prod;
  return {
    type: 'choice',
    subject: 'math',
    prompt: 'Спочатку виконай множення, потім віднімання:',
    visual: `${big} - ${factor} × ${f2} = ?`,
    visualSize: 'text-4xl font-black text-rose-600',
    options: makeNumOptions(rng, diff, 1, 90),
    answer: String(diff),
    hint: `1) ${factor} × ${f2} = ${prod}. 2) ${big} - ${prod} = ${diff}.`,
  };
};

// Процедурні текстові задачі відповідно до вивченого матеріалу місяця (0..8)
// Усі задачі у форматі `expression`: дитина сама читає умову, складає вираз і записує відповідь!
const genWordProblem = (rng, monthIndex) => {
  const hero = pick(rng, [
    { name: 'Максим', gen: 'Максима', f: false },
    { name: 'Оленка', gen: 'Оленки', f: true },
    { name: 'Данилко', gen: 'Данилка', f: false },
    { name: 'Софійка', gen: 'Софійки', f: true },
    { name: 'Тарас', gen: 'Тараса', f: false },
    { name: 'Катя', gen: 'Каті', f: true },
    { name: 'Артем', gen: 'Артема', f: false },
  ]);
  const item = pick(rng, [
    { nom: 'ракет', emoji: '🚀' },
    { nom: 'кристалів', emoji: '💎' },
    { nom: 'наліпок', emoji: '⭐' },
    { nom: 'яблук', emoji: '🍎' },
    { nom: 'книжок', emoji: '📚' },
    { nom: 'роботів', emoji: '🤖' },
  ]);

  const collected = hero.f ? 'зібрала' : 'зібрав';
  const found = hero.f ? 'знайшла' : 'знайшов';
  const gifted = hero.f ? 'подарувала' : 'подарував';
  const gave = hero.f ? 'віддала' : 'віддав';

  // Вересень: прості задачі до 20
  if (monthIndex === 0) {
    const a = randInt(rng, 7, 12);
    const b = randInt(rng, 4, 8);
    const isAdd = rng() > 0.5;
    if (isAdd) {
      return {
        type: 'expression',
        subject: 'math',
        prompt: `${hero.name} ${collected} ${a} ${item.nom}, а потім ${found} ще ${b}. Скільки ${item.nom} стало?`,
        visual: item.emoji,
        visualSize: 'text-5xl',
        expectedNumbers: [a, b],
        expectedOps: ['+'],
        allowedOps: ['+', '-'],
        answer: String(a + b),
        hint: '«Знайшов / знайшла ще» означає, що предметів стало більше — використай додавання (+).',
      };
    }
    const total = a + b;
    return {
      type: 'expression',
      subject: 'math',
      prompt: `На полиці було ${total} ${item.nom}. ${hero.name} ${gifted} другу ${b}. Скільки залишилось?`,
      visual: item.emoji,
      visualSize: 'text-5xl',
      expectedNumbers: [total, b],
      expectedOps: ['-'],
      allowedOps: ['+', '-'],
      answer: String(a),
      hint: 'Предметів стало менше — від початкової кількості відніми подаровані (-).',
    };
  }

  // Жовтень / Листопад: задачі «на більше/менше» та «на скільки більше»
  if (monthIndex === 1 || monthIndex === 2) {
    const mode = randInt(rng, 0, 2);
    if (mode === 0) {
      const a = randInt(rng, 14, 45);
      const diff = randInt(rng, 4, 12);
      const ans = a - diff;
      return {
        type: 'expression',
        subject: 'math',
        prompt: `У першій коробці ${a} ${item.nom}, а в другій — на ${diff} менше. Скільки ${item.nom} у другій коробці?`,
        visual: item.emoji,
        visualSize: 'text-5xl',
        expectedNumbers: [a, diff],
        expectedOps: ['-'],
        allowedOps: ['+', '-'],
        answer: String(ans),
        hint: `«На ${diff} менше» означає дію віднімання (-).`,
      };
    }
    if (mode === 1) {
      const a = randInt(rng, 15, 42);
      const diff = randInt(rng, 5, 14);
      const ans = a + diff;
      return {
        type: 'expression',
        subject: 'math',
        prompt: `На одній планеті ${a} ${item.nom}, а на другій — на ${diff} більше. Скільки на другій планеті?`,
        visual: item.emoji,
        visualSize: 'text-5xl',
        expectedNumbers: [a, diff],
        expectedOps: ['+'],
        allowedOps: ['+', '-'],
        answer: String(ans),
        hint: `«На ${diff} більше» означає дію додавання (+).`,
      };
    }
    const big = randInt(rng, 22, 48);
    const small = randInt(rng, 10, big - 5);
    const ans = big - small;
    return {
      type: 'expression',
      subject: 'math',
      prompt: `У ${hero.gen} є ${big} ${item.nom}, а у друга — ${small}. На скільки більше ${item.nom} у ${hero.gen}?`,
      visual: item.emoji,
      visualSize: 'text-5xl',
      expectedNumbers: [big, small],
      expectedOps: ['-'],
      allowedOps: ['+', '-'],
      answer: String(ans),
      hint: 'Щоб дізнатися, на скільки одне число більше за інше, від більшого відніми менше (-).',
    };
  }

  // Грудень / Січень: задачі на 2 дії
  if (monthIndex === 3 || monthIndex === 4) {
    const a = randInt(rng, 12, 28);
    const b = randInt(rng, 6, 15);
    const c = randInt(rng, 5, 14);
    const ans = a + b - c;
    return {
      type: 'expression',
      subject: 'math',
      prompt: `Задача на 2 дії: Було ${a} ${item.nom}. ${hero.name} ${found} ще ${b}, а потім ${c} ${gave} друзям. Скільки залишилось?`,
      visual: item.emoji,
      visualSize: 'text-5xl',
      expectedNumbers: [a, b, c],
      expectedOps: ['+', '-'],
      allowedOps: ['+', '-'],
      answer: String(ans),
      hint: `Запиши вираз на 2 дії: спочатку додай ${b}, а потім відніми ${c}.`,
    };
  }

  // Лютий–Травень: задачі на множення / ділення (відповідно до вивчених таблиць!)
  const tables =
    monthIndex === 5 ? [2, 3] :
    monthIndex === 6 ? [2, 3, 4, 5] :
    [3, 4, 5, 6, 7, 8, 9];
  const k = pick(rng, tables);
  const perBox = randInt(rng, 3, 8);
  const isDiv = rng() > 0.5;
  if (!isDiv) {
    const ans = k * perBox;
    return {
      type: 'expression',
      subject: 'math',
      prompt: `У ${k} космічних коробках по ${perBox} ${item.nom}. Скільки всього ${item.nom}?`,
      visual: item.emoji,
      visualSize: 'text-5xl',
      expectedNumbers: [k, perBox],
      expectedOps: ['×'],
      allowedOps: ['+', '-', '×', ':'],
      answer: String(ans),
      hint: 'У кожній коробці однакова кількість — використай множення (×).',
    };
  }
  const total = k * perBox;
  return {
    type: 'expression',
    subject: 'math',
    prompt: `${total} ${item.nom} розклали порівну у ${k} кошиків. Скільки ${item.nom} у кожному кошику?`,
    visual: item.emoji,
    visualSize: 'text-5xl',
    expectedNumbers: [total, k],
    expectedOps: [':'],
    allowedOps: ['+', '-', '×', ':'],
    answer: String(perBox),
    hint: 'Слово «порівну» підказує дію ділення (:).',
  };
};

// ============================================================================
// 2. РОЗШИРЕНІ БАНКИ ЗАВДАНЬ (УКР. МОВА, ЧИТАННЯ, ЯДС, АНГЛІЙСЬКА, ЛОГІКА)
// Поле `month` (0..8) вказує, з якого місяця тема вивчається за програмою НУШ
// ============================================================================

const LANG_GRAMMAR_BANK = [
  // Місяць 0: Вересень — Звуки, букви, алфавіт
  { month: 0, type: 'choice', prompt: 'Скільки голосних звуків у слові «РАКЕТА»?', visual: '🚀 РАКЕТА', answer: '3', options: ['3', '2', '4', '6'], hint: 'Голосні у цьому слові: А, Е, А — разом 3.' },
  { month: 0, type: 'choice', prompt: 'Яка літера стоїть в алфавіті одразу після «Д»?', visual: 'А, Б, В, Г, Ґ, Д, ❓', answer: 'Е', options: ['Е', 'Є', 'Ж', 'З'], hint: 'Після Д в українському алфавіті йде Е.' },
  { month: 0, type: 'choice', prompt: 'Яке слово стоїть ПЕРШИМ за алфавітом?', visual: 'А, Б, В, Г...', answer: 'Абрикос', options: ['Абрикос', 'Банан', 'Вишня', 'Груша'], hint: 'Алфавіт починається з літери А.' },
  { month: 0, type: 'sequence', prompt: 'Розташуй слова в алфавітному порядку:', visual: '🔤', targetSequence: ['Весна', 'Зима', 'Літо'], options: ['Літо', 'Весна', 'Зима'], answer: 'ВеснаЗимаЛіто', hint: 'Дивись на перші літери: В, потім З, потім Л.' },
  { month: 0, type: 'sequence', prompt: 'Розташуй слова в алфавітному порядку:', visual: '🔤', targetSequence: ['Дуб', 'Клен', 'Липа'], options: ['Липа', 'Дуб', 'Клен'], answer: 'ДубКленЛипа', hint: 'Перші літери за алфавітом: Д, К, Л.' },
  { month: 0, type: 'choice', prompt: 'Скільки голосних звуків у слові «КОСМОС»?', visual: '🪐 КОСМОС', answer: '2', options: ['2', '3', '4', '1'], hint: 'Голосні звуки: О та О — разом 2.' },
  { month: 0, type: 'choice', prompt: 'Скільки літер в українському алфавіті?', visual: '🇺🇦 🔤', answer: '33', options: ['33', '30', '26', '35'], hint: 'В українській абетці рівно 33 літери.' },
  { month: 0, type: 'choice', prompt: 'У якому слові перший приголосний звук М’ЯКИЙ?', visual: '🌲', answer: 'Ліс', options: ['Ліс', 'Мак', 'Сон', 'Дуб'], hint: 'Перед літерою «і» приголосний [л’] звучить м’яко.' },

  // Місяць 1: Жовтень — Склади, наголос, перенос, м’який знак
  { month: 1, type: 'choice', prompt: 'Як правильно поділити слово «ЗЕМЛЯ» для переносу?', visual: '🌍 ЗЕМЛЯ', answer: 'Зем-ля', options: ['Зем-ля', 'Зе-мля', 'З-емля', 'Земл-я'], hint: 'Слова переносяться по складах, одну букву не відриваємо.' },
  { month: 1, type: 'choice', prompt: 'Який склад наголошений у слові «СО-НЕЧ-КО»?', visual: '☀️ СОНЕЧКО', answer: 'СО (1-й)', options: ['СО (1-й)', 'НЕЧ (2-й)', 'КО (3-й)'], hint: 'Поклич слово: СО́нечко! Наголос на першому складі.' },
  { month: 1, type: 'choice', prompt: 'Яке слово НЕ МОЖНА переносити з рядка в рядок?', visual: '🚫', answer: 'Осінь', options: ['Осінь', 'Школа', 'Книга', 'Ракета'], hint: 'У слові «О-сінь» одну літеру «О» не можна залишати в рядку.' },
  { month: 1, type: 'choice', prompt: 'Скільки складів у слові «УКРАЇНА»?', visual: '🇺🇦 УКРАЇНА', answer: '4', options: ['4', '3', '5', '2'], hint: 'У-кра-ї-на — 4 голосних, отже 4 склади.' },
  { month: 1, type: 'choice', prompt: 'Яка літера позначає м’якість попереднього приголосного?', visual: '🔤', answer: 'Ь (м’який знак)', options: ['Ь (м’який знак)', 'А', 'О', 'У'], hint: 'М’який знак (ь) не має власного звука, але пом’якшує приголосний.' },
  { month: 1, type: 'choice', prompt: 'Який склад наголошений у слові «МА-ШИ-НА»?', visual: '🚗 МАШИНА', answer: 'ШИ (2-й)', options: ['ШИ (2-й)', 'МА (1-й)', 'НА (3-й)'], hint: 'Вимов слово протяжно: ма-ШИ́-на!' },
  { month: 1, type: 'choice', prompt: 'Скільки складів у слові «ДОЩ»?', visual: '🌧️ ДОЩ', answer: '1', options: ['1', '2', '3', '0'], hint: 'У слові лише один голосний «О», отже 1 склад.' },
  { month: 1, type: 'choice', prompt: 'Обери слово, де в кінці потрібен м’який знак:', visual: '✍️', answer: 'Кінь', options: ['Кінь', 'Кіт', 'Слон', 'Дуб'], hint: 'У слові «кінь» останній звук [н’] м’який.' },

  // Місяць 2: Листопад — Апостроф, подовжені приголосні
  { month: 2, type: 'choice', prompt: 'У якому слові потрібно поставити АПОСТРОФ?', visual: '⚽', answer: 'М’яч', options: ['М’яч', 'Сніг', 'День', 'Ліс'], hint: 'Після «м» перед «я» чуємо роздільну вимову — м’яч.' },
  { month: 2, type: 'choice', prompt: 'Обери слово, написане правильно:', visual: '🐦', answer: 'Солов’ї', options: ['Солов’ї', 'Соловї', 'Соловьї'], hint: 'Після «в» перед «ї» пишемо апостроф: солов’ї.' },
  { month: 2, type: 'choice', prompt: 'Обери правильний запис слова:', visual: '👨‍👩‍👧‍👦', answer: 'Сім’я', options: ['Сім’я', 'Сімя', 'Сімья'], hint: 'Після «м» перед «я» пишемо апостроф — сім’я.' },
  { month: 2, type: 'choice', prompt: 'Обери слово з апострофом:', visual: '💻', answer: 'Комп’ютер', options: ['Комп’ютер', 'Тінь', 'Рядок', 'Моряк'], hint: 'Після «п» перед «ю» вимовляємо роздільно: комп’ютер.' },
  { month: 2, type: 'choice', prompt: 'Обери правильний запис слова з подовженим звуком:', visual: '📖', answer: 'Читання', options: ['Читання', 'Читаня', 'Читаньня'], hint: 'У слові «читання» пишемо подвоєне «нн».' },
  { month: 2, type: 'choice', prompt: 'Обери слово без помилок:', visual: '🪶', answer: 'Пір’я', options: ['Пір’я', 'Піря', 'Пірья'], hint: 'У слові «пір’я» після «р» перед «я» ставимо апостроф.' },

  // Місяць 3: Грудень — Види речень, знаки (. ? !), головні слова
  { month: 3, type: 'choice', prompt: 'Яке це речення: «Чи любиш ти дивитися на зорі?»', visual: '❓', answer: 'Питальне', options: ['Питальне', 'Розповідне', 'Спонукальне'], hint: 'У реченні про щось запитують, у кінці стоїть знак «?».' },
  { month: 3, type: 'choice', prompt: 'Який знак поставимо: «Яка неймовірна комета пролетіла ⬜»', visual: '☄️', answer: '!', options: ['!', '?', '.'], hint: 'Речення передає сильне захоплення — знак оклику!' },
  { month: 3, type: 'choice', prompt: 'Яке це речення: «Бережіть нашу планету!»', visual: '🌍', answer: 'Спонукальне', options: ['Спонукальне', 'Питальне', 'Розповідне'], hint: 'Речення закликає до дії (спонукає).' },
  { month: 3, type: 'choice', prompt: 'Яке це речення: «Надворі тихо падає білий сніг.»', visual: '❄️', answer: 'Розповідне', options: ['Розповідне', 'Питальне', 'Спонукальне'], hint: 'Речення спокійно повідомляє про подію — розповідне.' },
  { month: 3, type: 'sequence', prompt: 'Склади правильне речення зі слів:', visual: '🧩', targetSequence: ['Світить', 'яскраве', 'сонце.'], options: ['сонце.', 'Світить', 'яскраве'], answer: 'Світитьяскравесонце.', hint: 'Починай із слова з великої літери, закінчуй словом із крапкою.' },
  { month: 3, type: 'sequence', prompt: 'Склади правильне речення зі слів:', visual: '🚀', targetSequence: ['Ракета', 'летить', 'угору.'], options: ['угору.', 'летить', 'Ракета'], answer: 'Ракеталетитьугору.', hint: 'Перше слово — з великої літери, останнє — з крапкою.' },

  // Місяць 4: Січень — Велика буква, власні назви, синоніми й антоніми
  { month: 4, type: 'choice', prompt: 'Обери правильний запис назви столиці:', visual: '🇺🇦', answer: 'місто Київ', options: ['місто Київ', 'Місто київ', 'місто київ'], hint: 'Назви міст завжди пишуться з великої літери.' },
  { month: 4, type: 'choice', prompt: 'Обери правильний запис клички тварини:', visual: '🐶', answer: 'песик Сірко', options: ['песик Сірко', 'песик сірко', 'Песик сірко'], hint: 'Клички тварин завжди пишемо з великої літери.' },
  { month: 4, type: 'choice', prompt: 'Обери правильний запис назви річки:', visual: '🌊', answer: 'річка Дніпро', options: ['річка Дніпро', 'річка дніпро', 'Річка дніпро'], hint: 'Назви річок — власні назви, пишуться з великої літери.' },
  { month: 4, type: 'choice', prompt: 'Яке речення написане БЕЗ помилок?', visual: '✍️', answer: 'Тарас поїхав у Львів.', options: ['Тарас поїхав у Львів.', 'Тарас поїхав у львів.', 'тарас поїхав у Львів.'], hint: 'Імена людей і назви міст пишемо з великої літери.' },
  { month: 4, type: 'choice', prompt: 'Добери слово, ПРОТИЛЕЖНЕ за значенням (антонім) до «ДЕНЬ»:', visual: '☀️ ⇄ 🌙', answer: 'Ніч', options: ['Ніч', 'Ранок', 'Сонце', 'Світло'], hint: 'Протилежне до дня — ніч.' },
  { month: 4, type: 'choice', prompt: 'Добери слово, БЛИЗЬКЕ за значенням (синонім) до «СМІЛИВИЙ»:', visual: '🦁', answer: 'Хоробрий', options: ['Хоробрий', 'Боязкий', 'Тихий', 'Сумний'], hint: 'Сміливий і хоробрий мають близьке значення.' },
  { month: 4, type: 'choice', prompt: 'Добери антонім до слова «ГАРЯЧИЙ»:', visual: '🔥 ⇄ 🧊', answer: 'Холодний', options: ['Холодний', 'Теплий', 'Пекучий', 'Літній'], hint: 'Протилежне до гарячого — холодний.' },

  // Місяць 5: Лютий — Іменники (Хто? Що?, однина і множина)
  { month: 5, type: 'choice', prompt: 'На яке питання відповідає слово «КОСМОНАВТ»?', visual: '👨‍🚀', answer: 'Хто?', options: ['Хто?', 'Що?', 'Який?', 'Що робить?'], hint: 'Космонавт — істота (людина), тому ставимо питання Хто?' },
  { month: 5, type: 'choice', prompt: 'На яке питання відповідає слово «ПЛАНЕТА»?', visual: '🪐', answer: 'Що?', options: ['Що?', 'Хто?', 'Яка?', 'Що робить?'], hint: 'Планета — неістота, тому питання Що?' },
  { month: 5, type: 'choice', prompt: 'Обери слово, яке відповідає на питання «ХТО?»:', visual: '🐾', answer: 'Білочка', options: ['Білочка', 'Дерево', 'Камінь', 'Ракета'], hint: 'Тварини — це істоти, до них ставимо питання Хто?' },
  { month: 5, type: 'choice', prompt: 'Обери іменник у МНОЖИНІ (багато предметів):', visual: '⭐⭐⭐', answer: 'Зірки', options: ['Зірки', 'Зірка', 'Комета', 'Місяць'], hint: '«Зірки» означає багато предметів — це множина.' },
  { month: 5, type: 'choice', prompt: 'Обери слово — НАЗВУ ПРЕДМЕТА (іменник):', visual: '📚', answer: 'Підручник', options: ['Підручник', 'Читає', 'Цікавий', 'Швидко'], hint: 'Що? — Підручник. Це іменник.' },
  { month: 5, type: 'choice', prompt: 'Постав слово «КНИГА» у множину:', visual: '📚', answer: 'Книги', options: ['Книги', 'Книжечка', 'Читати', 'Книгою'], hint: 'Одна книга, а багато — книги.' },

  // Місяць 6: Березень — Прикметники (Який? Яка? Яке? Які?)
  { month: 6, type: 'choice', prompt: 'Обери слово — НАЗВУ ОЗНАКИ (прикметник):', visual: '✨', answer: 'Швидкий', options: ['Швидкий', 'Біжить', 'Ракета', 'Сонце'], hint: 'Який? — Швидкий! Це прикметник.' },
  { month: 6, type: 'choice', prompt: 'Яке слово описує ознаку слова «СОНЦЕ»?', visual: '☀️', answer: 'Яскраве', options: ['Яскраве', 'Світить', 'Небо', 'Промінь'], hint: 'Сонце (яке?) — яскраве.' },
  { month: 6, type: 'choice', prompt: 'На яке питання відповідає слово «ВЕСНЯНА»?', visual: '🌷', answer: 'Яка?', options: ['Яка?', 'Хто?', 'Що робить?', 'Які?'], hint: 'Весна (яка?) — весняна.' },
  { month: 6, type: 'choice', prompt: 'Обери пару «іменник + прикметник»:', visual: '🌊', answer: 'Синє море', options: ['Синє море', 'Хлопчик біжить', 'Дощ іде', 'Птах летить'], hint: 'Море (яке?) синє — це предмет і його ознака.' },
  { month: 6, type: 'choice', prompt: 'Обери прикметник до слова «КВІТИ»:', visual: '💐', answer: 'Запашні', options: ['Запашні', 'Ростуть', 'Букет', 'Сад'], hint: 'Квіти (які?) — запашні.' },
  { month: 6, type: 'choice', prompt: 'Знайди зайве слово (НЕ прикметник):', visual: '🔍', answer: 'Малювати', options: ['Малювати', 'Зелений', 'Добрий', 'Високий'], hint: '«Малювати» називає дію, а інші — ознаки.' },

  // Місяць 7: Квітень — Дієслова (Що робить? Що зробив?), службові слова, текст
  { month: 7, type: 'choice', prompt: 'Обери слово — НАЗВУ ДІЇ (дієслово):', visual: '🏃‍♂️', answer: 'Летить', options: ['Летить', 'Зелений', 'Комета', 'Зірка'], hint: 'Що робить? — Летить! Це дієслово.' },
  { month: 7, type: 'choice', prompt: 'До якої групи належить слово «МАЛЮЄ»?', visual: '🎨', answer: 'Слово-дія (дієслово)', options: ['Слово-дія (дієслово)', 'Назва предмета', 'Назва ознаки'], hint: 'Малює відповідає на питання «що робить?».' },
  { month: 7, type: 'choice', prompt: 'Обери службове слово в реченні «Кіт спить на килимку»:', visual: '🐱', answer: 'на', options: ['на', 'Кіт', 'спить', 'килимку'], hint: 'Короткі слова для зв’язку слів (на, у, під, до) — службові.' },
  { month: 7, type: 'choice', prompt: 'З яких трьох частин складається текст?', visual: '📄', answer: 'Зачин, основна частина, кінцівка', options: ['Зачин, основна частина, кінцівка', 'Букви, цифри, знаки', 'Початок і крапка', 'Назва і малюнок'], hint: 'Будь-який текст має зачин, основну частину та кінцівку.' },
  { month: 7, type: 'choice', prompt: 'На яке питання відповідає слово «ПРОЧИТАВ»?', visual: '📖', answer: 'Що зробив?', options: ['Що зробив?', 'Хто?', 'Який?', 'Що робитиме?'], hint: 'Дія вже завершилась — що зробив? прочитав.' },
  { month: 7, type: 'choice', prompt: 'Обери слово, яке позначає дію в майбутньому:', visual: '🚀', answer: 'Полетить', options: ['Полетить', 'Прилетів', 'Летить', 'Літак'], hint: 'Що зробить (у майбутньому)? — Полетить.' },

  // Місяць 8: Травень — Підсумкові завдання з усього курсу
  { month: 8, type: 'choice', prompt: 'У реченні «Веселий вітер грає листям» слово «ВЕСЕЛИЙ» — це:', visual: '🍃', answer: 'Прикметник (ознака)', options: ['Прикметник (ознака)', 'Іменник (предмет)', 'Дієслово (дія)'], hint: 'Вітер (який?) — веселий. Це ознака.' },
  { month: 8, type: 'choice', prompt: 'Яке слово написано БЕЗ помилок?', visual: '✅', answer: 'Подвір’я', options: ['Подвір’я', 'Подвіря', 'Подвірья'], hint: 'Після «р» перед «я» ставимо апостроф: подвір’я.' },
  { month: 8, type: 'choice', prompt: 'Яка пара слів є АНТОНІМАМИ (протилежними)?', visual: '⚖️', answer: 'Великий — малий', options: ['Великий — малий', 'Швидкий — прудкий', 'Веселий — радісний', 'Стіл — стілець'], hint: 'Великий і малий мають протилежні значення.' },
  { month: 8, type: 'sequence', prompt: 'Склади речення про літо:', visual: '☀️', targetSequence: ['Скоро', 'прийдуть', 'канікули!'], options: ['канікули!', 'Скоро', 'прийдуть'], answer: 'Скороприйдутьканікули!', hint: 'Перше слово — з великої літери, останнє — зі знаком оклику.' },
];

const READING_BANK = [
  { month: 0, type: 'choice', readingText: 'У суботу Данилко разом із татом майстрував модель ракети. Вони вирізали корпус із картону і пофарбували його у срібний колір. На ракеті хлопчик намалював синьо-жовтий прапор.', prompt: 'Якого кольору стала модель ракети?', visual: '🚀🎨', answer: 'Срібного', options: ['Срібного', 'Червоного', 'Зеленого', 'Чорного'], hint: 'Перечитай друге речення тексту.' },
  { month: 0, type: 'choice', readingText: 'Першого вересня Оленка прийшла до школи з яскравим букетом айстр. У класі вона сіла за другу парту біля вікна. Учителька привітала всіх із початком 2 класу.', prompt: 'Які квіти принесла Оленка до школи?', visual: '💐🏫', answer: 'Айстри', options: ['Айстри', 'Тюльпани', 'Троянди', 'Ромашки'], hint: 'Подивися на перше речення тексту.' },
  { month: 0, type: 'choice', readingText: 'Їжачок знайшов у саду стигле червоне яблуко та два грибочки. Він обережно поніс їх до своєї нірки під старим пеньком, щоб пригостити маленьких їжаченят.', prompt: 'Де знаходилась нірка їжачка?', visual: '🦔🍎', answer: 'Під старим пеньком', options: ['Під старим пеньком', 'На дереві', 'Біля річки', 'У печері'], hint: 'Перечитай друге речення.' },
  { month: 0, type: 'choice', readingText: 'У шкільному дворі росте високий дуб. На перерві другокласники люблять збирати під ним блискучі жолуді й майструвати з них кумедних чоловічків.', prompt: 'Що другокласники збирають під дубом?', visual: '🌳🌰', answer: 'Жолуді', options: ['Жолуді', 'Каштани', 'Шишки', 'Ягоди'], hint: 'Перечитай друге речення тексту.' },
  { month: 0, type: 'choice', readingText: 'Артем дуже любить спостерігати за зорями. Увечері він вийшов на балкон із біноклем і нарахував сім яскравих зірок у сузір’ї Великої Ведмедиці.', prompt: 'Скільки зірок нарахував Артем у сузір’ї?', visual: '✨🔭', answer: 'Сім', options: ['Сім', 'П’ять', 'Десять', 'Три'], hint: 'Знайди число у другому реченні.' },
  { month: 1, type: 'choice', readingText: 'Восени білочка готується до холодної зими. Вона збирає горішки, жолуді та сушить грибочки на гілках. Усі запаси звірятко ховає у своєму теплому дуплі.', prompt: 'Де білочка ховає свої запаси?', visual: '🐿️🌰', answer: 'У дуплі', options: ['У дуплі', 'Під снігом', 'У норі під землею', 'У гнізді'], hint: 'Подивися на останнє речення тексту.' },
  { month: 1, type: 'choice', readingText: 'Восени білочка готується до холодної зими. Вона збирає горішки, жолуді та сушить грибочки. Взимку білочка не спить, а ласує припасами.', prompt: 'Яка головна думка цього тексту?', visual: '🐿️❄️', answer: 'Білочка дбайливо готується до зими', options: ['Білочка дбайливо готується до зими', 'Білочка спить усю зиму', 'Восени опадає листя', 'Гриби ростуть на деревах'], hint: 'Подумай, про що розповідається в усьому тексті.' },
  { month: 1, type: 'choice', readingText: 'Жовте листя тихо кружляло в парку. Максим зібрав кленові листочки різних кольорів і зробив із них осінній гербарій у великому альбомі.', prompt: 'Що зробив Максим із кленових листочків?', visual: '🍁📘', answer: 'Осінній гербарій', options: ['Осінній гербарій', 'Паперовий кораблик', 'Корону', 'Віночок'], hint: 'Знайди відповідь у другому реченні.' },
  { month: 2, type: 'choice', readingText: 'Бджоли — справжні трудівниці. За один день одна бджілка може облетіти сотні квітів, щоб зібрати солодкий нектар. З нектару у вулику бджоли роблять корисний мед.', prompt: 'З чого бджоли роблять мед?', visual: '🐝🍯', answer: 'З нектару', options: ['З нектару', 'З води', 'З листя', 'З цукру'], hint: 'Прочитай останнє речення тексту.' },
  { month: 2, type: 'choice', readingText: 'Дельфіни — дуже розумні морські тварини. Вони живуть у зграях і завжди допомагають одне одному. Дельфіни спілкуються за допомогою спеціальних звуків і свисту.', prompt: 'Як спілкуються дельфіни?', visual: '🐬🌊', answer: 'Звуками і свистом', options: ['Звуками і свистом', 'Словами', 'Лише рухами хвоста', 'Вони мовчать'], hint: 'Подивися на третє речення тексту.' },
  { month: 2, type: 'choice', readingText: 'Маленьке кошеня Мурчик дуже любило гратися з клубком синіх ниток. Одного дня клубок закотився під диван, але Мурчик сміливо дістав його лапкою.', prompt: 'Якого кольору був клубок ниток?', visual: '🐱🧶', answer: 'Синього', options: ['Синього', 'Червоного', 'Жовтого', 'Білого'], hint: 'Перечитай перше речення.' },
  { month: 3, type: 'choice', readingText: 'У грудні діти змайстрували дерев’яну годівничку для синичок і снігурів. Щоранку перед школою вони насипали туди насіння соняшнику та крихти.', prompt: 'Коли діти насипали корм у годівничку?', visual: '🐦❄️', answer: 'Щоранку перед школою', options: ['Щоранку перед школою', 'Увечері перед сном', 'Лише влітку', 'Раз на місяць'], hint: 'Знайди відповідь у другому реченні.' },
  { month: 3, type: 'choice', readingText: 'Вночі випав пухнастий білий сніг. Вранці Тарас і Софійка вийшли у двір та зліпили великого сніговика. Замість носа вони прикріпили морквину, а на голову одягли старе відерце.', prompt: 'Що діти використали замість носа сніговику?', visual: '⛄🥕', answer: 'Морквину', options: ['Морквину', 'Шишку', 'Гілочку', 'Ґудзик'], hint: 'Прочитай третє речення тексту.' },
  { month: 4, type: 'choice', readingText: 'Київ — столиця України. Місто стоїть на берегах могутньої річки Дніпро. Навесні київські вулиці прикрашають білі свічки квітучих каштанів.', prompt: 'На берегах якої річки стоїть Київ?', visual: '🇺🇦🌊', answer: 'Дніпро', options: ['Дніпро', 'Дунай', 'Тиса', 'Буг'], hint: 'Перечитай друге речення.' },
  { month: 4, type: 'choice', readingText: 'Карпати — найвищі гори в Україні. Там ростуть стрункі смереки, течуть чисті гірські річки, а взимку вершини вкриває блискучий сніг.', prompt: 'Які дерева згадані в тексті про Карпати?', visual: '🏔️🌲', answer: 'Смереки', options: ['Смереки', 'Берези', 'Пальми', 'Дуби'], hint: 'Знайди назву дерев у другому реченні.' },
  { month: 5, type: 'choice', readingText: 'Одного разу астроном побачив у телескоп нову комету. Вона мала довгий яскравий хвіст, що світився у темному небі. Комета летіла дуже швидко повз планету Марс.', prompt: 'Через який прилад астроном побачив комету?', visual: '🔭☄️', answer: 'Через телескоп', options: ['Через телескоп', 'Через мікроскоп', 'Через окуляри', 'Через бінокль'], hint: 'Прочитай перше речення тексту.' },
  { month: 5, type: 'choice', readingText: 'Місяць — природний супутник нашої Землі. Він не світить сам, а лише відбиває світло Сонця. На поверхні Місяця дуже багато круглих заглиблень — кратерів.', prompt: 'Чому ми бачимо Місяць світлим на небі?', visual: '🌙☀️', answer: 'Він відбиває світло Сонця', options: ['Він відбиває світло Сонця', 'На ньому горять ліхтарі', 'Він сам як вогняна куля', 'Його підсвічують ракети'], hint: 'Перечитай друге речення.' },
  { month: 6, type: 'choice', readingText: 'У березні першими з теплих країв повертаються шпаки та граки. Вони радісно співають на деревах і лагодять гнізда. Це вірна ознака справжньої весни.', prompt: 'Хто повертається з теплих країв у березні?', visual: '🐦🌷', answer: 'Шпаки та граки', options: ['Шпаки та граки', 'Пінгвіни', 'Сови', 'Страуси'], hint: 'Дивись перше речення тексту.' },
  { month: 6, type: 'choice', readingText: 'Проліски — одні з перших весняних квітів. Їхні ніжні блакитні пелюстки з’являються просто з-під талого снігу. Рвати першоцвіти не можна, бо вони рідкісні!', prompt: 'Чому не можна рвати проліски?', visual: '🌸❄️', answer: 'Бо вони рідкісні', options: ['Бо вони рідкісні', 'Бо вони колючі', 'Бо вони ростуть у воді', 'Бо вони отруйні'], hint: 'Прочитай останнє речення.' },
  { month: 7, type: 'choice', readingText: 'Учні 2 класу влаштували День Землі. Вони посадили п’ять молодих лип біля школи і встановили контейнери для сортування паперу та пластику.', prompt: 'Скільки молодих лип посадили учні?', visual: '🌳♻️', answer: 'П’ять', options: ['П’ять', 'Три', 'Десять', 'Дві'], hint: 'Перечитай друге речення тексту.' },
  { month: 7, type: 'choice', readingText: 'Пожежники — надзвичайно відважні люди. Вони мають спеціальний захисний одяг і швидкі червоні машини з водою та високими драбинами, щоб рятувати людей.', prompt: 'Яка головна справа пожежників?', visual: '🚒👨‍🚒', answer: 'Рятувати людей і гасити вогонь', options: ['Рятувати людей і гасити вогонь', 'Будувати будинки', 'Водити поїзди', 'Вирощувати хліб'], hint: 'Зверни увагу на кінець другого речення.' },
  { month: 8, type: 'choice', readingText: 'У травні весь клас вирушив на екскурсію до ботанічного саду. Діти побачили квітучий бузок, високі пальми в оранжереї та зробили спільне фото на згадку про 2 клас.', prompt: 'Куди поїхав клас на екскурсію?', visual: '🌺📸', answer: 'До ботанічного саду', options: ['До ботанічного саду', 'До зоопарку', 'На стадіон', 'У театр'], hint: 'Прочитай перше речення.' },
];

const YADS_BANK = [
  // Вересень
  { month: 0, type: 'choice', prompt: 'На який сигнал світлофора можна переходити дорогу?', visual: '🚦', answer: 'Зелений', options: ['Зелений', 'Червоний', 'Жовтий'], hint: 'Зелений дозволяє рух, але завжди подивись ліворуч і праворуч!' },
  { month: 0, type: 'choice', prompt: 'Як називається розмітка на дорозі для переходу пішоходів?', visual: '🚶‍♂️', answer: 'Зебра', options: ['Зебра', 'Тигр', 'Жираф', 'Лінійка'], hint: 'Білі смужки на асфальті схожі на зебру.' },
  { month: 0, type: 'choice', prompt: 'Скільки місяців має один рік?', visual: '📅', answer: '12', options: ['12', '10', '4', '7'], hint: 'У році 4 пори року по 3 місяці: 12.' },
  { month: 0, type: 'choice', prompt: 'Скільки днів у одному тижні?', visual: '🗓️', answer: '7', options: ['7', '5', '10', '12'], hint: 'Понеділок, вівторок, середа, четвер, п’ятниця, субота, неділя.' },
  { month: 0, type: 'choice', prompt: 'Яка пора року настає після літа?', visual: '🍂', answer: 'Осінь', options: ['Осінь', 'Зима', 'Весна', 'Літо'], hint: 'У вересні починається осінь.' },

  // Жовтень
  { month: 1, type: 'choice', prompt: 'Який місяць іде після вересня?', visual: '🍁', answer: 'Жовтень', options: ['Жовтень', 'Листопад', 'Серпень', 'Грудень'], hint: 'Осінні місяці: вересень, жовтень, листопад.' },
  { month: 1, type: 'choice', prompt: 'Що з переліченого належить до ЖИВОЇ природи?', visual: '🦋', answer: 'Метелик', options: ['Метелик', 'Камінь', 'Хмара', 'Пісок'], hint: 'Жива природа росте, дихає, живиться і розмножується.' },
  { month: 1, type: 'choice', prompt: 'Що належить до НЕЖИВОЇ природи?', visual: '☀️', answer: 'Сонце', options: ['Сонце', 'Дуб', 'Лисиця', 'Гриб'], hint: 'Сонце, повітря, вода і каміння — нежива природа.' },
  { month: 1, type: 'choice', prompt: 'Який птах відлітає восени в теплі краї?', visual: '🐦', answer: 'Ластівка', options: ['Ластівка', 'Горобець', 'Синиця', 'Голуб'], hint: 'Ластівки — перелітні птахи, бо взимку немає комах.' },
  { month: 1, type: 'choice', prompt: 'Які дерева залишаються зеленими і взимку?', visual: '🌲', answer: 'Хвойні (сосна, ялина)', options: ['Хвойні (сосна, ялина)', 'Береза', 'Клен', 'Липа'], hint: 'Хвоїнки не опадають усі разом восени.' },

  // Листопад
  { month: 2, type: 'choice', prompt: 'За яким номером викликають пожежно-рятувальну службу?', visual: '🚒', answer: '101', options: ['101', '102', '103', '104'], hint: '101 — рятувальники, 102 — поліція, 103 — швидка.' },
  { month: 2, type: 'choice', prompt: 'За яким номером викликають швидку медичну допомогу?', visual: '🚑', answer: '103', options: ['103', '101', '102', '104'], hint: 'Швидка допомога — номер 103.' },
  { month: 2, type: 'choice', prompt: 'За яким номером викликають поліцію?', visual: '🚓', answer: '102', options: ['102', '101', '103', '104'], hint: 'Номер поліції — 102.' },
  { month: 2, type: 'choice', prompt: 'Що потрібно обов’язково зробити перед їжею?', visual: '🧼', answer: 'Помити руки з милом', options: ['Помити руки з милом', 'Пострибати', 'Відкрити вікно', 'Вдягнути шапку'], hint: 'Чисті руки захищають від мікробів!' },
  { month: 2, type: 'choice', prompt: 'Яка звичка зміцнює здоров’я?', visual: '🏃‍♀️', answer: 'Ранкова зарядка і прогулянки', options: ['Ранкова зарядка і прогулянки', 'Лягати спати опівночі', 'Їсти лише цукерки', 'Сидіти весь день без руху'], hint: 'Рух, сон і свіже повітря — основа здоров’я.' },

  // Грудень
  { month: 3, type: 'choice', prompt: 'Яке явище природи буває ТІЛЬКИ взимку?', visual: '❄️', answer: 'Заметіль', options: ['Заметіль', 'Веселка', 'Дощ', 'Туман'], hint: 'Заметіль — сильний вітер зі снігом.' },
  { month: 3, type: 'choice', prompt: 'Який місяць відкриває зиму?', visual: '⛄', answer: 'Грудень', options: ['Грудень', 'Листопад', 'Січень', 'Лютий'], hint: 'Зимові місяці: грудень, січень, лютий.' },
  { month: 3, type: 'choice', prompt: 'Яка тварина впадає в зимову сплячку?', visual: '🐻', answer: 'Ведмідь', options: ['Ведмідь', 'Заєць', 'Лисиця', 'Вовк'], hint: 'Ведмідь та їжак сплять узимку.' },
  { month: 3, type: 'choice', prompt: 'Чим найкраще підгодовувати птахів узимку?', visual: '🐦', answer: 'Несолоним насінням і зерном', options: ['Несолоним насінням і зерном', 'Солоними чипсами', 'Шоколадом', 'Цукерками'], hint: 'Несмажене й несолоне насіння дуже корисне для птахів.' },

  // Січень
  { month: 4, type: 'choice', prompt: 'Що є Державним Гербом України?', visual: '🇺🇦', answer: 'Тризуб', options: ['Тризуб', 'Калина', 'Лелека', 'Соняшник'], hint: 'Золотий Тризуб на синьому щиті — Державний Герб.' },
  { month: 4, type: 'choice', prompt: 'Які кольори на Державному Прапорі України (згори вниз)?', visual: '🇺🇦', answer: 'Синій і жовтий', options: ['Синій і жовтий', 'Жовтий і синій', 'Зелений і жовтий', 'Синій і білий'], hint: 'Згори — синє небо, знизу — жовте пшеничне поле.' },
  { month: 4, type: 'choice', prompt: 'Яке місто є столицею України?', visual: '🏙️', answer: 'Київ', options: ['Київ', 'Львів', 'Одеса', 'Харків'], hint: 'Столиця нашої держави — Київ.' },
  { month: 4, type: 'choice', prompt: 'Яка сторона горизонту протилежна ПІВНОЧІ?', visual: '🧭', answer: 'Південь', options: ['Південь', 'Схід', 'Захід', 'Центр'], hint: 'Північ — Південь, Схід — Захід.' },
  { month: 4, type: 'choice', prompt: 'Де сходить Сонце щоранку?', visual: '🌅', answer: 'На сході', options: ['На сході', 'На заході', 'На півночі', 'На півдні'], hint: 'Сонце сходить на сході, а заходить на заході.' },

  // Лютий
  { month: 5, type: 'choice', prompt: 'Як називається наша планета?', visual: '🌍', answer: 'Земля', options: ['Земля', 'Марс', 'Місяць', 'Сонце'], hint: 'Ми живемо на планеті Земля.' },
  { month: 5, type: 'choice', prompt: 'Сонце — це планета чи зірка?', visual: '☀️', answer: 'Зірка', options: ['Зірка', 'Планета', 'Комета', 'Супутник'], hint: 'Сонце — найближча до Землі розжарена зірка.' },
  { month: 5, type: 'choice', prompt: 'У якому стані перебуває вода, коли це ЛІД?', visual: '🧊', answer: 'Твердий', options: ['Твердий', 'Рідкий', 'Газоподібний'], hint: 'Лід і сніг — це вода у твердому стані.' },
  { month: 5, type: 'choice', prompt: 'Який місяць у році найкоротший?', visual: '📅', answer: 'Лютий', options: ['Лютий', 'Січень', 'Березень', 'Квітень'], hint: 'У лютому 28 або 29 днів.' },

  // Березень
  { month: 6, type: 'choice', prompt: 'Яка частина рослини поглинає воду з ґрунту?', visual: '🌱', answer: 'Корінь', options: ['Корінь', 'Листок', 'Квітка', 'Стебло'], hint: 'Корінь тримає рослину в землі та вбирає воду.' },
  { month: 6, type: 'choice', prompt: 'Який місяць відкриває весну?', visual: '🌷', answer: 'Березень', options: ['Березень', 'Лютий', 'Квітень', 'Травень'], hint: 'Весняні місяці: березень, квітень, травень.' },
  { month: 6, type: 'choice', prompt: 'Що потрібно рослині для росту?', visual: '🌻', answer: 'Світло, тепло, вода і повітря', options: ['Світло, тепло, вода і повітря', 'Лише темрява', 'Лише каміння', 'Мороз і сніг'], hint: 'Без світла, води, тепла й повітря рослина не виросте.' },
  { month: 6, type: 'choice', prompt: 'Хто з тварин є КОМАХОЮ (має 6 лапок)?', visual: '🐞', answer: 'Сонечко (жучок)', options: ['Сонечко (жучок)', 'Павук', 'Жаба', 'Ящірка'], hint: 'У комах рівно 6 лапок, а в павуків — 8.' },

  // Квітень
  { month: 7, type: 'choice', prompt: 'Куди варто викидати використані батарейки?', visual: '🔋', answer: 'У спеціальний пункт збору', options: ['У спеціальний пункт збору', 'У звичайне відро', 'У річку', 'Закопати в лісі'], hint: 'Батарейки небезпечні для природи — їх здають на переробку!' },
  { month: 7, type: 'choice', prompt: 'Хто лікує тварин?', visual: '🐾', answer: 'Ветеринар', options: ['Ветеринар', 'Архітектор', 'Пекар', 'Пілот'], hint: 'Лікар для тварин називається ветеринар.' },
  { month: 7, type: 'choice', prompt: 'Як правильно економити воду вдома?', visual: '💧', answer: 'Закривати кран, коли чистиш зуби', options: ['Закривати кран, коли чистиш зуби', 'Залишати кран відкритим', 'Лити воду просто так'], hint: 'Це заощаджує десятки літрів чистої води щотижня!' },
  { month: 7, type: 'choice', prompt: 'Що виробляють із переробленої макулатури?', visual: '♻️', answer: 'Новий папір і картон', options: ['Новий папір і картон', 'Метал', 'Скло', 'Бензин'], hint: 'Переробка паперу рятує ліси!' },

  // Травень
  { month: 8, type: 'choice', prompt: 'Який останній місяць весни?', visual: '☀️', answer: 'Травень', options: ['Травень', 'Квітень', 'Червень', 'Березень'], hint: 'Травень завершує весну і навчальний рік!' },
  { month: 8, type: 'choice', prompt: 'Як поводитися під час грози на вулиці?', visual: '⛈️', answer: 'Не ховатися під високими деревами', options: ['Не ховатися під високими деревами', 'Купатися в річці', 'Стояти під високим дубом'], hint: 'Блискавка часто б’є у високі поодинокі дерева й воду.' },
  { month: 8, type: 'choice', prompt: 'Яка найбільша річка України?', visual: '🌊', answer: 'Дніпро', options: ['Дніпро', 'Рось', 'Тетерів', 'Ірпінь'], hint: 'Дніпро — головна й найбільша річка нашої країни.' },
];

const ENGLISH_BANK = [
  // Вересень: Кольори і числа 1–10
  { month: 0, type: 'choice', prompt: 'Який це колір: «GREEN»?', visual: '🎨 GREEN', answer: 'Зелений 🟢', options: ['Зелений 🟢', 'Синій 🔵', 'Жовтий 🟡', 'Червоний 🔴'], hint: 'Green — зелений (як трава).' },
  { month: 0, type: 'choice', prompt: 'Який це колір: «YELLOW»?', visual: '🎨 YELLOW', answer: 'Жовтий 🟡', options: ['Жовтий 🟡', 'Синій 🔵', 'Зелений 🟢', 'Чорний ⚫'], hint: 'Yellow — жовтий (як сонечко).' },
  { month: 0, type: 'choice', prompt: 'Який це колір: «BLUE»?', visual: '🎨 BLUE', answer: 'Синій 🔵', options: ['Синій 🔵', 'Червоний 🔴', 'Білий ⚪', 'Помаранчевий 🟠'], hint: 'Blue — синій (як небо).' },
  { month: 0, type: 'choice', prompt: 'Як англійською буде число «7»?', visual: '🇬🇧 7', answer: 'Seven', options: ['Seven', 'Six', 'Eight', 'Ten'], hint: 'Five (5), Six (6), Seven (7).' },
  { month: 0, type: 'choice', prompt: 'Як відповісти на запитання «What is your name?»', visual: '👋', answer: 'My name is ...', options: ['My name is ...', 'I am seven', 'Goodbye!', 'Thank you!'], hint: 'Тебе запитують, як тебе звати: My name is...' },
  { month: 0, type: 'choice', prompt: 'Як перекладається «RED»?', visual: '🍎 RED', answer: 'Червоний 🔴', options: ['Червоний 🔴', 'Зелений 🟢', 'Синій 🔵', 'Білий ⚪'], hint: 'Red — червоний.' },

  // Жовтень: Числа 11–20 та школа
  { month: 1, type: 'choice', prompt: 'Як англійською буде число «15»?', visual: '🇬🇧 15', answer: 'Fifteen', options: ['Fifteen', 'Five', 'Fifty', 'Fourteen'], hint: '5 — five, а 15 — fifteen.' },
  { month: 1, type: 'choice', prompt: 'Як англійською буде число «12»?', visual: '🇬🇧 12', answer: 'Twelve', options: ['Twelve', 'Two', 'Twenty', 'Ten'], hint: 'Eleven (11), Twelve (12).' },
  { month: 1, type: 'choice', prompt: 'Як англійською буде число «20»?', visual: '🇬🇧 20', answer: 'Twenty', options: ['Twenty', 'Twelve', 'Two', 'Thirteen'], hint: '20 — twenty.' },
  { month: 1, type: 'choice', prompt: 'Обери переклад слова «PENCIL»:', visual: '✏️', answer: 'Олівець', options: ['Олівець', 'Книга', 'Рюкзак', 'Парта'], hint: 'Pencil — олівець.' },
  { month: 1, type: 'choice', prompt: 'Обери переклад слова «BOOK»:', visual: '📘', answer: 'Книга', options: ['Книга', 'Ручка', 'Лінійка', 'Гумка'], hint: 'Book — книга.' },
  { month: 1, type: 'choice', prompt: 'Як англійською буде «ШКОЛА»?', visual: '🏫', answer: 'School', options: ['School', 'Bag', 'Pen', 'Desk'], hint: 'Школа англійською — school.' },

  // Листопад: Сім’я та дім
  { month: 2, type: 'choice', prompt: 'Як перекладається слово «BROTHER»?', visual: '👦', answer: 'Брат', options: ['Брат', 'Сестра', 'Тато', 'Дідусь'], hint: 'Brother — брат, sister — сестра.' },
  { month: 2, type: 'choice', prompt: 'Як перекладається слово «MOTHER»?', visual: '👩', answer: 'Мама', options: ['Мама', 'Бабуся', 'Тітка', 'Сестра'], hint: 'Mother (Mum) — мама.' },
  { month: 2, type: 'choice', prompt: 'Як перекладається слово «FATHER»?', visual: '👨', answer: 'Тато', options: ['Тато', 'Брат', 'Дідусь', 'Друг'], hint: 'Father (Dad) — тато.' },
  { month: 2, type: 'choice', prompt: 'Як англійською буде «СІМ’Я»?', visual: '👨‍👩‍👧‍👦', answer: 'Family', options: ['Family', 'Friend', 'House', 'Room'], hint: 'Сім’я — family.' },
  { month: 2, type: 'choice', prompt: 'Що означає слово «HOUSE»?', visual: '🏠', answer: 'Будинок', options: ['Будинок', 'Дерево', 'Кінь', 'Стілець'], hint: 'House — будинок.' },

  // Грудень: Тварини та зима
  { month: 3, type: 'choice', prompt: 'Хто такий «ELEPHANT»?', visual: '🐾', answer: 'Слон 🐘', options: ['Слон 🐘', 'Лев 🦁', 'Мавпа 🐒', 'Ведмідь 🐻'], hint: 'Elephant — великий слон.' },
  { month: 3, type: 'choice', prompt: 'Хто такий «BEAR»?', visual: '🐾', answer: 'Ведмідь 🐻', options: ['Ведмідь 🐻', 'Лисиця 🦊', 'Вовк 🐺', 'Кіт 🐱'], hint: 'Bear — ведмідь.' },
  { month: 3, type: 'choice', prompt: 'Що означає слово «SNOW»?', visual: '❄️', answer: 'Сніг', options: ['Сніг', 'Сонце', 'Дощ', 'Вітер'], hint: 'Snow — сніг (snowman — сніговик).' },
  { month: 3, type: 'choice', prompt: 'Як перекладається «WINTER»?', visual: '⛄', answer: 'Зима', options: ['Зима', 'Весна', 'Літо', 'Осінь'], hint: 'Winter — зима.' },
  { month: 3, type: 'choice', prompt: 'Хто такий «RABBIT»?', visual: '🐾', answer: 'Кролик 🐰', options: ['Кролик 🐰', 'Собака 🐶', 'Птах 🐦', 'Риба 🐟'], hint: 'Rabbit — кролик.' },

  // Січень: Їжа та дні тижня
  { month: 4, type: 'choice', prompt: 'Що таке «APPLE»?', visual: '🍽️', answer: 'Яблуко 🍎', options: ['Яблуко 🍎', 'Банан 🍌', 'Апельсин 🍊', 'Сир 🧀'], hint: 'Apple — яблуко.' },
  { month: 4, type: 'choice', prompt: 'Що таке «MILK»?', visual: '🥛', answer: 'Молоко', options: ['Молоко', 'Вода', 'Сік', 'Чай'], hint: 'Milk — молоко.' },
  { month: 4, type: 'choice', prompt: 'Який це день тижня: «MONDAY»?', visual: '📅', answer: 'Понеділок', options: ['Понеділок', 'П’ятниця', 'Субота', 'Неділя'], hint: 'Monday — перший робочий день, понеділок.' },
  { month: 4, type: 'choice', prompt: 'Який це день тижня: «SUNDAY»?', visual: '☀️', answer: 'Неділя', options: ['Неділя', 'Понеділок', 'Вівторок', 'Середа'], hint: 'Sun (сонце) + day (день) = Sunday (неділя).' },
  { month: 4, type: 'choice', prompt: 'Обери переклад слова «BREAD»:', visual: '🍞', answer: 'Хліб', options: ['Хліб', 'Торт', 'Суп', 'Яйце'], hint: 'Bread — хліб.' },

  // Лютий: Одяг і частини тіла
  { month: 5, type: 'choice', prompt: 'Що означає «HAT»?', visual: '🎩', answer: 'Шапка / капелюх', options: ['Шапка / капелюх', 'Штани', 'Взуття', 'Шарф'], hint: 'Hat — капелюх або шапка.' },
  { month: 5, type: 'choice', prompt: 'Що означає слово «EYES»?', visual: '👀', answer: 'Очі', options: ['Очі', 'Вуха', 'Руки', 'Ніс'], hint: 'Eyes — очі.' },
  { month: 5, type: 'choice', prompt: 'Що означає слово «HANDS»?', visual: '🙌', answer: 'Руки (долоні)', options: ['Руки (долоні)', 'Ноги', 'Голова', 'Плечі'], hint: 'Clap your hands — поплескай у долоні!' },
  { month: 5, type: 'choice', prompt: 'Що таке «JACKET»?', visual: '🧥', answer: 'Куртка', options: ['Куртка', 'Футболка', 'Шкарпетки', 'Сукня'], hint: 'Jacket — куртка.' },

  // Березень: Погода і пори року
  { month: 6, type: 'choice', prompt: 'Як перекладається «SPRING»?', visual: '🌷', answer: 'Весна', options: ['Весна', 'Зима', 'Літо', 'Осінь'], hint: 'Spring — весна.' },
  { month: 6, type: 'choice', prompt: 'Що означає «SUNNY»?', visual: '☀️', answer: 'Сонячно', options: ['Сонячно', 'Дощить', 'Сніжить', 'Холодно'], hint: 'Sun — сонце, sunny — сонячно.' },
  { month: 6, type: 'choice', prompt: 'Що означає «RAINY»?', visual: '🌧️', answer: 'Дощово', options: ['Дощово', 'Сонячно', 'Спекотно', 'Вітряно'], hint: 'Rain — дощ, rainy — дощово.' },
  { month: 6, type: 'choice', prompt: 'Як англійською буде «КВІТКА»?', visual: '🌸', answer: 'Flower', options: ['Flower', 'Tree', 'Grass', 'Cloud'], hint: 'Flower — квітка.' },

  // Квітень: Дії (Verbs) і хобі
  { month: 7, type: 'choice', prompt: 'Що означає дієслово «JUMP»?', visual: '🦘', answer: 'Стрибати', options: ['Стрибати', 'Спати', 'Читати', 'Співати'], hint: 'Jump — стрибати.' },
  { month: 7, type: 'choice', prompt: 'Що означає дієслово «SWIM»?', visual: '🏊‍♂️', answer: 'Плавати', options: ['Плавати', 'Бігати', 'Літати', 'Малювати'], hint: 'Swim — плавати.' },
  { month: 7, type: 'choice', prompt: 'Що означає фраза «I CAN READ»?', visual: '📖', answer: 'Я вмію читати', options: ['Я вмію читати', 'Я вмію писати', 'Я хочу спати', 'Я граю у футбол'], hint: 'Can — вмію, read — читати.' },
  { month: 7, type: 'choice', prompt: 'Як англійською буде «БІГАТИ»?', visual: '🏃‍♂️', answer: 'Run', options: ['Run', 'Sit', 'Eat', 'Draw'], hint: 'Run — бігати.' },

  // Травень: Підсумкові слова та літо
  { month: 8, type: 'choice', prompt: 'Як перекладається «SUMMER»?', visual: '🏖️', answer: 'Літо', options: ['Літо', 'Весна', 'Осінь', 'Зима'], hint: 'Summer — літо!' },
  { month: 8, type: 'choice', prompt: 'Що означає «THANK YOU»?', visual: '💛', answer: 'Дякую', options: ['Дякую', 'Привіт', 'Бувай', 'Вибач'], hint: 'Thank you — дякую.' },
  { month: 8, type: 'choice', prompt: 'Як перекладається «STAR»?', visual: '⭐', answer: 'Зірка', options: ['Зірка', 'Місяць', 'Сонце', 'Небо'], hint: 'Star — зірка.' },
];

const LOGIC_BANK = [
  { month: 0, type: 'choice', prompt: 'Яка фігура зайва: Квадрат, Трикутник, Круг, Прямокутник?', visual: '🟦 🔺 🟢 ▭', answer: 'Круг', options: ['Круг', 'Квадрат', 'Трикутник', 'Прямокутник'], hint: 'У круга немає кутів, а в інших фігур є.' },
  { month: 0, type: 'choice', prompt: 'Задача на кмітливість: На столі горіло 5 свічок. 2 погасили. Скільки свічок залишилось на столі?', visual: '🕯️🕯️🕯️🕯️🕯️', answer: '5 (2 просто згасли)', options: ['5 (2 просто згасли)', '3', '2', '0'], hint: 'Свічки нікуди не зникли зі столу — вони просто перестали горіти!' },
  { month: 0, type: 'choice', prompt: 'Знайди зайве слово:', visual: '🔍', answer: 'Яблуко', options: ['Яблуко', 'Морква', 'Картопля', 'Огірок'], hint: 'Три — це овочі, а яблуко — фрукт!' },
  { month: 0, type: 'choice', prompt: 'Що можна побачити із заплющеними очима?', visual: '😴', answer: 'Сон', options: ['Сон', 'Сонце', 'Книгу', 'Дошку'], hint: 'Коли ми спимо із заплющеними очима, бачимо сни!' },
  { month: 0, type: 'choice', prompt: 'У двох братів по одній сестрі. Скільки всього дітей у родині?', visual: '👦👧👦', answer: '3', options: ['3', '4', '2', '5'], hint: 'Сестра спільна для обох братів: 2 + 1 = 3.' },
  { month: 1, type: 'choice', prompt: 'Петрик вищий за Іванка, а Іванко вищий за Максима. Хто найвищий?', visual: '👦 👦 👦', answer: 'Петрик', options: ['Петрик', 'Іванко', 'Максим'], hint: 'Петрик вищий за Іванка, який уже вищий за Максима.' },
  { month: 1, type: 'choice', prompt: 'Знайди зайве слово за ознакою:', visual: '🔍', answer: 'Дельфін', options: ['Дельфін', 'Щука', 'Карась', 'Акула'], hint: 'Три — це риби, а дельфін — ссавець!' },
  { month: 2, type: 'choice', prompt: 'У двох кішок по 4 лапки. Скільки всього хвостів у цих двох кішок?', visual: '🐱 🐱', answer: '2', options: ['2', '8', '4', '6'], hint: 'Читай уважно! Запитують про хвости, а не про лапки.' },
  { month: 2, type: 'choice', prompt: 'Оленка старша за Катю, але молодша за Дарину. Хто наймолодший?', visual: '👧 👧 👧', answer: 'Катя', options: ['Катя', 'Оленка', 'Дарина'], hint: 'Дарина → Оленка → Катя (наймолодша).' },
  { month: 3, type: 'choice', prompt: 'На дереві сиділо 6 пташок. Прилетіли ще 2, а потім усі злякалися і полетіли. Скільки залишилось?', visual: '🌳🐦', answer: '0', options: ['0', '8', '4', '2'], hint: 'Усі пташки полетіли — залишилось 0!' },
  { month: 3, type: 'choice', prompt: 'Що важче: 1 кілограм заліза чи 1 кілограм пуху?', visual: '⚖️', answer: 'Вони однакові', options: ['Вони однакові', 'Залізо важче', 'Пух важчий'], hint: 'І там, і там рівно 1 кілограм!' },
  { month: 4, type: 'choice', prompt: 'Скільки кутів у двох окремих трикутників разом?', visual: '🔺 🔺', answer: '6', options: ['6', '3', '4', '8'], hint: 'У одного трикутника 3 кути: 3 + 3 = 6.' },
  { month: 4, type: 'choice', prompt: 'Зараз 10 годин ранку. Котра година буде через 3 години?', visual: '⏰', answer: '13:00 (1 год дня)', options: ['13:00 (1 год дня)', '12:00', '14:00', '7:00'], hint: '10 + 3 = 13.' },
  { month: 5, type: 'choice', prompt: 'У кошику 3 яблука. Як поділити їх між 3 дітьми, щоб кожен отримав яблуко і одне залишилось у кошику?', visual: '🧺🍎🍎🍎', answer: 'Одне віддати разом із кошиком', options: ['Одне віддати разом із кошиком', 'Розрізати навпіл', 'Це неможливо'], hint: 'Третя дитина бере яблуко прямо в кошику!' },
  { month: 6, type: 'choice', prompt: 'Знайди зайве слово:', visual: '🔍', answer: 'Літак', options: ['Літак', 'Горобець', 'Метелик', 'Бджола'], hint: 'Три — живі істоти, а літак створила людина.' },
  { month: 7, type: 'choice', prompt: 'У сім’ї 4 сини, і в кожного є одна сестра. Скільки всього дітей у сім’ї?', visual: '👨‍👩‍👧‍👦', answer: '5', options: ['5', '8', '4', '6'], hint: 'Сестра одна спільна для всіх чотирьох братів: 4 + 1 = 5!' },
  { month: 8, type: 'choice', prompt: 'Бігун обігнав того, хто біг на 2-му місці. На якому місці він тепер?', visual: '🏃‍♂️🏅', answer: 'На 2-му', options: ['На 2-му', 'На 1-му', 'На 3-му'], hint: 'Він зайняв місце того, кого обігнав — тобто 2-ге!' },
];

// Процедурний числовий ряд для логіки (унікальний кожного дня!)
const genNumberPattern = (rng, monthIndex) => {
  const step = monthIndex <= 1 ? pick(rng, [2, 3, 5, 10]) : pick(rng, [3, 4, 5, 6, 7, 10]);
  const isUp = rng() > 0.35;
  const maxStart = monthIndex === 0 ? 10 : 50;
  let start;
  if (isUp) {
    start = randInt(rng, 2, maxStart);
  } else {
    start = randInt(rng, step * 4 + 2, Math.min(95, step * 4 + 35));
  }
  const seq = [0, 1, 2, 3].map((i) => (isUp ? start + step * i : start - step * i));
  const ans = seq[3];
  return {
    type: rng() > 0.4 ? 'numpad' : 'choice',
    subject: 'logic',
    prompt: `Продовж числовий ряд: ${seq[0]}, ${seq[1]}, ${seq[2]}, ❓`,
    visual: `${seq[0]}, ${seq[1]}, ${seq[2]}, ❓`,
    visualSize: 'text-4xl font-black text-amber-700',
    options: makeNumOptions(rng, ans, 1, 120),
    answer: String(ans),
    hint: isUp
      ? `Кожне наступне число збільшується на ${step} (${seq[2]} + ${step} = ${ans}).`
      : `Кожне наступне число зменшується на ${step} (${seq[2]} - ${step} = ${ans}).`,
  };
};

// Хелпер для нормалізації завдання з банку
const materializeBankTask = (rng, item, subject, defaultVisualSize) => ({
  ...item,
  type: item.type || 'choice',
  subject,
  visualSize: item.visualSize || defaultVisualSize,
  options: item.options ? seededShuffle(rng, item.options) : [],
});

// ============================================================================
// 3. ГОЛОВНА ФУНКЦІЯ ГЕНЕРАЦІЇ 5 ЗАВДАНЬ ДЛЯ КОНКРЕТНОЇ МІСІЇ ДНЯ
// ============================================================================
export function generateTasksForDayMission(mission, attempt = 0) {
  if (!mission) return [];
  const seed = hashString(`${mission.id}::a${attempt}`);
  const rng = createSeededRng(seed);
  const m = typeof mission.monthIndex === 'number' ? mission.monthIndex : 0;

  // -------------------- БУДНІ НАВЧАЛЬНІ МІСІЇ (1..7) --------------------
  if (mission.kind === 'math-calc') {
    const out = [];
    for (let i = 0; i < TASKS_PER_MISSION; i++) {
      if (m === 0) out.push(genAddSubTo20(rng));
      else if (m === 1) out.push(i === 4 ? genAddSubTo20(rng) : genNumbersTo100(rng));
      else if (m === 2) out.push(i === 4 ? genNumbersTo100(rng) : genAddSub100NoCarry(rng));
      else if (m === 3) out.push(i === 4 ? genAddSub100NoCarry(rng) : genAddSub100Carry(rng));
      else if (m === 4) out.push(i < 3 ? genUnitsTimeGeometry(rng) : genAddSub100Carry(rng));
      else if (m === 5) out.push(i < 4 ? genMultDiv(rng, [2, 3], false) : genAddSub100Carry(rng));
      else if (m === 6) out.push(i < 4 ? genMultDiv(rng, [4, 5], true) : genMultDiv(rng, [2, 3], false));
      else if (m === 7) out.push(i < 4 ? genMultDiv(rng, [6, 7, 8, 9], true) : genMultDiv(rng, [2, 3, 4, 5], true));
      else {
        // Травень — марафон усіх тем
        const generators = [
          () => genAddSub100Carry(rng),
          () => genMultDiv(rng, [2, 3, 4, 5, 6, 7, 8, 9], true),
          () => genUnitsTimeGeometry(rng),
        ];
        out.push(pick(rng, generators)());
      }
    }
    return out;
  }

  if (mission.kind === 'math-problem') {
    const out = [];
    for (let i = 0; i < TASKS_PER_MISSION; i++) {
      if (m === 4 && i < 3) out.push(genUnitsTimeGeometry(rng));
      else if (i < 3) out.push(genWordProblem(rng, m));
      else if (m === 0) out.push(genAddSubTo20(rng));
      else if (m === 1) out.push(genNumbersTo100(rng));
      else if (m === 2) out.push(genAddSub100NoCarry(rng));
      else if (m === 3) out.push(genAddSub100Carry(rng));
      else if (m === 4) out.push(genWordProblem(rng, 4));
      else if (m === 5) out.push(genMultDiv(rng, [2, 3], false));
      else if (m === 6) out.push(genMultDiv(rng, [4, 5], true));
      else if (m === 7) out.push(genMultDiv(rng, [6, 7, 8, 9], true));
      else out.push(i % 2 === 0 ? genWordProblem(rng, 8) : genUnitsTimeGeometry(rng));
    }
    return out;
  }

  if (mission.kind === 'lang-grammar') {
    return selectFromBank(rng, LANG_GRAMMAR_BANK, m, TASKS_PER_MISSION).map((item) =>
      materializeBankTask(rng, item, 'lang', 'text-4xl font-black text-emerald-700')
    );
  }

  if (mission.kind === 'lang-reading') {
    return selectFromBank(rng, READING_BANK, m, TASKS_PER_MISSION).map((item) =>
      materializeBankTask(rng, item, 'lang', 'text-5xl')
    );
  }

  if (mission.kind === 'yads') {
    return selectFromBank(rng, YADS_BANK, m, TASKS_PER_MISSION).map((item) =>
      materializeBankTask(rng, item, 'logic', 'text-5xl')
    );
  }

  if (mission.kind === 'english') {
    return selectFromBank(rng, ENGLISH_BANK, m, TASKS_PER_MISSION).map((item) =>
      materializeBankTask(rng, item, 'logic', 'text-4xl font-black text-indigo-700')
    );
  }

  if (mission.kind === 'logic-mix') {
    const out = [
      genNumberPattern(rng, m),
      genNumberPattern(rng, m),
      ...selectFromBank(rng, LOGIC_BANK, m, 3).map((item) =>
        materializeBankTask(rng, item, 'logic', 'text-4xl font-black text-amber-700')
      ),
    ];
    return seededShuffle(rng, out).slice(0, TASKS_PER_MISSION);
  }

  // -------------------- БОНУСНІ МІСІЇ ВИХІДНОГО ДНЯ (Сб–Нд) --------------------
  // Без нового навчального матеріалу: легке ігрове повторення уже вивченого + кмітливість!
  const safeMonth = Math.max(0, m - 1);

  if (mission.kind === 'weekend-blitz') {
    return Array.from({ length: TASKS_PER_MISSION }).map((_, i) => {
      if (safeMonth >= 5 && i % 2 === 1) {
        const tables = safeMonth === 5 ? [2, 3] : safeMonth === 6 ? [2, 3, 4, 5] : [2, 3, 4, 5, 6, 7];
        return genMultDiv(rng, tables, false);
      }
      if (safeMonth >= 2 && i % 2 === 0) return genAddSub100NoCarry(rng);
      return genAddSubTo20(rng, true);
    });
  }

  if (mission.kind === 'weekend-riddles') {
    return [
      genNumberPattern(rng, safeMonth),
      ...selectFromBank(rng, LOGIC_BANK, m, 4, true).map((item) =>
        materializeBankTask(rng, item, 'logic', 'text-4xl font-black text-fuchsia-700')
      ),
    ];
  }

  if (mission.kind === 'weekend-words') {
    return selectFromBank(rng, LANG_GRAMMAR_BANK, safeMonth, TASKS_PER_MISSION, true).map((item) =>
      materializeBankTask(rng, item, 'lang', 'text-4xl font-black text-emerald-700')
    );
  }

  if (mission.kind === 'weekend-quest') {
    return selectFromBank(rng, YADS_BANK, safeMonth, TASKS_PER_MISSION, true).map((item) =>
      materializeBankTask(rng, item, 'logic', 'text-5xl')
    );
  }

  if (mission.kind === 'weekend-english') {
    return selectFromBank(rng, ENGLISH_BANK, safeMonth, TASKS_PER_MISSION, true).map((item) =>
      materializeBankTask(rng, item, 'logic', 'text-4xl font-black text-sky-700')
    );
  }

  if (mission.kind === 'weekend-patterns') {
    return [
      genNumberPattern(rng, safeMonth),
      genNumberPattern(rng, safeMonth),
      genNumbersTo100(rng),
      genNumberPattern(rng, safeMonth),
      ...selectFromBank(rng, LOGIC_BANK, safeMonth, 1, true).map((item) =>
        materializeBankTask(rng, item, 'logic', 'text-4xl font-black text-violet-700')
      ),
    ];
  }

  if (mission.kind === 'weekend-supermix') {
    return [
      genAddSubTo20(rng, true),
      genNumberPattern(rng, safeMonth),
      ...selectFromBank(rng, LANG_GRAMMAR_BANK, safeMonth, 1, true).map((item) =>
        materializeBankTask(rng, item, 'lang', 'text-4xl font-black text-emerald-700')
      ),
      ...selectFromBank(rng, ENGLISH_BANK, safeMonth, 1, true).map((item) =>
        materializeBankTask(rng, item, 'logic', 'text-4xl font-black text-indigo-700')
      ),
      ...selectFromBank(rng, LOGIC_BANK, m, 1, true).map((item) =>
        materializeBankTask(rng, item, 'logic', 'text-4xl font-black text-amber-700')
      ),
    ];
  }

  return [];
}
