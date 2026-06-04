import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing, StatusBar, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { makePayment } from '../services/api';

const ProcessingScreen = ({ amount, bank, channel, receiverName, onComplete }) => {
    const [currentStep, setCurrentStep] = useState(0);

    const spinAnim = useRef(new Animated.Value(0)).current;
    const scanAnim = useRef(new Animated.Value(0)).current;

    const steps = [
        { label: 'Verifying Wallet Balance', icon: 'wallet-outline' },
        { label: `Checking ${bank} Server Health`, icon: 'bank' },
        { label: 'Analyzing Transaction Risk', icon: 'shield-search' },
        { label: 'Finalizing Secure Handshake', icon: 'lock-check' }
    ];

    useEffect(() => {
        Animated.loop(
            Animated.timing(spinAnim, { toValue: 1, duration: 4000, easing: Easing.linear, useNativeDriver: true })
        ).start();

        Animated.loop(
            Animated.sequence([
                Animated.timing(scanAnim, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(scanAnim, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            ])
        ).start();

        const processPayment = async () => {
            try {
                for (let i = 0; i < steps.length; i++) {
                    setCurrentStep(i);
                    await new Promise(r => setTimeout(r, 1200));
                }

                const result = await makePayment({ amount, bank, channel, receiverName });

                // Build saga steps for the timeline UI
                const sagaSteps = [
                    { label: 'Wallet Debit', time: '0ms', success: true },
                    { label: 'Bank Handshake', time: '1200ms', success: true },
                ];

                if (result.success) {
                    sagaSteps.push({ label: 'Final Settlement', time: '2400ms', success: true });
                } else if (result.blocked) {
                    sagaSteps[1] = { label: 'Shield Intervention', time: '500ms', success: false };
                } else {
                    sagaSteps.push({ label: 'Bank Timeout', time: '2000ms', success: false });
                    sagaSteps.push({ label: 'Auto-Refund', time: '2200ms', success: true });
                }

                onComplete({ ...result, sagaSteps });
            } catch (e) {
                onComplete({
                    success: false,
                    data: { message: 'Unexpected system failure. Please try again.' },
                    sagaSteps: [{ label: 'System Error', time: '0ms', success: false }]
                });
            }
        };

        processPayment();
    }, []);

    const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
    const scanY = scanAnim.interpolate({ inputRange: [0, 1], outputRange: [-50, 50] });

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0A0A1A" />
            <LinearGradient colors={['#0A0A1A', '#1A237E']} style={styles.gradient}>

                <View style={styles.scannerContainer}>
                    <Animated.View style={[styles.ring, { transform: [{ rotate: spin }] }]}>
                        <LinearGradient
                            colors={['#4FC3F7', 'transparent', 'transparent', '#4FC3F7']}
                            style={styles.ringGradient}
                        />
                    </Animated.View>
                    <View style={styles.innerCircle}>
                        <MaterialCommunityIcons name="shield-check-outline" size={60} color="#4FC3F7" />
                        <Animated.View style={[styles.scanLine, { transform: [{ translateY: scanY }] }]} />
                    </View>
                </View>

                <View style={styles.statusSection}>
                    <Text style={styles.processingTitle}>TXNSHIELD ACTIVE</Text>
                    <Text style={styles.amountText}>₹{Number(amount).toLocaleString('en-IN')}</Text>
                    <Text style={styles.receiverText}>Transferring to {receiverName}</Text>

                    <View style={styles.stepsContainer}>
                        {steps.map((step, idx) => {
                            const isActive = currentStep === idx;
                            const isDone = currentStep > idx;
                            return (
                                <View key={idx} style={[styles.stepRow, isActive && styles.activeStepRow]}>
                                    <View style={[styles.stepIconContainer, isDone && styles.doneStepIcon]}>
                                        <MaterialCommunityIcons
                                            name={isDone ? 'check' : step.icon}
                                            size={18}
                                            color={isDone ? '#00C853' : isActive ? '#4FC3F7' : '#333'}
                                        />
                                    </View>
                                    <Text style={[styles.stepLabel, isActive && styles.activeStepLabel, isDone && styles.doneStepLabel]}>
                                        {step.label}
                                    </Text>
                                    {isActive && <ActivityIndicator size="small" color="#4FC3F7" style={{ marginLeft: 10 }} />}
                                </View>
                            );
                        })}
                    </View>
                </View>

                <View style={styles.footer}>
                    <MaterialCommunityIcons name="shield-lock" size={16} color="#4FC3F7" />
                    <Text style={styles.footerText}>Military-grade encryption securing this transaction</Text>
                </View>
            </LinearGradient>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    gradient: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },

    scannerContainer: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginBottom: 40 },
    ring: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 2, borderColor: 'transparent' },
    ringGradient: { flex: 1, borderRadius: 110 },
    innerCircle: { width: 160, height: 160, borderRadius: 80, backgroundColor: '#161625', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#1E1E2E', overflow: 'hidden' },
    scanLine: { position: 'absolute', width: '100%', height: 2, backgroundColor: '#4FC3F7', shadowColor: '#4FC3F7', shadowOpacity: 0.8, shadowRadius: 10, elevation: 5 },

    statusSection: { width: '100%', alignItems: 'center' },
    processingTitle: { color: '#4FC3F7', fontSize: 12, fontWeight: '900', letterSpacing: 3, marginBottom: 10 },
    amountText: { color: '#FFF', fontSize: 36, fontWeight: 'bold', marginBottom: 5 },
    receiverText: { color: '#666', fontSize: 16, marginBottom: 35 },

    stepsContainer: { width: '100%', gap: 15 },
    stepRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.02)' },
    activeStepRow: { backgroundColor: 'rgba(79,195,247,0.05)', borderWidth: 1, borderColor: 'rgba(79,195,247,0.1)' },
    stepIconContainer: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#0A0A1A', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#1E1E2E' },
    doneStepIcon: { borderColor: '#00C85330' },
    stepLabel: { flex: 1, marginLeft: 15, color: '#444', fontSize: 14, fontWeight: '500' },
    activeStepLabel: { color: '#FFF', fontWeight: 'bold' },
    doneStepLabel: { color: '#00C853' },

    footer: { position: 'absolute', bottom: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
    footerText: { color: '#333', fontSize: 11, fontWeight: '600' }
});

export default ProcessingScreen;
