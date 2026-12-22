import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// A private, decorative creator mark; not an interactive control.
export function CreatorSignature() {
  const insets = useSafeAreaInsets();

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.mark, { top: insets.top + 8, right: insets.right + 4 }]}
    >
      <Svg width={14} height={16} viewBox="0 0 100 115" accessible={false}>
        <Path
          d="M50 105 L50 47 M50 47 L50 7 M45 15 L50 7 L55 15 M50 47 C28 47 23 36 23 24 L23 17 M18 25 L23 17 L28 25 M50 47 C72 47 77 36 77 24 L77 17 M72 25 L77 17 L82 25 M50 66 C36 68 28 80 39 89 C48 96 61 90 64 82 C67 72 56 64 47 71 C38 78 47 85 54 81 C59 77 52 74 49 77 M50 94 Q33 97 27 87 Q42 86 50 94 M50 99 Q64 88 73 92 Q65 102 50 99"
          fill="none"
          stroke="#403047"
          strokeWidth={3.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    position: 'absolute',
    zIndex: 1,
  },
});
