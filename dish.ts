import { colors } from './theme';

/** Food pictures for recipes without a photo. The first match in a recipe's name wins, so dishes come before ingredients. */
const pictures: [RegExp, string][] = [
  [/pancake|waffle|crepe/, '🥞'], [/pizza/, '🍕'], [/burger|slider/, '🍔'], [/taco/, '🌮'], [/burrito|wrap|quesadilla/, '🌯'],
  [/sandwich|panini/, '🥪'], [/spaghetti|pasta|lasagn|penne|macaroni|mac (and|&|n)/, '🍝'], [/ramen|noodle|pho\b|udon/, '🍜'],
  [/sushi/, '🍣'], [/dumpling|momo|gyoza/, '🥟'], [/curry|masala|tikka|paneer|\bdal\b/, '🍛'], [/\bpies?\b|\btarts?\b/, '🥧'],
  [/cheesecake|cake|brownie/, '🍰'], [/cupcake|muffin/, '🧁'], [/cookie|biscuit/, '🍪'], [/do(ugh)?nut/, '🍩'], [/ice cream|gelato|sundae/, '🍨'],
  [/smoothie|juice|shake/, '🥤'], [/coffee|latte/, '☕'], [/\btea\b|matcha/, '🍵'], [/salad/, '🥗'], [/soup|stew|chili|broth/, '🍲'],
  [/fries/, '🍟'], [/popcorn/, '🍿'], [/pretzel/, '🥨'], [/croissant/, '🥐'], [/bagel/, '🥯'], [/bread|toast|loaf|roti|naan/, '🍞'],
  [/chocolate/, '🍫'], [/shrimp|prawn/, '🍤'], [/fish|salmon|tuna|cod\b/, '🐟'], [/chicken|turkey|wings/, '🍗'], [/bacon/, '🥓'],
  [/beef|steak|lamb|pork/, '🥩'], [/eggplant/, '🍆'], [/eggs?\b|omelet/, '🍳'], [/rice|biryani|pilaf|risotto/, '🍚'], [/cheese/, '🧀'],
  [/banana/, '🍌'], [/pineapple/, '🍍'], [/apple/, '🍎'], [/strawberr/, '🍓'], [/blueberr|\bberr/, '🫐'], [/orange/, '🍊'],
  [/lemon|lime/, '🍋'], [/mango/, '🥭'], [/peach/, '🍑'], [/watermelon/, '🍉'], [/grape/, '🍇'], [/avocado|guacamole/, '🥑'],
  [/tomato|salsa/, '🍅'], [/potato/, '🥔'], [/carrot/, '🥕'], [/corn\b/, '🌽'], [/broccoli/, '🥦'], [/mushroom/, '🍄'], [/pepper/, '🫑'],
];

export const dishPicture = (title: string) => pictures.find(([words]) => words.test(title.toLowerCase()))?.[1] ?? '🍽️';

/** Each recipe keeps the same tablecloth everywhere it shows up. */
const cloths = [colors.wine, colors.flame, colors.leaf];
export const clothColor = (title: string) => cloths[[...title].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % cloths.length];
