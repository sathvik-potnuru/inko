/** Choosing photos, PDFs and Word files. Photos are made smaller, which also removes where they were taken. */
import { getDocumentAsync } from "expo-document-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync, type ImagePickerAsset } from "expo-image-picker";
import { Platform } from "react-native";

/** Wide enough for a phone screen. */
export const FEED_WIDTH = 1080;
/** Small handwriting has to stay readable. */
export const PLAN_WIDTH = 2000;

/** A browser on a laptop has no camera button worth showing: it would only open the same file window. */
export const hasCamera = Platform.OS !== "web";

async function shrink({ uri, width, height }: Pick<ImagePickerAsset, "uri" | "width" | "height">, maxSide: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > maxSide) context.resize(width > height ? { width: maxSide } : { height: maxSide });
  const image = await context.renderAsync();
  return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 })).uri;
}

/** @returns the photos' addresses, or none if the person cancelled */
export async function pickPhotos(most: number, maxSide: number): Promise<string[]> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: most > 1, selectionLimit: most, quality: 1 });
  // Some phones and browsers ignore the limit.
  return Promise.all((picked.assets ?? []).slice(0, most).map((a) => shrink(a, maxSide)));
}

/** @returns the photo's address, null if the person cancelled, or "denied" if the camera isn't allowed */
export async function takePhoto(maxSide: number): Promise<string | null> {
  if (!(await requestCameraPermissionsAsync()).granted) return "denied";
  const [asset] = (await launchCameraAsync({ mediaTypes: ["images"], quality: 1 })).assets ?? [];
  return asset ? shrink(asset, maxSide) : null;
}

export interface PlanFile {
  uri: string;
  name: string;
  size?: number;
  mimeType?: string;
}

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Opens the file window. */
export async function pickPlanFile(): Promise<PlanFile | null> {
  const [file] = (await getDocumentAsync({ type: ["image/*", PDF, DOCX], copyToCacheDirectory: true })).assets ?? [];
  return file ?? null;
}

/** Makes a photo that was chosen or dropped as a file smaller, like one from the photo library. */
export async function shrinkPhoto(uri: string, maxSide: number): Promise<string> {
  const { width, height } = await ImageManipulator.manipulate(uri).renderAsync();
  return shrink({ uri, width, height }, maxSide);
}
