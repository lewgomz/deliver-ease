import { StyleSheet, View, Text, Pressable, Image, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Camera, CheckCircle, SkipForward, RefreshCw } from 'lucide-react-native';
import { useActiveJobStore } from '@/stores/activeJobStore';
import { useTheme } from '../../../../src/theme';
import { ConfirmationSheet } from '@/components/ConfirmationSheet';
import { stopsApi } from '@/api/stops.api';
import { getErrorMessage } from '@/utils/errorHandler';
import { showSuccessToast, showErrorToast } from '@/utils/toast';

export default function PhotoScreen() {
  const { stopId } = useLocalSearchParams<{ stopId: string }>();
  const router = useRouter();
  const { markStopCompleted, stops } = useActiveJobStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [showSkipSheet, setShowSkipSheet] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  const { colors } = useTheme();
  const stop = stops.find((s) => s.id === stopId);

  const { mutate: uploadPhoto, isPending: isUploading } = useMutation({
    mutationFn: async (uri: string) => {
      const formData = new FormData();
      formData.append('photo', {
        uri,
        type: 'image/jpeg',
        name: `stop_${stopId}_photo.jpg`,
      } as unknown as Blob);
      return stopsApi.uploadPhoto(stopId, formData);
    },
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Ensure arrived, then force-complete (auto-marks unscanned packages as delivered)
      try { await stopsApi.arrive(stopId); } catch { /* already arrived */ }
      try { await stopsApi.complete(stopId, true); } catch { /* already completed */ }
      showSuccessToast('Delivered', 'Moving to next stop');
      markStopCompleted(stopId);
      router.replace('/active');
    },
    onError: (err) => {
      setUploadError(getErrorMessage(err));
    },
  });

  async function takePicture() {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, skipProcessing: true });
      if (photo) {
        setPhotoUri(photo.uri);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {
      showErrorToast('Camera Error', 'Could not take photo. Try again or skip.');
    }
  }

  async function skipPhoto() {
    try { await stopsApi.arrive(stopId); } catch { /* already arrived */ }
    try { await stopsApi.complete(stopId, true); } catch { /* already completed */ }
    markStopCompleted(stopId);
    router.replace('/active');
  }

  if (!permission) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.safeLight, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.permissionBody}>
          <View style={[styles.permissionIconWrap, { backgroundColor: colors.primaryLight }]}>
            <Camera size={32} color={colors.primary} />
          </View>
          <Text style={[styles.permissionTitle, { color: colors.text }]}>Camera Access Required</Text>
          <Text style={[styles.permissionSubtitle, { color: colors.textSecondary }]}>
            Camera access is needed to take a delivery confirmation photo.
          </Text>
          <Pressable onPress={requestPermission} style={[styles.permissionBtn, { backgroundColor: colors.primary }]} accessibilityRole="button" accessibilityLabel="Allow camera access">
            <Text style={[styles.permissionBtnText, { color: colors.onPrimary }]}>Allow Camera</Text>
          </Pressable>
          <Pressable onPress={() => setShowSkipSheet(true)} style={styles.skipTextBtn} accessibilityRole="button" accessibilityLabel="Skip delivery photo">
            <Text style={[styles.skipTextBtnText, { color: colors.textMuted }]}>Skip Photo</Text>
          </Pressable>
        </View>
        <ConfirmationSheet
          visible={showSkipSheet}
          title="Skip delivery photo?"
          description="Without a photo, this delivery may be disputed if the customer claims non-delivery."
          confirmLabel="Skip Photo"
          confirmVariant="destructive"
          onConfirm={() => { setShowSkipSheet(false); skipPhoto(); }}
          onCancel={() => setShowSkipSheet(false)}
        />
      </SafeAreaView>
    );
  }

  // Photo review
  if (photoUri) {
    return (
      <View style={styles.root}>
        <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFillObject} resizeMode="contain" />

        {/* Dark overlay footer */}
        <SafeAreaView style={styles.reviewOverlay} edges={['bottom']}>
          <View style={styles.reviewFooter}>
            {uploadError ? (
              <View style={[styles.errorBanner, { backgroundColor: colors.errorLight }]}>
                <Text style={[styles.errorText, { color: colors.error }]}>{uploadError}</Text>
              </View>
            ) : null}

            <View style={styles.reviewLabel}>
              <Text style={styles.reviewLabelText}>Delivery photo</Text>
              <Text style={styles.reviewLabelSub}>{stop?.address}</Text>
            </View>

            <View style={styles.reviewBtns}>
              <Pressable
                onPress={() => setPhotoUri(null)}
                disabled={isUploading}
                style={styles.retakeBtn}
                accessibilityRole="button"
                accessibilityLabel="Retake photo"
              >
                <RefreshCw size={16} color="#fff" />
                <Text style={styles.retakeBtnText}>Retake</Text>
              </Pressable>
              <Pressable
                onPress={() => uploadPhoto(photoUri)}
                disabled={isUploading}
                style={[styles.usePhotoBtn, { backgroundColor: colors.success }, isUploading && { backgroundColor: colors.successAccent }]}
                accessibilityRole="button"
                accessibilityLabel={isUploading ? 'Uploading photo' : 'Confirm and use this photo'}
              >
                {isUploading ? (
                  <ActivityIndicator size="small" color={colors.onSuccess} />
                ) : (
                  <CheckCircle size={18} color={colors.onSuccess} />
                )}
                <Text style={[styles.usePhotoBtnText, { color: colors.onSuccess }]}>
                  {isUploading ? 'Uploading...' : 'Use Photo'}
                </Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFillObject} facing="back" />

      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        {/* Top label */}
        <View style={styles.topHud}>
          <Text style={styles.hudTitle}>Delivery Photo</Text>
          <Text style={styles.hudSubtitle} numberOfLines={1}>
            {stop?.address ?? 'Confirm delivery with a photo'}
          </Text>
        </View>

        {/* Shutter area */}
        <View style={styles.shutterArea}>
          <Pressable onPress={takePicture} style={[styles.shutterBtn, { backgroundColor: colors.surface, shadowColor: colors.shadow, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }]} accessibilityRole="button" accessibilityLabel="Take delivery photo">
            <Camera size={32} color={colors.text} />
          </Pressable>
          <Pressable onPress={() => setShowSkipSheet(true)} style={styles.skipBtn} accessibilityRole="button" accessibilityLabel="Skip delivery photo">
            <SkipForward size={14} color="rgba(255,255,255,0.7)" />
            <Text style={styles.skipBtnText}>Skip Photo</Text>
          </Pressable>
        </View>
      </SafeAreaView>
      <ConfirmationSheet
        visible={showSkipSheet}
        title="Skip delivery photo?"
        description="Without a photo, this delivery may be disputed if the customer claims non-delivery."
        confirmLabel="Skip Photo"
        confirmVariant="destructive"
        onConfirm={() => { setShowSkipSheet(false); skipPhoto(); }}
        onCancel={() => setShowSkipSheet(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  safeLight: { flex: 1 },
  permissionBody: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32, gap: 14 },
  permissionIconWrap: {
    width: 72, height: 72, borderRadius: 36,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  permissionTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center' },
  permissionSubtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  permissionBtn: {
    borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14,
  },
  permissionBtnText: { fontSize: 16, fontWeight: '700' },
  skipTextBtn: { paddingVertical: 10 },
  skipTextBtnText: { fontSize: 14 },
  reviewOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  reviewFooter: {
    backgroundColor: 'rgba(15,23,42,0.9)', padding: 20, gap: 14,
  },
  errorBanner: { borderRadius: 12, padding: 12 },
  errorText: { fontSize: 13 },
  reviewLabel: { gap: 3 },
  reviewLabelText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  reviewLabelSub: { color: 'rgba(255,255,255,0.55)', fontSize: 12 },
  reviewBtns: { flexDirection: 'row', gap: 12 },
  retakeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)', borderRadius: 14, height: 50,
  },
  retakeBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  usePhotoBtn: {
    flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, height: 50,
  },
  usePhotoBtnLoading: {},
  usePhotoBtnText: { fontSize: 15, fontWeight: '700' },
  overlay: { flex: 1, justifyContent: 'space-between' },
  topHud: {
    margin: 16, backgroundColor: 'rgba(15,23,42,0.75)', borderRadius: 16, padding: 14, gap: 4,
  },
  hudTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  hudSubtitle: { color: 'rgba(255,255,255,0.6)', fontSize: 13 },
  shutterArea: { alignItems: 'center', paddingBottom: 40, gap: 20 },
  shutterBtn: {
    width: 76, height: 76, borderRadius: 38,
    alignItems: 'center', justifyContent: 'center',
  },
  skipBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 16,
  },
  skipBtnText: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
});
