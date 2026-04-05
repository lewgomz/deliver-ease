import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Platform, View, Text as RNText, Image, StyleSheet, Pressable } from 'react-native';
import {
  VStack,
  Input,
  InputField,
  FormControl,
  FormControlError,
  FormControlErrorText,
} from '@gluestack-ui/themed';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react-native';
import { authApi } from '../../src/api/auth.api';
import { useAuthStore } from '../../src/stores/authStore';
import { useTheme } from '../../src/theme';
import { getErrorMessage } from '../../src/utils/errorHandler';
import type { UserDto } from 'delivery-shared';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { colors, spacing, radius, buttonHeight } = useTheme();
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const setTokens = useAuthStore((s) => s.setTokens);

  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      setServerError('');
      const response = await authApi.login(data) as { accessToken: string; refreshToken: string; user: UserDto };
      await setTokens(response.accessToken, response.refreshToken, response.user);
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView
        style={[styles.container, { backgroundColor: colors.loginHeroBg }]}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../../assets/DeliverEase.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="deliverEase logo"
            />
          </View>
          <RNText style={styles.tagline}>DRIVER PORTAL</RNText>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <RNText style={[styles.title, { color: colors.text }]}>Welcome back</RNText>
          <RNText style={[styles.subtitle, { color: colors.textSecondary }]}>Sign in to start delivering</RNText>

          {serverError ? (
            <View style={[styles.errorBanner, { backgroundColor: colors.errorLight }]}>
              <RNText style={[styles.errorText, { color: colors.error }]}>{serverError}</RNText>
            </View>
          ) : null}

          <VStack space="md" mt="$4">
            <FormControl isInvalid={Boolean(errors.email)}>
              <RNText style={[styles.label, { color: colors.textMuted }]}>EMAIL</RNText>
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, value, onBlur } }) => (
                  <View style={[styles.inputWrap, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }, errors.email && { borderColor: colors.error }]}>
                    <Input variant="unstyled" style={{ flex: 1 }}>
                      <InputField
                        placeholder="driver@delivery.com"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        style={[styles.input, { color: colors.text }]}
                        placeholderTextColor={colors.textMuted}
                      />
                    </Input>
                  </View>
                )}
              />
              <FormControlError>
                <FormControlErrorText style={[styles.fieldErr, { color: colors.error }]}>{errors.email?.message}</FormControlErrorText>
              </FormControlError>
            </FormControl>

            <FormControl isInvalid={Boolean(errors.password)}>
              <RNText style={[styles.label, { color: colors.textMuted }]}>PASSWORD</RNText>
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, value, onBlur } }) => (
                  <View style={[styles.inputWrap, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }, errors.password && { borderColor: colors.error }]}>
                    <Input variant="unstyled" style={{ flex: 1 }}>
                      <InputField
                        placeholder="••••••••"
                        secureTextEntry={!showPassword}
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        style={[styles.input, { color: colors.text }]}
                        placeholderTextColor={colors.textMuted}
                      />
                    </Input>
                    <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
                      {showPassword ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
                    </Pressable>
                  </View>
                )}
              />
              <FormControlError>
                <FormControlErrorText style={[styles.fieldErr, { color: colors.error }]}>{errors.password?.message}</FormControlErrorText>
              </FormControlError>
            </FormControl>
          </VStack>

          <Pressable
            onPress={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            style={[styles.btn, { backgroundColor: colors.primary, shadowColor: colors.primary, borderRadius: radius.lg + 2, height: buttonHeight.standard, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 }, isSubmitting && { backgroundColor: colors.primaryMuted, shadowOpacity: 0, elevation: 0 }]}
          >
            <RNText style={[styles.btnText, { color: colors.surface }]}>{isSubmitting ? 'Signing in…' : 'Sign In'}</RNText>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  header: { alignItems: 'center', justifyContent: 'center', paddingTop: 70, paddingBottom: 32 },
  logoContainer: {
    width: 200, height: 140, borderRadius: 28, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  logo: { width: 200, height: 140 },
  tagline: { fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 4, letterSpacing: 2 },
  card: {
    flex: 1,
    borderTopLeftRadius: 32, borderTopRightRadius: 32,
    paddingHorizontal: 28, paddingTop: 32, paddingBottom: 40,
  },
  title: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 15, marginTop: 4 },
  errorBanner: { borderRadius: 10, padding: 12, marginTop: 16 },
  errorText: { fontSize: 14 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.3, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14, height: 52,
  },
  input: { fontSize: 16, flex: 1 },
  eyeBtn: { padding: 4 },
  fieldErr: { fontSize: 12, marginTop: 4 },
  btn: {
    alignItems: 'center', justifyContent: 'center', marginTop: 24,
  },
  btnText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
});
