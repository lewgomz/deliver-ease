import Toast from 'react-native-toast-message';

export function showSuccessToast(title: string, message?: string): void {
  Toast.show({
    type: 'success',
    text1: title,
    text2: message,
    visibilityTime: 2000,
    topOffset: 60,
  });
}

export function showErrorToast(title: string, message?: string): void {
  Toast.show({
    type: 'error',
    text1: title,
    text2: message,
    visibilityTime: 3000,
    topOffset: 60,
  });
}

export function showLoadingToast(title: string): void {
  Toast.show({
    type: 'info',
    text1: title,
    visibilityTime: 2000,
    topOffset: 60,
  });
}
