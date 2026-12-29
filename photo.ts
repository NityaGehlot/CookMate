import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { showDialog } from './Dialog';

/** A recipe can hold about 1 MB in Firestore, so its photo has to stay well under that. */
const largestPhoto = 700_000;
/** Profile pictures load with every list of people, so they have to be tiny. */
const largestPicture = 60_000;

type Picked = { uri: string; width: number; height: number };

/**
 * Lets someone choose a photo and gets it ready to save. Gives nothing back if they
 * change their mind, or if it can't be used, after telling them why.
 */
export const choosePhoto = async (prepare: (photo: Picked) => Promise<string>, options?: ImagePicker.ImagePickerOptions) => {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showDialog({ title: 'CookMate needs your photos', message: "Allow photo access in your device's settings to add a picture." });
      return undefined;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.8, ...options });
    if (result.canceled || !result.assets.length) return undefined;
    return await prepare(result.assets[0]);
  } catch (error) {
    console.error('Picking a photo failed:', error);
    showDialog({ title: "Couldn't use that photo", message: 'Choose a JPG or PNG picture and try again.' });
    return undefined;
  }
};

const save = async (context: ReturnType<typeof ImageManipulator.manipulate>) => {
  const image = await context.renderAsync();
  const { base64 } = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  return base64 ? `data:image/jpeg;base64,${base64.replace(/^data:[^,]*,/, '')}` : '';
};

/**
 * Shrinks a photo until it's small enough to be saved inside the recipe itself.
 * That way sharing needs no Firebase Storage, which isn't part of the free plan.
 */
export const toRecipePhoto = async ({ uri, width, height }: Picked): Promise<string> => {
  for (const side of [900, 640, 400]) {
    const context = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > side) context.resize(width > height ? { width: side } : { height: side });
    const photo = await save(context);
    if (photo && photo.length <= largestPhoto) return photo;
  }
  throw new Error('The photo is still too large after shrinking it');
};

/** Cuts the middle square out of a photo and shrinks it, to save inside someone's profile. */
export const toProfilePicture = async ({ uri, width, height }: Picked): Promise<string> => {
  const square = Math.min(width, height);
  for (const side of [256, 160, 96]) {
    const context = ImageManipulator.manipulate(uri);
    context.crop({ originX: Math.floor((width - square) / 2), originY: Math.floor((height - square) / 2), width: square, height: square });
    if (square > side) context.resize({ width: side, height: side });
    const picture = await save(context);
    if (picture && picture.length <= largestPicture) return picture;
  }
  throw new Error('The picture is still too large after shrinking it');
};
