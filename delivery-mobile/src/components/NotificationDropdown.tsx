import React from 'react';
import { View, Text, Modal, Pressable, FlatList, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, Easing } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Bell, Truck, Clock, Briefcase, CheckCircle, AlertTriangle, X } from 'lucide-react-native';
import { formatDistanceToNow } from 'date-fns';
import { useNotificationStore, type AppNotification, type NotificationType } from '../stores/notificationStore';
import { useTheme } from '../theme';

interface NotificationDropdownProps {
  visible: boolean;
  onClose: () => void;
}

const TYPE_CONFIG: Record<NotificationType, { icon: React.ComponentType<{ size: number; color: string }>; colorKey: 'primary' | 'success' | 'warning' | 'error' }> = {
  routes_assigned: { icon: Truck, colorKey: 'primary' },
  routes_expiring: { icon: AlertTriangle, colorKey: 'warning' },
  job_action: { icon: Briefcase, colorKey: 'success' },
  jobs_available: { icon: Bell, colorKey: 'primary' },
};

export function NotificationDropdown({ visible, onClose }: NotificationDropdownProps) {
  const { colors, spacing, radius, typography, iconSize, shadow } = useTheme();
  const router = useRouter();
  const notifications = useNotificationStore((s) => s.notifications);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);

  const handleTap = (n: AppNotification) => {
    markRead(n.id);
    onClose();
    router.push(n.route as any);
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)} style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={SlideInDown.duration(200).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutDown.duration(150).easing(Easing.in(Easing.cubic))}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              maxHeight: '70%',
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.sheetHeader, { padding: spacing.xl, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
            <Text style={[typography.title, { color: colors.text }]}>Notifications</Text>
            <View style={[styles.headerActions, { gap: spacing.md }]}>
              {notifications.some((n) => !n.read) && (
                <Pressable
                  onPress={markAllRead}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Mark all as read"
                >
                  <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>Mark all read</Text>
                </Pressable>
              )}
              <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close notifications">
                <X size={iconSize.card} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          {notifications.length === 0 ? (
            <View style={[styles.empty, { padding: spacing.xxxl }]}>
              <Bell size={32} color={colors.textMuted} />
              <Text style={[typography.body, { color: colors.textMuted, marginTop: spacing.md, textAlign: 'center' }]}>
                No notifications yet
              </Text>
            </View>
          ) : (
            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const config = TYPE_CONFIG[item.type];
                const Icon = config.icon;
                const iconColor = colors[config.colorKey];
                const iconBg = colors[`${config.colorKey}Light` as keyof typeof colors] as string;
                const timeAgo = formatDistanceToNow(new Date(item.createdAt), { addSuffix: true });

                return (
                  <Pressable
                    onPress={() => handleTap(item)}
                    style={[
                      styles.notifRow,
                      {
                        paddingHorizontal: spacing.xl,
                        paddingVertical: spacing.md,
                        backgroundColor: item.read ? 'transparent' : colors.primaryLight,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                        gap: spacing.md,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.title}: ${item.message}`}
                  >
                    <View style={[styles.notifIcon, { backgroundColor: iconBg, borderRadius: radius.sm, width: 36, height: 36 }]}>
                      <Icon size={iconSize.inline} color={iconColor} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={[styles.notifTitleRow, { gap: spacing.sm }]}>
                        <Text style={[typography.bodyBold, { color: colors.text, flex: 1 }]} numberOfLines={1}>{item.title}</Text>
                        {!item.read && (
                          <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
                        )}
                      </View>
                      <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 1 }]} numberOfLines={2}>{item.message}</Text>
                      <Text style={[typography.caption, { color: colors.textMuted, marginTop: spacing.xs }]}>{timeAgo}</Text>
                    </View>
                  </Pressable>
                );
              }}
              showsVerticalScrollIndicator={false}
            />
          )}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { paddingBottom: 34 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center' },
  notifRow: { flexDirection: 'row', alignItems: 'flex-start' },
  notifIcon: { alignItems: 'center', justifyContent: 'center' },
  notifTitleRow: { flexDirection: 'row', alignItems: 'center' },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
});
