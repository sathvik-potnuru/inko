/** A post's photos: one fills the width, more can be swiped sideways. */
import { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { photoUri } from "../lib/photos";
import { colors, radius, space, themedStyles } from "../theme";

export function PostPhotos({ photos }: { photos: readonly string[] }) {
  const [width, setWidth] = useState(0);
  if (photos.length === 0) return null;
  const one = photos.length === 1;
  const w = one ? width : Math.min(width * 0.78, 420);
  const h = Math.min(w * (one ? 0.8 : 1.15), 460);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <ScrollView horizontal scrollEnabled={!one} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {photos.map((p, i) => (
            <Image key={p.slice(-40) + i} source={{ uri: photoUri(p) }} accessibilityLabel={`Photo ${i + 1} of ${photos.length}`} resizeMode="cover" style={[s.photo, { width: w, height: h }]} />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({ photo: { borderRadius: radius.md, backgroundColor: colors.cardRaised } }));
