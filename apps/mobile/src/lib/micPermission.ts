/** Asks for the microphone ahead of time, without recording anything. */
import { requestRecordingPermissionsAsync } from "expo-audio";
import { Platform } from "react-native";

export async function askForMic(): Promise<boolean> {
  try {
    if (Platform.OS !== "web") return (await requestRecordingPermissionsAsync()).granted;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    return true;
  } catch {
    return false;
  }
}
