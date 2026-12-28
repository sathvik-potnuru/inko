/** A post's photos: one fills the width, more can be swiped sideways. */
import { useEffect, useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { photoUri } from "../lib/photos";
import { loadPhoto } from "../lib/posts";
import { supabase } from "../lib/supabase";
import { colors, radius, space, themedStyles } from "../theme";

/** Photos of someone's post in a space. One that can't be opened is left out. */
export function SharedPhotos({ names }: { names: readonly string[] }) {
  const [photos, setPhotos] = useState<(string | null)[]>([]);
  const key = names.join();
  useEffect(() => {
    let here = true;
    void Promise.all(key.split(",").map((name) => loadPhoto(supabase!, name).catch(() => null))).then((all) => here && setPhotos(all));
    return () => {
      here = false;
    };
  }, [key]);
  return <Photos uris={photos.filter((p) => p !== null)} />;
}

export const PostPhotos = ({ photos }: { photos: readonly string[] }) => <Photos uris={photos.map(photoUri)} />;

function Photos({ uris: photos }: { uris: readonly string[] }) {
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
            <Image key={p.slice(-40) + i} source={{ uri: p }} accessibilityLabel={`Photo ${i + 1} of ${photos.length}`} resizeMode="cover" style={[s.photo, { width: w, height: h }]} />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({ photo: { borderRadius: radius.md, backgroundColor: colors.cardRaised } }));
