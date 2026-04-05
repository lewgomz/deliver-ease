import { type PropsWithChildren } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

interface FadeInViewProps {
  delay?: number;
  duration?: number;
  style?: ViewStyle | ViewStyle[];
}

export function FadeInView({
  children,
  delay = 0,
  duration = 400,
  style,
}: PropsWithChildren<FadeInViewProps>) {
  return (
    <Animated.View
      entering={FadeInUp.delay(delay).duration(duration).springify().damping(18)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}
