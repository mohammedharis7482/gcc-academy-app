import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/animated-pressable';
import { AppButton } from '@/components/common/app-button';
import { AppText } from '@/components/common/app-text';
import { AppTextInput } from '@/components/common/app-text-input';
import { useProfile } from '@/contexts/profile-context';
import { colors, layout, radius, spacing } from '@/design/tokens';
import { isEmail, normalizeIndianPhone, SignInError } from '@/services/auth-service';

const errorMessages: Readonly<Record<SignInError, string>> = {
  invalid: 'The details or code are incorrect. Check them and try again.',
  network: 'The academy server could not be reached. Check your connection and try again.',
  'no-profile': 'This account is not linked to the academy yet. Please contact the academy office.',
  'not-configured': 'This build is not connected to the academy server. Please update the app.',
  'rate-limited': 'Too many attempts. Wait a minute, then try again.',
};

type Step = 'identify' | 'code';

/**
 * Live sign-in (decisions D1, D2). Parents enter their registered phone number and receive a
 * one-time code; coaches and office staff sign in with their email and password.
 */
export function LiveSignInForm() {
  const { signIn, requestPhoneCode, verifyPhoneCode } = useProfile();
  const secondRef = useRef<TextInput>(null);
  const busyRef = useRef(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>('identify');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SignInError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const phone = normalizeIndianPhone(identifier);
  const email = isEmail(identifier) ? identifier.trim().toLowerCase() : null;
  const canContinue = step === 'code' ? /^\d{6}$/.test(code) : phone ? true : Boolean(email && password.length >= 10);

  const run = async (action: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(null);
    try { await action(); } finally { busyRef.current = false; setBusy(false); }
  };
  const sendCode = () => run(async () => {
    if (!phone) return;
    const result = await requestPhoneCode(phone);
    if ('error' in result) { setError(result.error); return; }
    setStep('code'); setCode(''); setNotice(`A 6-digit code was sent to ${phone.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2')}.`);
    setTimeout(() => secondRef.current?.focus(), 50);
  });
  const submit = () => (phone && step === 'identify' ? sendCode() : run(async () => {
    if (step === 'code' && phone) {
      const result = await verifyPhoneCode(phone, code);
      if ('error' in result) setError(result.error);
      return;
    }
    if (email) {
      const result = await signIn({ identifier: email, password });
      if ('error' in result) setError(result.error);
    }
  }));
  const changeIdentifier = (value: string) => { setIdentifier(value); setError(null); setNotice(null); if (step === 'code') { setStep('identify'); setCode(''); } };

  return <View style={styles.form}>
    <View>
      <AppText variant="bodySmall" weight="bold" style={styles.label}>Phone number or email</AppText>
      <AppTextInput testID="sign-in-identifier" accessibilityLabel="Phone number or email" value={identifier} onChangeText={changeIdentifier}
        placeholder="98460 31712 or name@gccacademy.in" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username"
        returnKeyType={phone ? 'send' : 'next'} onSubmitEditing={() => { if (phone) void sendCode(); else secondRef.current?.focus(); }} editable={!busy} containerStyle={styles.inputSurface} />
      <AppText variant="caption" color={colors.neutral.textSecondary} style={styles.helper}>Parents use the phone number registered with the academy. Staff use their academy email.</AppText>
    </View>

    {email ? <View>
      <AppText variant="bodySmall" weight="bold" style={styles.label}>Password</AppText>
      <AppTextInput ref={secondRef} testID="sign-in-password" accessibilityLabel="Password" value={password} onChangeText={(value) => { setPassword(value); setError(null); }}
        placeholder="Enter password" secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} textContentType="password" returnKeyType="done"
        onSubmitEditing={() => { void submit(); }} editable={!busy} containerStyle={styles.inputSurface}
        trailing={<AnimatedPressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} onPress={() => setShowPassword((visible) => !visible)} style={styles.eye}><MaterialCommunityIcons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={layout.iconSizeStandard} color={colors.neutral.textSecondary} /></AnimatedPressable>} />
    </View> : null}

    {phone && step === 'code' ? <View>
      <AppText variant="bodySmall" weight="bold" style={styles.label}>Sign-in code</AppText>
      <AppTextInput ref={secondRef} testID="sign-in-code" accessibilityLabel="6-digit sign-in code" value={code} onChangeText={(value) => { setCode(value.replace(/\D/g, '').slice(0, 6)); setError(null); }}
        placeholder="6-digit code" keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={6} returnKeyType="done"
        onSubmitEditing={() => { void submit(); }} editable={!busy} containerStyle={styles.inputSurface} />
      {notice ? <AppText variant="caption" color={colors.neutral.textSecondary} style={styles.helper}>{notice}</AppText> : null}
    </View> : null}

    {error ? <View accessibilityRole="alert" style={styles.error}><MaterialCommunityIcons name="alert-circle-outline" size={19} color={colors.status.error} /><AppText variant="bodySmall" color={colors.status.error} style={styles.errorCopy}>{errorMessages[error]}</AppText></View> : null}

    <AppButton testID="sign-in-submit" label={phone ? (step === 'code' ? 'Verify and sign in' : 'Send code') : 'Sign in'} loading={busy}
      onPress={() => { void submit(); }} disabled={!canContinue || busy} accessibilityLabel={phone ? (step === 'code' ? 'Verify code and sign in' : 'Send sign-in code') : 'Sign in to GCC academy account'} style={styles.button} />
    {phone && step === 'code' ? <AppButton testID="sign-in-resend" label="Send a new code" variant="ghost" onPress={() => { void sendCode(); }} disabled={busy} accessibilityLabel="Send a new sign-in code" /> : null}
  </View>;
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  label: { marginBottom: spacing.xs },
  helper: { marginTop: spacing.xs },
  inputSurface: { backgroundColor: colors.neutral.backgroundRaised },
  eye: { width: layout.minTouchTarget, height: layout.minTouchTarget, marginRight: -spacing.md, alignItems: 'center', justifyContent: 'center' },
  error: { padding: spacing.sm, borderRadius: radius.medium, backgroundColor: colors.status.errorSoft, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  errorCopy: { flex: 1 },
  button: { minHeight: layout.minTouchTarget },
});
