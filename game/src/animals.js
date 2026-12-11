// Three kinds of livestock, each a second loop beside the plots: a purchase price, feed
// every night, and a product that arrives on its own schedule. The animal board prints
// purchase cost, feed per night and coins per night so the payback is legible.

export const ANIMALS = {
  hen: {
    id: 'hen', name: 'Mist hen', kind: 'birds',
    price: 130, feed: 1, product: 'egg', perDay: 30, every: 1, xp: 8,
    blurb: 'One egg every morning. Cheap to start, thin margin.',
    body: '#f3e3c2', accent: '#c8573c',
  },
  buffalo: {
    id: 'buffalo', name: 'Water buffalo', kind: 'pen',
    price: 480, feed: 2, product: 'milk', perDay: 95, every: 1, xp: 16,
    blurb: 'Two feed a night, one milk jar every morning. The best daily payer.',
    body: '#4b4a52', accent: '#e8dcc6',
  },
  goat: {
    id: 'goat', name: 'Mist goat', kind: 'shed',
    price: 310, feed: 1, product: 'wool', perDay: 125, every: 2, xp: 14,
    blurb: 'One feed a night, a fleece every second morning.',
    body: '#e6ddcb', accent: '#8a6f52',
  },
};

export const ANIMAL_ORDER = ['hen', 'buffalo', 'goat'];

/** Coins a night after feed, per animal. */
export function netPerDay(animal, feedPrice = 15) {
  return Math.round((animal.perDay / animal.every - animal.feed * feedPrice) * 10) / 10;
}

export function paybackDays(animal, feedPrice = 15) {
  const net = netPerDay(animal, feedPrice);
  return net > 0 ? Math.ceil(animal.price / net) : null;
}

export function totalAnimals(animals) {
  return (animals.hen ?? 0) + (animals.buffalo ?? 0) + (animals.goat ?? 0);
}
