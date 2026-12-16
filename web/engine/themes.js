// Themes (R24): every THEME_LEVELS levels the game moves to a new world with its
// own look and level names. Pure data: the drawing and colors are in
// web/js/themes.js. Tile colors never change with the theme.

/** Levels per theme. */
export const THEME_LEVELS = 50;

/** Shape ids, for checking every theme names every board. */
export const BOARD_IDS = [
  'lagoon', 'tide-pool', 'starfish', 'twin-islands', 'turtle', 'seashell', 'sunset',
  'hibiscus', 'coconut', 'atoll', 'pineapple', 'palm-grove', 'big-lagoon', 'coral-reef',
];

export const THEMES = [
  {
    id: 'tropical',
    name: 'Tropical Island',
    welcome: 'Welcome to the island!',
    emoji: '🌴',
    adjectives: [
      'Sunny', 'Breezy', 'Sparkly', 'Coconut', 'Mango', 'Sandy', 'Golden', 'Hidden', 'Lazy',
      'Bright', 'Coral', 'Moonlit', 'Twinkly', 'Salty', 'Sleepy', 'Happy', 'Turquoise', 'Ripe',
      'Dreamy', 'Wavy', 'Bubbly', 'Starry', 'Shady', 'Cheery', 'Rosy', 'Lucky', 'Jolly', 'Zesty',
    ],
    boards: {
      lagoon: 'Lagoon', 'tide-pool': 'Tide Pool', starfish: 'Starfish', 'twin-islands': 'Twin Islands',
      turtle: 'Sea Turtle', seashell: 'Seashell', sunset: 'Sunset', hibiscus: 'Hibiscus', coconut: 'Coconut',
      atoll: 'Atoll', pineapple: 'Pineapple', 'palm-grove': 'Palm Grove', 'big-lagoon': 'Big Lagoon', 'coral-reef': 'Coral Reef',
    },
  },
  {
    id: 'arctic',
    name: 'Arctic',
    welcome: 'Welcome to the Arctic!',
    emoji: '❄️',
    adjectives: [
      'Frosty', 'Snowy', 'Icy', 'Chilly', 'Polar', 'Crisp', 'Wintry', 'Cozy', 'Silver', 'Misty',
      'Glittering', 'Starry', 'Fluffy', 'Northern', 'Sparkly', 'Glassy', 'Sleepy', 'Twinkly',
    ],
    boards: {
      lagoon: 'Ice Ring', 'tide-pool': 'Snowball', starfish: 'Snowflake', 'twin-islands': 'Ice Floes',
      turtle: 'Walrus', seashell: 'Glacier', sunset: 'Northern Lights', hibiscus: 'Frost Flower', coconut: 'Igloo',
      atoll: 'Frozen Lake', pineapple: 'Pine Tree', 'palm-grove': 'Pine Forest', 'big-lagoon': 'Ice Rink', 'coral-reef': 'Snowdrift',
    },
  },
  {
    id: 'space',
    name: 'Outer Space',
    welcome: 'Blast off into space!',
    emoji: '🚀',
    adjectives: [
      'Cosmic', 'Starry', 'Glowing', 'Lunar', 'Solar', 'Galactic', 'Distant', 'Shimmering', 'Zooming',
      'Floating', 'Stellar', 'Dreamy', 'Mysterious', 'Silver', 'Swirly', 'Twinkly', 'Orbiting', 'Far-Off',
    ],
    boards: {
      lagoon: 'Ring Planet', 'tide-pool': 'Moon', starfish: 'Shooting Star', 'twin-islands': 'Twin Moons',
      turtle: 'Space Station', seashell: 'Rocket', sunset: 'Eclipse', hibiscus: 'Supernova', coconut: 'Asteroid',
      atoll: 'Black Hole', pineapple: 'Comet', 'palm-grove': 'Star Cluster', 'big-lagoon': 'Galaxy', 'coral-reef': 'Nebula',
    },
  },
  {
    id: 'arcade',
    name: 'Retro Arcade',
    welcome: 'Insert coin: Retro Arcade!',
    emoji: '🕹️',
    adjectives: [
      'Pixel', 'Neon', 'Turbo', 'Super', 'Mega', 'Bonus', 'Retro', 'Glitchy', '8-Bit', 'Hyper',
      'Radical', 'Groovy', 'Electric', 'Lucky', 'Power', 'Funky', 'Blinking', 'Totally',
    ],
    boards: {
      lagoon: 'Ring Zone', 'tide-pool': 'Power Orb', starfish: 'Bonus Star', 'twin-islands': 'Two Player',
      turtle: 'Joystick', seashell: 'High Score', sunset: 'Synth Sunset', hibiscus: 'Power-Up', coconut: 'Coin',
      atoll: 'Donut Level', pineapple: 'Pixel Cherry', 'palm-grove': 'Maze', 'big-lagoon': 'Boss Stage', 'coral-reef': 'Glitch',
    },
  },
  {
    id: 'japan',
    name: 'Japanese Garden',
    welcome: 'Welcome to the Japanese garden!',
    emoji: '🌸',
    adjectives: [
      'Blossom', 'Peaceful', 'Misty', 'Gentle', 'Quiet', 'Moonlit', 'Spring', 'Mossy', 'Golden',
      'Rosy', 'Calm', 'Dewy', 'Morning', 'Breezy', 'Silken', 'Serene', 'Autumn', 'Sunlit',
    ],
    boards: {
      lagoon: 'Koi Pond', 'tide-pool': 'Stone Garden', starfish: 'Maple Leaf', 'twin-islands': 'Stepping Stones',
      turtle: 'Turtle Island', seashell: 'Mountain', sunset: 'Red Bridge', hibiscus: 'Cherry Blossom', coconut: 'Stone Lantern',
      atoll: 'Moon Gate', pineapple: 'Bonsai', 'palm-grove': 'Bamboo Grove', 'big-lagoon': 'Zen Garden', 'coral-reef': 'Moss Garden',
    },
  },
  {
    id: 'lantern',
    name: 'Lantern Festival',
    welcome: 'Welcome to the Lantern Festival!',
    emoji: '🏮',
    adjectives: [
      'Glowing', 'Golden', 'Lucky', 'Bright', 'Joyful', 'Jade', 'Crimson', 'Moonlit', 'Festive',
      'Sparkling', 'Happy', 'Shining', 'Silken', 'Radiant', 'Twinkling', 'Merry', 'Peony', 'Glittering',
    ],
    boards: {
      lagoon: 'Moon Pool', 'tide-pool': 'Full Moon', starfish: 'Firework', 'twin-islands': 'Twin Lanterns',
      turtle: 'Dragon Dance', seashell: 'Pagoda', sunset: 'Moon Bridge', hibiscus: 'Lotus', coconut: 'Red Lantern',
      atoll: 'Lantern Ring', pineapple: 'Plum Blossom', 'palm-grove': 'Lantern Street', 'big-lagoon': 'Festival Square', 'coral-reef': 'Paper Kite',
    },
  },
  {
    id: 'oldtown',
    name: 'European Old Town',
    welcome: 'Welcome to the old town!',
    emoji: '🏰',
    adjectives: [
      'Cobbled', 'Sunny', 'Cozy', 'Quaint', 'Merry', 'Charming', 'Painted', 'Market', 'Golden',
      'Hilltop', 'Little', 'Busy', 'Rosy', 'Morning', 'Sleepy', 'Lively', 'Ancient', 'Starlit',
    ],
    boards: {
      lagoon: 'Fountain', 'tide-pool': 'Town Square', starfish: 'Windmill', 'twin-islands': 'Two Bridges',
      turtle: 'Castle', seashell: 'Rooftops', sunset: 'Clock Tower', hibiscus: 'Flower Market', coconut: 'Bakery',
      atoll: 'Plaza', pineapple: 'Bell Tower', 'palm-grove': 'Old Lanes', 'big-lagoon': 'Grand Square', 'coral-reef': 'Cobblestones',
    },
  },
  {
    id: 'west',
    name: 'Wild West',
    welcome: 'Howdy! Welcome to the Wild West!',
    emoji: '🌵',
    adjectives: [
      'Dusty', 'Sunny', 'Rusty', 'Desert', 'Wild', 'Golden', 'Sandy', 'Prickly', 'Rocky', 'Windy',
      'Howling', 'Lucky', 'Breezy', 'Painted', 'Canyon', 'Lonesome', 'Rambling', 'Copper',
    ],
    boards: {
      lagoon: 'Watering Hole', 'tide-pool': 'Tumbleweed', starfish: 'Sheriff Badge', 'twin-islands': 'Twin Mesas',
      turtle: 'Desert Tortoise', seashell: 'Canyon', sunset: 'Sundown', hibiscus: 'Cactus Flower', coconut: 'Wagon Wheel',
      atoll: 'Corral', pineapple: 'Saguaro', 'palm-grove': 'Cactus Patch', 'big-lagoon': 'Prairie', 'coral-reef': 'Badlands',
    },
  },
  {
    id: 'city',
    name: 'City Skyline',
    welcome: 'Welcome to the big city!',
    emoji: '🌆',
    adjectives: [
      'Neon', 'Bustling', 'Midnight', 'Glittering', 'Electric', 'Rainy', 'Rooftop', 'Shiny', 'Busy',
      'Starlit', 'Glowing', 'Uptown', 'Lively', 'Silver', 'Twinkling', 'Breezy', 'Golden', 'Late-Night',
    ],
    boards: {
      lagoon: 'Roundabout', 'tide-pool': 'City Park', starfish: 'Crossroads', 'twin-islands': 'Ferry Docks',
      turtle: 'Taxi', seashell: 'Skyscraper', sunset: 'Skyline', hibiscus: 'Rooftop Garden', coconut: 'Water Tower',
      atoll: 'Stadium', pineapple: 'High-Rise', 'palm-grove': 'Avenue', 'big-lagoon': 'Downtown', 'coral-reef': 'Back Streets',
    },
  },
  {
    id: 'ocean',
    name: 'Under the Sea',
    welcome: 'Dive in: under the sea!',
    emoji: '🐠',
    adjectives: [
      'Bubbly', 'Deep', 'Shimmering', 'Wavy', 'Glowing', 'Sunken', 'Salty', 'Swirly', 'Hidden',
      'Sparkly', 'Drifting', 'Sleepy', 'Pearly', 'Gentle', 'Splashy', 'Twinkly', 'Secret', 'Rainbow',
    ],
    boards: {
      lagoon: 'Pearl Ring', 'tide-pool': 'Bubble', starfish: 'Sea Star', 'twin-islands': 'Twin Reefs',
      turtle: 'Sea Turtle', seashell: 'Clam Shell', sunset: 'Sunbeams', hibiscus: 'Anemone', coconut: 'Treasure Chest',
      atoll: 'Coral Atoll', pineapple: 'Pufferfish', 'palm-grove': 'Kelp Forest', 'big-lagoon': 'Deep Blue', 'coral-reef': 'Coral Reef',
    },
  },
];

/** The theme index for level n (themes repeat after the last one). */
export function themeIndex(n) {
  return Math.floor((Math.max(1, n) - 1) / THEME_LEVELS) % THEMES.length;
}

/** The theme for level n. */
export function themeFor(n) {
  return THEMES[themeIndex(n)];
}

/** First and last level of the THEME_LEVELS-long run that level n is in. */
export function themeRange(n) {
  const from = Math.floor((Math.max(1, n) - 1) / THEME_LEVELS) * THEME_LEVELS + 1;
  return { from, to: from + THEME_LEVELS - 1 };
}
