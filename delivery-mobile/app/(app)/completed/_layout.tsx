import { Stack } from 'expo-router';

export default function CompletedLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
