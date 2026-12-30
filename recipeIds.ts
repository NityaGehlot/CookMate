/** Recipes in CookMate's own file, from TheMealDB, such as "m52772". */
export const isLibraryId = (id: number | string) => /^m\d+$/.test(String(id));

/** Spoonacular ids are plain numbers. */
export const isSpoonacularId = (id: number | string) => /^\d+$/.test(String(id));

/** Recipes people upload get a random id with letters. */
export const isUploadedId = (id: number | string) => !isLibraryId(id) && !isSpoonacularId(id);
