import { type ReactNode } from 'react';
import Animated, { FadeInUp } from 'react-native-reanimated';

interface StaggeredItemProps {
  index: number;
  children: ReactNode;
}

const STAGGER_DELAY = 80;

export function StaggeredItem({ index, children }: StaggeredItemProps) {
  return (
    <Animated.View
      entering={FadeInUp.delay(index * STAGGER_DELAY).duration(400).springify().damping(18)}
    >
      {children}
    </Animated.View>
  );
}
