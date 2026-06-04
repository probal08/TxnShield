import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Switch, ScrollView, RefreshControl, StatusBar, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getHealth, toggleBank, resetWallet } from '../services/api';

const AdminScreen = () => {
    const [bankHealth, setBankHealth] = useState({});
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = async () => {
        try {
            const data = await getHealth();
            setBankHealth(data);
        } catch (e) {
            console.log('Admin fetch failed');
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 3000);
        return () => clearInterval(interval);
    }, []);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData().then(() => setRefreshing(false));
    };

    const handleToggle = async (bankName) => {
        try {
            await toggleBank(bankName);
            // Small delay to let the backend update
            setTimeout(fetchData, 300);
        } catch (e) {
            console.log('Toggle failed');
        }
    };

    const handleReset = async () => {
        try {
            await resetWallet();
            fetchData();
        } catch (e) {
            console.log('Reset failed');
        }
    };

    const banks = Object.keys(bankHealth);

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0A0A1A" />
            <LinearGradient colors={['#0A0A1A', '#1A237E']} style={styles.header}>
                <MaterialCommunityIcons name="cog-outline" size={40} color="#4FC3F7" />
                <Text style={styles.title}>Demo Control Panel</Text>
                <Text style={styles.subtitle}>Simulate bank outages to test TxnShield</Text>
            </LinearGradient>

            <ScrollView
                style={styles.scroll}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4FC3F7" />}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                {/* Scenario Cards */}
                <View style={styles.scenarioCard}>
                    <Text style={styles.scenarioTitle}>Scenario 1: Normal Payment</Text>
                    <Text style={styles.scenarioDesc}>Keep all banks ONLINE → Pay → ✅ Success</Text>
                </View>
                <View style={styles.scenarioCard}>
                    <Text style={styles.scenarioTitle}>Scenario 2: Bank Down → Shield Blocks</Text>
                    <Text style={styles.scenarioDesc}>Turn a bank OFF below → Try paying via it → 🛡️ Blocked!</Text>
                </View>
                <View style={styles.scenarioCard}>
                    <Text style={styles.scenarioTitle}>Scenario 3: Mid-Txn Failure → Auto Refund</Text>
                    <Text style={styles.scenarioDesc}>SBI has 15% failure rate. Pay via SBI multiple times → Eventually fails → ↩️ Auto-refund!</Text>
                </View>

                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>BANK SERVER CONTROLS</Text>
                    <MaterialCommunityIcons name="gesture-tap" size={20} color="#444" />
                </View>

                {banks.map(bank => {
                    const info = bankHealth[bank];
                    if (!info) return null;
                    const isUp = info.up;
                    return (
                        <View key={bank} style={styles.controlCard}>
                            <View style={styles.cardInfo}>
                                <View style={[styles.bankIcon, { backgroundColor: isUp ? '#00C85320' : '#FF174420' }]}>
                                    <MaterialCommunityIcons name="bank" size={20} color={isUp ? '#00C853' : '#FF1744'} />
                                </View>
                                <View>
                                    <Text style={styles.bankName}>{bank}</Text>
                                    <Text style={[styles.statusLabel, { color: isUp ? '#00C853' : '#FF1744' }]}>
                                        {isUp ? 'OPERATIONAL' : 'OFFLINE'}
                                    </Text>
                                </View>
                            </View>
                            <Switch
                                trackColor={{ false: '#333', true: '#4FC3F730' }}
                                thumbColor={isUp ? '#4FC3F7' : '#666'}
                                ios_backgroundColor="#3E3E3E"
                                onValueChange={() => handleToggle(bank)}
                                value={isUp}
                            />
                        </View>
                    );
                })}

                <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
                    <MaterialCommunityIcons name="refresh" size={20} color="#4FC3F7" />
                    <Text style={styles.resetText}>Reset Wallet to ₹10,000</Text>
                </TouchableOpacity>

                <LinearGradient
                    colors={['rgba(255,214,0,0.1)', 'transparent']}
                    style={styles.warningBox}
                >
                    <View style={styles.warningHeader}>
                        <MaterialCommunityIcons name="alert-decagram" size={24} color="#FFD600" />
                        <Text style={styles.warningTitle}>How to Demo</Text>
                    </View>
                    <Text style={styles.warningText}>
                        1. Turn <Text style={{ fontWeight: 'bold', color: '#FFF' }}>OFF</Text> a bank server above.{"\n"}
                        2. Go to the <Text style={{ fontWeight: 'bold', color: '#FFF' }}>Pay</Text> tab and send money.{"\n"}
                        3. When choosing routes, pick the <Text style={{ fontWeight: 'bold', color: '#FFF' }}>offline bank</Text>.{"\n"}
                        4. TxnShield will <Text style={{ fontWeight: 'bold', color: '#4FC3F7' }}>BLOCK</Text> the payment instantly!
                    </Text>
                </LinearGradient>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0A0A1A' },
    header: { padding: 30, paddingTop: 20, alignItems: 'center', borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
    title: { color: '#FFF', fontSize: 22, fontWeight: 'bold', marginTop: 12 },
    subtitle: { color: '#4FC3F7', fontSize: 13, marginTop: 5, textAlign: 'center' },

    scroll: { flex: 1, padding: 20 },

    scenarioCard: {
        backgroundColor: '#1A237E', padding: 16, borderRadius: 14, marginBottom: 10,
        borderWidth: 1, borderColor: 'rgba(79,195,247,0.2)',
    },
    scenarioTitle: { fontSize: 14, fontWeight: '700', color: '#4FC3F7', marginBottom: 4 },
    scenarioDesc: { fontSize: 12, color: '#CCC', lineHeight: 18 },

    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, marginTop: 20 },
    sectionTitle: { fontSize: 12, fontWeight: '900', color: '#444', letterSpacing: 2 },

    controlCard: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: '#161625', borderRadius: 20, padding: 20, marginBottom: 15,
        borderWidth: 1, borderColor: '#1E1E2E'
    },
    cardInfo: { flexDirection: 'row', alignItems: 'center', gap: 15 },
    bankIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    bankName: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
    statusLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1, marginTop: 2 },

    resetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, backgroundColor: '#161625', borderRadius: 16, marginVertical: 10, borderWidth: 1, borderColor: '#1E1E2E' },
    resetText: { color: '#4FC3F7', fontWeight: 'bold', fontSize: 14 },

    warningBox: { padding: 20, borderRadius: 24, marginTop: 10, borderStyle: 'dashed', borderWidth: 1, borderColor: '#FFD60030' },
    warningHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    warningTitle: { color: '#FFD600', fontSize: 16, fontWeight: 'bold' },
    warningText: { color: '#AAA', fontSize: 13, lineHeight: 24 },
});

export default AdminScreen;
