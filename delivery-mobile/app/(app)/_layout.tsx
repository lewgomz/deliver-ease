import { View } from 'react-native';
import { Tabs, useSegments } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LayoutDashboard, Compass, Truck } from 'lucide-react-native';
import { AppHeader } from '../../src/components/AppHeader';
import { useColors } from '../../src/stores/themeStore';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';

export default function AppLayout() {
  const segments = useSegments();
  const colors = useColors();

  const isDetailScreen = segments.length > 2 || segments.includes('settings') || segments.includes('earnings') || segments.includes('completed');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {!isDetailScreen && (
        <SafeAreaView edges={['top']} style={{ backgroundColor: colors.background }}>
          <AppHeader />
        </SafeAreaView>
      )}
      <ErrorBoundary level="tab">
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: {
            backgroundColor: colors.tabBarBg,
            borderTopWidth: 0,
            height: 76,
            paddingBottom: 12,
            paddingTop: 10,
            shadowColor: colors.shadow,
            shadowOpacity: colors.cardShadowOpacity,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: -4 },
            elevation: 8,
          },
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '500',
            marginTop: 2,
          },
          tabBarIconStyle: {
            marginBottom: -2,
          },
          animation: 'fade',
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Dashboard',
            tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={22} />,
          }}
        />
        <Tabs.Screen
          name="jobs"
          options={{
            title: 'Find Jobs',
            tabBarIcon: ({ color }) => <Compass color={color} size={22} />,
          }}
        />
        <Tabs.Screen
          name="queue"
          options={{
            title: 'My Routes',
            tabBarIcon: ({ color }) => <Truck color={color} size={22} />,
          }}
        />
        <Tabs.Screen
          name="completed"
          options={{ href: null }}
        />
        <Tabs.Screen
          name="settings"
          options={{ href: null }}
        />
        <Tabs.Screen
          name="earnings"
          options={{ href: null }}
        />
      </Tabs>
      </ErrorBoundary>
    </View>
  );
}
