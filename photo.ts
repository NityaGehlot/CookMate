import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** A recipe can hold about 1 MB in Firestore, so its photo has to stay well under that. */
const largestPhoto = 700_000;

/**
 * Shrinks a photo until it's small enough to be saved inside the recipe itself.
 * That way sharing needs no Firebase Storage, which isn't part of the free plan.
 */
export const toRecipePhoto = async (uri: string, width: number, height: number): Promise<string> => {
  for (const side of [900, 640, 400]) {
    const context = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > side) context.resize(width > height ? { width: side } : { height: side });
    const image = await context.renderAsync();
    const { base64 } = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    const photo = `data:image/jpeg;base64,${base64?.replace(/^data:[^,]*,/, '')}`;
    if (base64 && photo.length <= largestPhoto) return photo;
  }
  throw new Error('The photo is still too large after shrinking it');
};
