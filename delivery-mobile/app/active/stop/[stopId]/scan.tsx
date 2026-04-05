import { StyleSheet, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, useCallback } from 'react';
import * as Haptics from 'expo-haptics';
import { CheckCircle, Package, ScanLine } from 'lucide-react-native';
import { useActiveJobStore } from '@/stores/activeJobStore';
import { useTheme } from '../../../../src/theme';
import { useStopPackages } from '@/hooks/useStopPackages';
import { packagesApi } from '@/api/packages.api';
import { stopsApi } from '@/api/stops.api';
import { getErrorMessage } from '@/utils/errorHandler';
import { showSuccessToast } from '@/utils/toast';
import type { PackageDto } from 'delivery-shared';
import { PackageStatus } from 'delivery-shared';

export default function ScanScreen() {
  const { stopId } = useLocalSearchParams<{ stopId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { stops, packages, updatePackage, setFlowStep } = useActiveJobStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanError, setScanError] = useState('');
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const scanCooldownRef = useRef(false);

  const { colors, radius } = useTheme();
  const stop = stops.find((s) => s.id === stopId);
  const { data: remotePackages, isLoading } = useStopPackages(stopId);

  const storePackages = packages[stopId];
  const stopPackages: PackageDto[] =
    storePackages && storePackages.length > 0 ? storePackages : (remotePackages ?? []);

  const scannedCount = stopPackages.filter((p) => p.status !== PackageStatus.PENDING).length;
  const totalCount = stopPackages.length;
  const allScanned = totalCount > 0 && scannedCount === totalCount;
  const progress = totalCount > 0 ? scannedCount / totalCount : 0;

  const { mutate: scanBarcode } = useMutation({
    mutationFn: (barcode: string) => packagesApi.scanByBarcode(barcode, stopId),
    onSuccess: (pkg) => {
      updatePackage(pkg);
      queryClient.invalidateQueries({ queryKey: ['stops', stopId, 'packages'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setScanError('');
    },
    onError: (err) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setScanError(getErrorMessage(err));
      scanCooldownRef.current = false;
    },
  });

  const { mutate: completeStop, isPending: isCompleting } = useMutation({
    mutationFn: () => stopsApi.complete(stopId),
    onSuccess: () => {
      setFlowStep('photo');
      showSuccessToast('Scanning Complete', 'Take a delivery photo');
      router.push(`/active/stop/${stopId}/photo`);
    },
    onError: (err) => {
      setScanError(getErrorMessage(err));
    },
  });

  const handleBarCodeScanned = useCallback(
    ({ data }: { data: string }) => {
      if (scanCooldownRef.current || data === lastScanned) return;
      scanCooldownRef.current = true;
      setLastScanned(data);
      setScanError('');
      scanBarcode(data);
      setTimeout(() => {
        scanCooldownRef.current = false;
      }, 2000);
    },
    [lastScanned, scanBarcode],
  );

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
            <ScanLine size={32} color={colors.primary} />
          </View>
          <Text style={[styles.permissionTitle, { color: colors.text }]}>Camera Access Required</Text>
          <Text style={[styles.permissionSubtitle, { color: colors.textSecondary }]}>
            Camera access is needed to scan package barcodes.
          </Text>
          <Pressable onPress={requestPermission} style={[styles.permissionBtn, { backgroundColor: colors.primary }]} accessibilityRole="button" accessibilityLabel="Allow camera access for barcode scanning">
            <Text style={styles.permissionBtnText}>Allow Camera</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      {/* Camera */}
      {!allScanned && (
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          onBarcodeScanned={handleBarCodeScanned}
          barcodeScannerSettings={{
            barcodeTypes: ['qr', 'code128', 'code39', 'ean13', 'ean8', 'upc_a', 'upc_e'],
          }}
        >
          {/* Scan frame */}
          <View style={styles.frameOverlay} accessibilityLabel="Point camera at package barcode to scan">
            <View style={styles.scanFrame} />
            <Text style={styles.scanHint}>Point at barcode to scan</Text>
          </View>
        </CameraView>
      )}

      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        {/* Top HUD */}
        <View style={styles.hud}>
          <View style={styles.hudRow}>
            <Text style={styles.hudTitle}>{stop?.recipientName ?? 'Scan Packages'}</Text>
            <View style={styles.hudBadge} accessibilityLabel={`${scannedCount} of ${totalCount} packages scanned`}>
              <Text style={styles.hudBadgeText}>{scannedCount}/{totalCount}</Text>
            </View>
          </View>
          {/* Progress bar */}
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` as any, backgroundColor: colors.successAccent }]} />
          </View>
        </View>

        {/* Bottom panel */}
        <View style={[styles.bottomPanel, { backgroundColor: colors.surface }]}>
          {scanError ? (
            <View style={[styles.errorBanner, { backgroundColor: colors.errorLight }]}>
              <Text style={[styles.errorText, { color: colors.error }]}>{scanError}</Text>
            </View>
          ) : null}

          {/* Package list */}
          {isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginBottom: 12 }} />
          ) : (
            <View style={styles.packageList}>
              {stopPackages.map((pkg) => (
                <View key={pkg.id} style={styles.packageRow}>
                  {pkg.status !== PackageStatus.PENDING ? (
                    <CheckCircle size={16} color={colors.successAccent} />
                  ) : (
                    <Package size={16} color={colors.textMuted} />
                  )}
                  <Text
                    style={[
                      styles.packageBarcode, { color: colors.textSecondary },
                      pkg.status !== PackageStatus.PENDING && [styles.packageBarcodeScanned, { color: colors.successAccent }],
                    ]}
                    numberOfLines={1}
                  >
                    {pkg.barcode}
                  </Text>
                  {pkg.status !== PackageStatus.PENDING && (
                    <View style={[styles.scannedBadge, { backgroundColor: colors.successLight }]}>
                      <Text style={[styles.scannedBadgeText, { color: colors.success }]}>✓</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}

          {allScanned && (
            <Pressable
              onPress={() => completeStop()}
              disabled={isCompleting}
              style={[styles.continueBtn, { backgroundColor: colors.success, shadowColor: colors.success }, isCompleting && { backgroundColor: colors.textSecondary, shadowOpacity: 0 }]}
            >
              <CheckCircle size={18} color={colors.surface} />
              <Text style={styles.continueBtnText}>
                {isCompleting ? 'Completing...' : 'All Scanned — Continue'}
              </Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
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
  permissionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  frameOverlay: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16,
  },
  scanFrame: {
    width: 230, height: 230,
    borderWidth: 2.5, borderColor: '#fff', borderRadius: 20,
  },
  scanHint: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '600' },
  overlay: { flex: 1, justifyContent: 'space-between' },
  hud: {
    margin: 16, backgroundColor: 'rgba(15,23,42,0.85)', borderRadius: 18, padding: 14, gap: 10,
  },
  hudRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hudTitle: { color: '#fff', fontSize: 15, fontWeight: '700', flex: 1 },
  hudBadge: {
    backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4,
  },
  hudBadgeText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  progressTrack: { height: 5, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  bottomPanel: {
    margin: 16, borderRadius: 22, padding: 18, gap: 12,
  },
  errorBanner: { borderRadius: 12, padding: 12 },
  errorText: { fontSize: 13 },
  packageList: { gap: 8 },
  packageRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  packageBarcode: { flex: 1, fontSize: 14 },
  packageBarcodeScanned: { textDecorationLine: 'line-through' },
  scannedBadge: {
    width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center',
  },
  scannedBadgeText: { fontSize: 11, fontWeight: '800' },
  continueBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, height: 52,
    shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
  continueBtnDisabled: { shadowOpacity: 0 },
  continueBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
