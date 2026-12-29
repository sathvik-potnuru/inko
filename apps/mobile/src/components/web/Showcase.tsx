/** The showcase page exists only on the website (Showcase.web.tsx). The installed app goes Home. */
import { Redirect } from "expo-router";

export function Showcase() {
  return <Redirect href="/" />;
}
