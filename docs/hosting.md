# CookMate's backend

CookMate's own recipes are in `data/recipes.json` and need no server. When a search finds few of them, the
app gets more through a small server in `backend/`. The server holds the Spoonacular key,
so the key is never in this repository or in the app. It only answers people signed in to
CookMate, allows each of them 100 recipe requests a day, and reuses searches and recipe details
for an hour to save quota.

## Put it online (free, no card)

1. At <https://spoonacular.com/food-api/console> create a **new** key. Old keys are still in this
   repository's history, so stop using them.
2. At <https://render.com> choose **New › Blueprint** and pick this repository. If Render doesn't
   find `render.yaml`, select the branch that has it.
3. When Render asks for `SPOONACULAR_API_KEY`, paste the new key, then click **Apply**.
4. Open the service's address. It should show `{"status":"ok","service":"cookmate-api"}`.
5. Put that address in `.env` as `EXPO_PUBLIC_API_URL` and push to main.

A free server sleeps after about 15 minutes without visitors and takes about a minute to wake up.

## Run it on your computer

```bash
cd backend && npm install && SPOONACULAR_API_KEY=your-key npm start
```

Then put `EXPO_PUBLIC_API_URL=http://localhost:8787` in `.env.local` and start the app.

## The Google keys

- **Firebase** (`firebase.ts`): meant to be public. The rules in `firestore.rules` protect the data; after changing
  them, paste them into the Firebase console (Firestore Database › Rules) and publish. Recipe photos
  are shrunk and saved inside each recipe, so Firebase Storage (a paid feature) isn't needed.
- **Google Maps**: no longer used. The app opens Google Maps instead of embedding a map, so delete the
  old key in Google Cloud Console › APIs & Services › Credentials.
