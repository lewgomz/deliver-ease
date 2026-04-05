import { Stack } from 'expo-router';

export default function ActiveLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="drive/[stopId]" />
      <Stack.Screen name="stop/[stopId]/arrived" />
      <Stack.Screen name="stop/[stopId]/scan" />
      <Stack.Screen name="stop/[stopId]/photo" />
      <Stack.Screen name="complete" />
    </Stack>
  );
}
