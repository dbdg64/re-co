import type { Menu, OptionGroup } from '../types';

/**
 * DEMO DATA — not Re&Co's real menu.
 * Item names, category structure and EGP prices are representative, derived from
 * published Cairo café menus (SKY9: https://sky9eg.com/menu/ and Arabica Express
 * via https://www.egmenus.com/restaurant/arabica-express). Option price deltas
 * follow those menus' published additions. Product photos are licensed demo
 * images credited in ATTRIBUTION.md. Ratings and review counts are demo values,
 * not real customer reviews; production ratings come from a server aggregate.
 * Replace with the backend catalogue.
 */

const size: OptionGroup = {
  id: 'size',
  label: 'Size',
  required: true,
  multiple: false,
  choices: [
    { id: 'regular', label: 'Regular', priceDelta: 0 },
    { id: 'large', label: 'Large', priceDelta: 15 }
  ]
};

const milk: OptionGroup = {
  id: 'milk',
  label: 'Milk',
  required: false,
  multiple: false,
  choices: [
    { id: 'whole', label: 'Whole', priceDelta: 0 },
    { id: 'oat', label: 'Oat', priceDelta: 50 }
  ]
};

const extras: OptionGroup = {
  id: 'extras',
  label: 'Extras',
  required: false,
  multiple: true,
  choices: [
    { id: 'shot', label: 'Extra shot', priceDelta: 35 },
    { id: 'vanilla', label: 'Vanilla', priceDelta: 30 }
  ]
};

const ice: OptionGroup = {
  id: 'ice',
  label: 'Ice',
  required: false,
  multiple: false,
  choices: [
    { id: 'regular', label: 'Regular', priceDelta: 0 },
    { id: 'extra', label: 'Extra ice', priceDelta: 0 }
  ]
};

const img = (name: string) => `/images/${name}.jpg`;

export const sampleMenu: Menu = {
  categories: [
    { id: 'hot-coffee', name: 'Hot Coffee' },
    { id: 'iced-coffee', name: 'Iced Coffee' },
    { id: 'frappes', name: 'Frappés' },
    { id: 'tea-matcha', name: 'Tea & Matcha' },
    { id: 'fresh-juice', name: 'Fresh Juice' },
    { id: 'bakery', name: 'Bakery' },
    { id: 'desserts', name: 'Desserts' }
  ],
  products: [
    // Hot Coffee
    {
      id: 'espresso', categoryId: 'hot-coffee', name: 'Espresso',
      description: 'A short, intense pull with a clean finish', price: 70, rating: 4.7, reviewCount: 182, available: true,
      image: img('espresso'), options: [extras]
    },
    {
      id: 'cappuccino', categoryId: 'hot-coffee', name: 'Cappuccino',
      description: 'Espresso, steamed milk and a thick foam', price: 115, rating: 4.8, reviewCount: 264, available: true,
      image: img('cappuccino'), options: [size, milk, extras]
    },
    {
      id: 'latte', categoryId: 'hot-coffee', name: 'Latte',
      description: 'Espresso with silky steamed milk', price: 125, rating: 4.9, reviewCount: 318, available: true,
      image: img('latte'), options: [size, milk, extras]
    },
    {
      id: 'turkish-coffee', categoryId: 'hot-coffee', name: 'Turkish Coffee',
      description: 'Slow-brewed, rich and unfiltered', price: 60, rating: 4.5, reviewCount: 96, available: true,
      image: img('turkish-coffee'), options: []
    },

    // Iced Coffee
    {
      id: 'iced-latte', categoryId: 'iced-coffee', name: 'Iced Latte',
      description: 'Espresso, milk and ice', price: 135, rating: 4.8, reviewCount: 341, available: true,
      image: img('iced-latte'), options: [size, milk, extras]
    },
    {
      id: 'iced-americano', categoryId: 'iced-coffee', name: 'Iced Americano',
      description: 'Espresso and cold water over ice', price: 110, rating: 4.4, reviewCount: 127, available: true,
      image: img('iced-americano'), options: [extras]
    },
    {
      id: 'iced-spanish-latte', categoryId: 'iced-coffee', name: 'Iced Spanish Latte',
      description: 'Espresso, condensed milk and ice', price: 155, rating: 4.7, reviewCount: 203, available: true,
      image: img('iced-latte'), options: [size, milk]
    },
    {
      id: 'iced-mocha', categoryId: 'iced-coffee', name: 'Iced Mocha',
      description: 'Espresso, chocolate and chilled milk', price: 155, rating: 4.6, reviewCount: 158, available: true,
      image: img('iced-mocha'), options: [size, milk]
    },

    // Frappés
    {
      id: 'coffee-frappe', categoryId: 'frappes', name: 'Coffee Frappe',
      description: 'Blended coffee with ice and milk', price: 155, rating: 4.5, reviewCount: 211, available: true,
      image: img('frappe'), options: [extras]
    },
    {
      id: 'mocha-frappe', categoryId: 'frappes', name: 'Mocha Frappe',
      description: 'Blended coffee and chocolate', price: 165, rating: 4.6, reviewCount: 174, available: true,
      image: img('hot-chocolate'), options: []
    },
    {
      id: 'caramel-frappe', categoryId: 'frappes', name: 'Caramel Frappe',
      description: 'Blended coffee with caramel', price: 165, rating: 4.7, reviewCount: 196, available: true,
      image: img('frappe'), options: []
    },

    // Tea & Matcha
    {
      id: 'mint-tea', categoryId: 'tea-matcha', name: 'Mint Tea',
      description: 'Fresh mint steeped in hot water', price: 55, rating: 4.4, reviewCount: 88, available: true,
      image: img('mint-tea'), options: []
    },
    {
      id: 'hibiscus-tea', categoryId: 'tea-matcha', name: 'Hibiscus',
      description: 'Tart, deep red herbal infusion', price: 55, rating: 4.3, reviewCount: 62, available: true,
      image: img('mint-tea'), options: []
    },
    {
      id: 'hot-chocolate', categoryId: 'tea-matcha', name: 'Hot Chocolate',
      description: 'Rich cocoa steamed into milk', price: 125, rating: 4.8, reviewCount: 145, available: true,
      image: img('hot-chocolate'), options: []
    },
    {
      id: 'matcha-latte', categoryId: 'tea-matcha', name: 'Matcha Latte',
      description: 'Stone-ground matcha with steamed milk', price: 125, rating: 4.6, reviewCount: 119, available: true,
      image: img('matcha-latte'), options: [size, milk]
    },

    // Fresh Juice
    {
      id: 'orange-juice', categoryId: 'fresh-juice', name: 'Orange Juice',
      description: 'Freshly squeezed, no added sugar', price: 80, rating: 4.7, reviewCount: 231, available: true,
      image: img('orange-juice'), options: [ice]
    },
    {
      id: 'mango-juice', categoryId: 'fresh-juice', name: 'Mango Juice',
      description: 'Golden mango, blended fresh', price: 90, rating: 4.8, reviewCount: 198, available: true,
      image: img('mango-juice'), options: [ice]
    },
    {
      id: 'strawberry-juice', categoryId: 'fresh-juice', name: 'Strawberry Juice',
      description: 'Fresh strawberries blended cold', price: 90, rating: 4.6, reviewCount: 143, available: true,
      image: img('strawberry-juice'), options: [ice]
    },
    {
      id: 'lemon-mint', categoryId: 'fresh-juice', name: 'Lemon with Mint',
      description: 'Lemon, mint and cold water', price: 75, rating: 4.5, reviewCount: 107, available: true,
      image: img('lemonade'), options: [ice]
    },
    {
      id: 'guava-juice', categoryId: 'fresh-juice', name: 'Guava Juice',
      description: 'Fresh guava blended cold', price: 80, rating: 4.4, reviewCount: 76, available: true,
      image: img('mango-juice'), options: [ice]
    },

    // Bakery
    {
      id: 'croissant-plain', categoryId: 'bakery', name: 'Plain Croissant',
      description: 'Buttery, flaky and baked fresh', price: 85, rating: 4.7, reviewCount: 254, available: true,
      image: img('croissant'), options: []
    },
    {
      id: 'croissant-cheese', categoryId: 'bakery', name: 'Cheese Croissant',
      description: 'Flaky pastry with melted cheese', price: 100, rating: 4.8, reviewCount: 187, available: true,
      image: img('croissant'), options: []
    },
    {
      id: 'croissant-pistachio', categoryId: 'bakery', name: 'Pistachio Croissant',
      description: 'Filled with pistachio cream', price: 155, rating: 4.9, reviewCount: 92, available: false,
      image: img('croissant'), options: []
    },

    // Desserts
    {
      id: 'cheesecake', categoryId: 'desserts', name: 'Cheesecake',
      description: 'Creamy classic on a biscuit base', price: 125, rating: 4.8, reviewCount: 176, available: true,
      image: img('cheesecake'), options: []
    },
    {
      id: 'brownie', categoryId: 'desserts', name: 'Brownie',
      description: 'Dense chocolate brownie', price: 80, rating: 4.7, reviewCount: 133, available: true,
      image: img('brownie'), options: []
    }
  ]
};
