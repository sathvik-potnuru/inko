/** Opens a finished recording so it can be uploaded. In a browser it's a blob: link. */
export async function readClip(uri: string): Promise<Blob> {
  return (await fetch(uri)).blob();
}
