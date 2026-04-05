import { apiClient } from './client';
import type { PackageDto } from 'delivery-shared';

export const packagesApi = {
  scanByBarcode: (barcode: string, stopId: string) =>
    apiClient.post<PackageDto>('/packages/scan-barcode', { barcode, stopId }).then((r) => r.data),

  scan: (id: string) =>
    apiClient.post<PackageDto>(`/packages/${id}/scan`).then((r) => r.data),
};
