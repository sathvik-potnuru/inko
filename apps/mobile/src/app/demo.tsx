/** The link to the demo. By the time this shows, lib/demo.ts has filled the store, so it only opens Home. */
import { Redirect } from "expo-router";

export default function Demo() {
  return <Redirect href="/" />;
}
