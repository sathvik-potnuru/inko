/** Photos of a post in a browser, which has no files. The picture itself is saved in the post. */
export async function keepPhoto(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Couldn't read the photo"));
    reader.readAsDataURL(blob);
  });
}

export const photoUri = (saved: string) => saved;

/** Nothing to do: a photo goes with its post. */
export function sweepPhotos(_used: readonly string[]): void {}
