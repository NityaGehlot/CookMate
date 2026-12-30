# CookMate's services

Recipes are in `data/recipes.json`, and everything else is in Firebase. The recipe server in `backend/`
(set up by `render.yaml`) used to fetch recipes from Spoonacular. The app no longer uses it.

## The Google keys

- **Firebase** (`firebase.ts`): meant to be public. The rules in `firestore.rules` protect the data; after changing
  them, paste them into the Firebase console (Firestore Database › Rules) and publish. Recipe photos
  are shrunk and saved inside each recipe, so Firebase Storage (a paid feature) isn't needed.
- **Google Maps**: no longer used. The app opens Google Maps instead of embedding a map, so delete the
  old key in Google Cloud Console › APIs & Services › Credentials.
