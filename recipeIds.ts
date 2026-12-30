/** Recipes in CookMate's own file, from TheMealDB, such as "m52772". */
export const isLibraryId = (id: number | string) => /^m\d+$/.test(String(id));

/** Recipes CookMate used to get from Spoonacular had plain numbers. They can't be opened any more. */
export const isRemovedId = (id: number | string) => /^\d+$/.test(String(id));

/** Recipes people upload get a random id with letters. */
export const isUploadedId = (id: number | string) => !isLibraryId(id) && !isRemovedId(id);
