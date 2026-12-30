# CookMate

**Find your flavor, every time.** CookMate is a social recipe app: find something to cook, save it,
turn it into a grocery list, and share your own recipes with friends.

**Try it:** https://nityagehlot.github.io/CookMate/

## About this project

I built CookMate for my junior year high school CS class, Mobile Application Development. I've now
come back to it and started refining it: putting it on the web, fixing bugs, and improving the design.

## What you can do

- **Find recipes.** Search by name and filter by meal type, diet, prep time and servings, or start
  from a fresh pick on the home screen.
- **Get recommendations** based on the recipes you've favorited.
- **Save recipes** to your favorites, and look back at the ones you've viewed.
- **Swipe through a feed** of recipes, For You or just the cooks you follow.
- **Like, save, comment on and share** any recipe, or copy a link to it.
- **Build a grocery list** from a recipe's ingredients, add your own items, check them off, and find
  a store nearby.
- **Upload your own recipes** with a photo, and explore what other people have uploaded.
- **Connect with friends.** Add a profile picture, follow people, send recipes, and message anyone who follows you back.

## Built with

- [React Native](https://reactnative.dev) and [Expo](https://expo.dev), in TypeScript, for iOS,
  Android and the web
- [Firebase](https://firebase.google.com) for accounts, data and photos
- [TheMealDB](https://www.themealdb.com) for recipes and photos, saved in `data/recipes.json`
- [Spoonacular](https://spoonacular.com/food-api) for extra search results

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run web
```

Most recipes come from `data/recipes.json`. Extra search results come through a small server in `backend/` that keeps the Spoonacular key private. To run it or
put it online, see [docs/hosting.md](docs/hosting.md).

Every push to `main` publishes the web app through GitHub Actions
(`.github/workflows/deploy-pages.yml`).
