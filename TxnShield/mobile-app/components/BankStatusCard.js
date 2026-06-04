import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const BankStatusCard = ({ bankName, status }) => {
    const isUp = status.up;
    const failureRate = Math.round((status.failureRate || 0) * 100);
    const latency = status.avgLatency || 0;
    const pulseAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (isUp) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(0);
        }
    }, [isUp]);

    const getHealthColor = (rate) => {
        if (rate <= 5) return '#00C853';
        if (rate <= 10) return '#FFD600';
        return '#FF1744';
    };

    const healthColor = getHealthColor(failureRate);

    return (
        <View style={styles.card}>
            <LinearGradient
                colors={isUp ? ['rgba(0,200,83,0.05)', 'transparent'] : ['rgba(255,23,68,0.05)', 'transparent']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={styles.cardGradient}
            >
                <View style={styles.header}>
                    <View style={styles.bankInfo}>
                        <View style={[styles.bankIcon, { backgroundColor: isUp ? '#00C85320' : '#FF174420' }]}>
                            <MaterialCommunityIcons name="bank" size={20} color={isUp ? '#00C853' : '#FF1744'} />
                        </View>
                        <Text style={styles.bankNameText}>{bankName}</Text>
                    </View>
                    <View style={styles.statusBadge}>
                        <Animated.View style={[styles.pulseDot, {
                            backgroundColor: isUp ? '#00C853' : '#FF1744',
                            opacity: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
                            transform: [{ scale: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }]
                        }]} />
                        <Text style={[styles.statusText, { color: isUp ? '#00C853' : '#FF1744' }]}>
                            {isUp ? 'LIVE' : 'DOWN'}
                        </Text>
                    </View>
                </View>

                {isUp ? (
                    <View style={styles.stats}>
                        <View style={styles.statRow}>
                            <View style={styles.statLabelRow}>
                                <Text style={styles.statLabel}>Failure Rate</Text>
                                <Text style={[styles.statValue, { color: healthColor }]}>{failureRate}%</Text>
                            </View>
                            <View style={styles.barBg}>
                                <View style={[styles.barFill, { width: `${Math.min(100, failureRate)}%`, backgroundColor: healthColor }]} />
                            </View>
                        </View>
                        <View style={styles.statRow}>
                            <View style={styles.statLabelRow}>
                                <Text style={styles.statLabel}>Latency</Text>
                                <Text style={styles.statValue}>{latency}ms</Text>
                            </View>
                            <View style={styles.barBg}>
                                <View style={[styles.barFill, { width: `${Math.min(100, latency / 5)}%`, backgroundColor: '#4FC3F7' }]} />
                            </View>
                        </View>
                    </View>
                ) : (
                    <View style={styles.downMessage}>
                        <MaterialCommunityIcons name="alert-circle-outline" size={16} color="#FF1744" />
                        <Text style={styles.downText}>Bank server is currently unresponsive. Payments will be blocked to protect your funds.</Text>
                    </View>
                )}
            </LinearGradient>
        </View>
    );
};

const styles = StyleSheet.create({
    card: { backgroundColor: '#161625', borderRadius: 20, marginBottom: 15, overflow: 'hidden', borderWidth: 1, borderColor: '#1E1E2E' },
    cardGradient: { padding: 18 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    bankInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    bankIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    bankNameText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0A0A1A', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    pulseDot: { width: 6, height: 6, borderRadius: 3 },
    statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
    stats: { gap: 15 },
    statRow: { gap: 8 },
    statLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    statLabel: { color: '#666', fontSize: 12, fontWeight: '500' },
    statValue: { color: '#AAA', fontSize: 12, fontWeight: 'bold' },
    barBg: { height: 4, backgroundColor: '#0A0A1A', borderRadius: 2, overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 2 },
    downMessage: { flexDirection: 'row', gap: 10, backgroundColor: 'rgba(255,23,68,0.05)', padding: 12, borderRadius: 12 },
    downText: { color: '#FF1744', fontSize: 11, flex: 1, lineHeight: 16 },
});

export default BankStatusCard;
