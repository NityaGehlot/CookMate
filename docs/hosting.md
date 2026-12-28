# CookMate's backend

The app gets recipes through a small server in `backend/`. The server holds the Spoonacular key,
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

- **Google Maps** (`GroceryMapScreen.tsx`): the browser needs this key, so it can't be hidden.
  In Google Cloud Console › APIs & Services › Credentials, set its website restriction to
  `https://nityagehlot.github.io/*` and `http://localhost:8081/*`.
- **Firebase** (`firebase.ts`): meant to be public. Firestore and Storage rules protect the data.
