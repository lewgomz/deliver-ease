import { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { LogOut, Bell } from 'lucide-react-native';
import { useAuthStore } from '../stores/authStore';
import { useColors } from '../stores/themeStore';
import { useUnreadCount } from '../stores/notificationStore';
import { NotificationDropdown } from './NotificationDropdown';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

export function AppHeader() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const colors = useColors();
  const unreadCount = useUnreadCount();
  const [showNotifications, setShowNotifications] = useState(false);

  const initials = (user?.fullName ?? 'D')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <View style={[styles.header, { backgroundColor: colors.background }]}>
      <View>
        <Text style={[styles.greeting, { color: colors.textSecondary }]}>Good {getGreeting()}</Text>
        <Text style={[styles.name, { color: colors.text }]}>{user?.fullName ?? 'Driver'}</Text>
      </View>
      <View style={styles.headerRight}>
        <Pressable
          onPress={() => router.push('/(app)/settings')}
          style={[styles.avatar, { backgroundColor: colors.primary }]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Profile settings"
        >
          <Text style={styles.avatarText} accessibilityElementsHidden>{initials}</Text>
        </Pressable>
        <Pressable
          onPress={() => setShowNotifications(true)}
          style={styles.bellBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
        >
          <Bell size={20} color={colors.textSecondary} />
          {unreadCount > 0 && (
            <View style={[styles.badge, { backgroundColor: colors.error }]}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </Pressable>
        <Pressable onPress={logout} style={styles.logoutBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Sign out">
          <LogOut size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
      <NotificationDropdown
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  greeting: { fontSize: 13 },
  name: { fontSize: 22, fontWeight: '700', marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  bellBtn: { padding: 6, position: 'relative' },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  logoutBtn: { padding: 6 },
});
