/** Community as its own page, for the website's menu. In the app it's a view of Home. */
import { View } from "react-native";
import { CommunityFeed } from "../../components/CommunityFeed";
import { Screen } from "../../components/ui";

export default function Community() {
  return (
    <Screen title="Community">
      <View style={{ width: "100%", maxWidth: 720 }}>
        <CommunityFeed />
      </View>
    </Screen>
  );
}
