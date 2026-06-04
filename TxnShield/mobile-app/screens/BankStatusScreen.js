import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getHealth } from '../services/api';
import BankStatusCard from '../components/BankStatusCard';

const BankStatusScreen = () => {
    const [bankHealth, setBankHealth] = useState({});
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = async () => {
        try {
            const data = await getHealth();
            setBankHealth(data);
        } catch (e) {
            console.log('Health fetch failed');
        }
    };

    useFocusEffect(useCallback(() => {
        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => clearInterval(interval);
    }, []));

    const onRefresh = () => {
        setRefreshing(true);
        fetchData().then(() => setRefreshing(false));
    };

    const banks = Object.keys(bankHealth);
    const onlineCount = banks.filter(b => bankHealth[b].up).length;
    const totalCount = banks.length;

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0A0A1A" />
            <ScrollView
                style={styles.scroll}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4FC3F7" />}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                {/* Network Summary */}
                <LinearGradient
                    colors={['#1A237E', '#0A0A1A']}
                    style={styles.summaryCard}
                >
                    <View style={styles.summaryInfo}>
                        <Text style={styles.summaryLabel}>Network Health</Text>
                        <Text style={styles.summaryTitle}>{onlineCount === totalCount ? 'All Systems Operational' : `${totalCount - onlineCount} Banks Unstable`}</Text>
                        <View style={styles.summaryStats}>
                            <View style={styles.statItem}>
                                <Text style={styles.statValue}>{onlineCount}/{totalCount}</Text>
                                <Text style={styles.statLabel}>Banks Online</Text>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.statItem}>
                                <Text style={styles.statValue}>100%</Text>
                                <Text style={styles.statLabel}>Protection</Text>
                            </View>
                        </View>
                    </View>
                    <View style={styles.healthCircle}>
                        <MaterialCommunityIcons name="shield-check" size={48} color={onlineCount === totalCount ? '#00C853' : '#FFD600'} />
                    </View>
                </LinearGradient>

                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Real-time Monitoring</Text>
                    <View style={styles.liveIndicator}>
                        <View style={styles.liveDot} />
                        <Text style={styles.liveText}>LIVE</Text>
                    </View>
                </View>

                {banks.map(bank => (
                    <BankStatusCard key={bank} bankName={bank} status={bankHealth[bank]} />
                ))}

                {/* Community Health Insights */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Community Insights</Text>
                    <View style={[styles.liveIndicator, { gap: 5 }]}>
                        <MaterialCommunityIcons name="account-group" size={14} color="#FFD600" />
                        <Text style={[styles.liveText, { color: '#FFD600' }]}>CROWD</Text>
                    </View>
                </View>

                {banks.map(bank => {
                    const isUp = bankHealth[bank]?.up;
                    const failRate = bankHealth[bank]?.failureRate || 0;
                    // Simulated community data
                    const reports = isUp ? Math.floor(Math.random() * 5) : Math.floor(Math.random() * 30 + 10);
                    const atmsWorking = isUp ? Math.floor(Math.random() * 2 + 3) : Math.floor(Math.random() * 2 + 1);
                    const trend = isUp ? (failRate > 0.08 ? 'up' : 'stable') : 'critical';

                    return (
                        <View key={`comm-${bank}`} style={styles.communityCard}>
                            <View style={styles.commHeader}>
                                <Text style={styles.commBank}>{bank}</Text>
                                <View style={[styles.trendBadge, {
                                    backgroundColor: trend === 'stable' ? '#00C85315' : trend === 'up' ? '#FFD60015' : '#FF174415',
                                    borderColor: trend === 'stable' ? '#00C85333' : trend === 'up' ? '#FFD60033' : '#FF174433',
                                }]}>
                                    <MaterialCommunityIcons
                                        name={trend === 'stable' ? 'trending-neutral' : trend === 'up' ? 'trending-up' : 'trending-down'}
                                        size={12}
                                        color={trend === 'stable' ? '#00C853' : trend === 'up' ? '#FFD600' : '#FF1744'}
                                    />
                                    <Text style={[styles.trendText, {
                                        color: trend === 'stable' ? '#00C853' : trend === 'up' ? '#FFD600' : '#FF1744',
                                    }]}>{trend === 'stable' ? 'Stable' : trend === 'up' ? 'Failures ↑' : 'Critical'}</Text>
                                </View>
                            </View>
                            <View style={styles.commStats}>
                                <View style={styles.commStat}>
                                    <MaterialCommunityIcons name="alert-circle" size={14} color="#FF6D00" />
                                    <Text style={styles.commStatText}>{reports} reports in last hour</Text>
                                </View>
                                <View style={styles.commStat}>
                                    <MaterialCommunityIcons name="cash-multiple" size={14} color="#4FC3F7" />
                                    <Text style={styles.commStatText}>{atmsWorking}/5 ATMs near you working</Text>
                                </View>
                            </View>
                        </View>
                    );
                })}

                {/* Info Box */}
                <LinearGradient
                    colors={['rgba(79,195,247,0.1)', 'transparent']}
                    style={styles.infoBox}
                >
                    <View style={styles.infoHeader}>
                        <MaterialCommunityIcons name="shield-search" size={24} color="#4FC3F7" />
                        <Text style={styles.infoTitle}>What is this data for?</Text>
                    </View>
                    <Text style={styles.infoText}>
                        Traditional apps process payments blindly. TxnShield constantly monitors bank servers AND crowdsources community reports. We block payments to unhealthy banks instantly.
                    </Text>
                </LinearGradient>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0A0A1A' },
    scroll: { padding: 20 },

    summaryCard: {
        padding: 24, borderRadius: 24, flexDirection: 'row', alignItems: 'center', marginBottom: 25,
        borderWidth: 1, borderColor: 'rgba(79,195,247,0.2)'
    },
    summaryInfo: { flex: 1 },
    summaryLabel: { color: '#4FC3F7', fontSize: 12, fontWeight: 'bold', letterSpacing: 1, marginBottom: 8 },
    summaryTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginBottom: 20 },
    summaryStats: { flexDirection: 'row', alignItems: 'center', gap: 15 },
    statItem: { gap: 4 },
    statValue: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
    statLabel: { color: '#666', fontSize: 10 },
    statDivider: { width: 1, height: 20, backgroundColor: '#333' },
    healthCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#1E1E2E', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#333' },

    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
    liveIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF1744' },
    liveText: { color: '#FF1744', fontSize: 10, fontWeight: 'bold' },

    infoBox: { padding: 20, borderRadius: 20, marginTop: 10, marginBottom: 30, borderWidth: 1, borderColor: '#1E1E2E' },
    infoHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    infoTitle: { color: '#4FC3F7', fontSize: 16, fontWeight: 'bold' },
    infoText: { color: '#888', fontSize: 13, lineHeight: 20 },

    // Community Health
    communityCard: {
        backgroundColor: '#0F0F22', borderRadius: 14, padding: 14, marginBottom: 10,
        borderWidth: 1, borderColor: '#1E1E35',
    },
    commHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    commBank: { color: '#FFF', fontSize: 14, fontWeight: 'bold' },
    trendBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
    trendText: { fontSize: 10, fontWeight: 'bold' },
    commStats: { gap: 6 },
    commStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    commStatText: { color: '#888', fontSize: 11 },
});

export default BankStatusScreen;
