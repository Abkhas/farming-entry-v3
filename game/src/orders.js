// The order board: three standing requests with a due day and a reward, the deadline
// pressure that makes the calendar matter. Delivering takes stock out of the barn and
// pays; a due day that passes in silence costs standing, never the season.

import { CROPS, GOODS } from './crops.js';
import { eventOn } from './calendar.js';
import { fmt, toast, addXp, earn } from './economy.js';

const ORDER_POOL = [
  { id: 'oq-dew', what: 'dewpea', qty: [4, 7], pay: 185, title: 'Dewpea for the school' },
  { id: 'oq-bar', what: 'mistbarley', qty: [5, 8], pay: 230, title: 'Barley for the brewer' },
  { id: 'oq-rice', what: 'sunrice', qty: [3, 6], pay: 320, title: 'Rice for the pass inn' },
  { id: 'oq-pep', what: 'firepepper', qty: [3, 5], pay: 480, title: 'Peppers for the trader' },
  { id: 'oq-tea', what: 'cloudtea', qty: [2, 4], pay: 460, title: 'Tea for the dawn ritual' },
  { id: 'oq-mel', what: 'frostmelon', qty: [1, 3], pay: 700, title: 'Melons for the festival' },
  { id: 'oq-egg', what: 'egg', qty: [3, 6], pay: 150, title: 'Eggs for the market stall' },
  { id: 'oq-milk', what: 'milk', qty: [2, 4], pay: 300, title: 'Milk for the dairy cart' },
  { id: 'oq-wool', what: 'wool', qty: [2, 3], pay: 340, title: 'Wool for the weaver' },
  { id: 'oq-carp', what: 'carp', qty: [2, 4], pay: 260, title: 'Carp for the terrace supper' },
];

export function goodName(id) {
  return CROPS[id]?.name ?? GOODS[id]?.name ?? id;
}

function pickOrder(day, salt) {
  const pool = ORDER_POOL.filter((o) => (o.what === 'egg' ? day > 2 : true));
  const pick = pool[(day * 3 + salt * 7) % pool.length];
  const span = pick.qty[1] - pick.qty[0];
  const qty = pick.qty[0] + ((day + salt) % Math.max(1, span + 1));
  const due = Math.min(28, day + 4 + ((day + salt) % 3));
  return {
    id: `${pick.id}-d${day}-${salt}`,
    title: pick.title,
    what: pick.what,
    qty,
    reward: pick.pay + qty * 12,
    dueDay: due,
    delivered: false,
    missed: false,
  };
}

/** Fill the board up to three live orders, keeping the ones already taken. */
export function refillOrders(game) {
  const live = game.orders.filter((o) => !o.delivered && !o.missed);
  const need = 3 - live.length;
  for (let i = 0; i < need; i += 1) {
    const order = pickOrder(game.day, live.length + i + game.ledger.harvests);
    if (!game.orders.some((o) => o.id === order.id)) live.push(order);
  }
  game.orders = live;
}

export function stockOf(game, id) {
  return CROPS[id] ? (game.store[id] ?? 0) : (game.goods[id] ?? 0);
}

export function orderReward(game, order) {
  const festival = eventOn(game.day)?.kind === 'festival';
  return Math.round(order.reward * (festival ? 2 : 1));
}

export function deliver(game, orderId) {
  const order = game.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false, why: 'no such order' };
  if (order.delivered) return { ok: false, why: 'already delivered' };
  const stock = stockOf(game, order.what);
  if (stock < order.qty) return { ok: false, why: `${order.qty - stock} ${goodName(order.what)} short` };
  if (CROPS[order.what]) {
    game.store[order.what] = stock - order.qty;
    if (game.store[order.what] === 0) delete game.store[order.what];
  } else {
    game.goods[order.what] = stock - order.qty;
  }
  order.delivered = true;
  const paid = orderReward(game, order);
  earn(game, paid, order.id);
  addXp(game, 30);
  toast(game, `${order.title}: delivered for ${fmt(paid)}g`, 'sell');
  refillOrders(game);
  return { ok: true, paid };
}

/** Called at the top of every new day: anything past its due day is lost. */
export function ageOrders(game) {
  for (const order of game.orders) {
    if (!order.delivered && !order.missed && game.day > order.dueDay) {
      order.missed = true;
      toast(game, `${order.title} went undone (day ${order.dueDay})`, 'bad');
    }
  }
  game.orders = game.orders.filter((o) => !o.missed);
  refillOrders(game);
}

export function dueSoon(orders, day) {
  return orders
    .filter((o) => !o.delivered)
    .sort((a, b) => a.dueDay - b.dueDay)[0] ?? null;
}

export function orderProgressText(game, order) {
  return `${Math.min(stockOf(game, order.what), order.qty)}/${order.qty} ${goodName(order.what)}`;
}
