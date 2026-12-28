/** Spoonacular ids are numbers. Recipes people upload get a random id with letters. */
export const isUploadedId = (id: number | string) => !/^\d+$/.test(String(id));
