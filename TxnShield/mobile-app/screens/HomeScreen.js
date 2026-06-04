import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl, StatusBar, Alert, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import { getHealth, getWallet, getDisputes, getTransactions, getAlerts } from '../services/api';

const HomeScreen = ({ navigation }) => {
    const [bankHealth, setBankHealth] = useState({});
    const [onlineCount, setOnlineCount] = useState(0);
    const [totalBanks, setTotalBanks] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const [contacts, setContacts] = useState([]);
    const [wallet, setWallet] = useState({ balance: 0, name: 'User' });
    const [disputes, setDisputes] = useState([]);
    const [stats, setStats] = useState({ totalSent: 0, protected: 0, txnCount: 0 });
    const [alertsList, setAlertsList] = useState([]);
    const pulseAnim = useRef(new Animated.Value(1)).current;

    const loadContacts = async () => {
        try {
            const { status } = await Contacts.requestPermissionsAsync();
            if (status === 'granted') {
                const { data } = await Contacts.getContactsAsync({
                    fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
                    sort: Contacts.SortTypes.FirstName,
                    pageSize: 20,
                    pageOffset: 0,
                });
                const withPhones = data.filter(c => c.phoneNumbers && c.phoneNumbers.length > 0);
                setContacts(withPhones.slice(0, 15));
            }
        } catch (e) {
            console.log('Could not load contacts:', e);
        }
    };

    const fetchData = async () => {
        try {
            const [healthData, walletData, disputesData, txnData] = await Promise.all([
                getHealth(),
                getWallet(),
                getDisputes(),
                getTransactions(),
            ]);
            setBankHealth(healthData);
            setWallet(walletData);
            setDisputes(disputesData);
            const banks = Object.values(healthData);
            setTotalBanks(banks.length);
            setOnlineCount(banks.filter(b => b.up).length);

            // Calculate spending stats from transactions
            if (txnData && txnData.length > 0) {
                const validTxns = txnData.filter(t => t.status !== 'WALLET_DEBITED');
                const successTxns = validTxns.filter(t => t.status === 'SUCCESS');
                const protectedTxns = validTxns.filter(t => t.status === 'BLOCKED_BY_SHIELD' || t.status === 'REFUNDED');
                const totalSent = successTxns.reduce((sum, t) => sum + t.amount, 0);
                const protectedAmt = protectedTxns.reduce((sum, t) => sum + t.amount, 0);
                setStats({ totalSent, protected: protectedAmt, txnCount: validTxns.length });
            }

            // Fetch smart alerts
            try {
                const alertData = await getAlerts();
                setAlertsList(alertData.slice(0, 3));
            } catch (_) { /* alerts are optional */ }
        } catch (e) {
            console.log('Data fetch failed:', e.message);
        }
    };

    useEffect(() => {
        loadContacts();
        fetchData();
        const interval = setInterval(fetchData, 5000);

        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.2, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            ])
        ).start();

        return () => clearInterval(interval);
    }, []);

    const onRefresh = () => {
        setRefreshing(true);
        Promise.all([fetchData(), loadContacts()]).then(() => setRefreshing(false));
    };

    const getInitial = (contact) => {
        const name = contact.name || contact.firstName || '?';
        return name.charAt(0).toUpperCase();
    };

    const getContactColor = (index) => {
        const colors = ['#E91E63', '#FF5722', '#2196F3', '#4CAF50', '#9C27B0', '#FF9800', '#00BCD4', '#795548', '#607D8B', '#3F51B5'];
        return colors[index % colors.length];
    };

    // Navigate to Pay tab with fresh params (key forces re-mount)
    const goToPay = (params) => {
        navigation.navigate('Pay', { ...params, _ts: Date.now() });
    };

    const ActionCard = ({ title, icon, color, onPress }) => (
        <TouchableOpacity style={styles.actionCard} onPress={onPress} activeOpacity={0.7}>
            <View style={[styles.actionIconContainer, { backgroundColor: color + '20' }]}>
                <MaterialCommunityIcons name={icon} size={28} color={color} />
            </View>
            <Text style={styles.actionLabel}>{title}</Text>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0A0A1A" />
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4FC3F7" />}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                {/* Header Section */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.welcomeText}>Hello, {wallet.name} 👋</Text>
                        <Text style={styles.appName}>TxnShield</Text>
                    </View>
                    <TouchableOpacity style={styles.shieldBadge} onPress={() => navigation.navigate('Status')}>
                        <Animated.View style={[styles.pulseDot, {
                            backgroundColor: onlineCount === totalBanks ? '#00C853' : '#FF6D00',
                            transform: [{ scale: pulseAnim }]
                        }]} />
                        <Text style={[styles.shieldLabel, { color: onlineCount === totalBanks ? '#00C853' : '#FF6D00' }]}>
                            {onlineCount}/{totalBanks} Banks
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Wallet Card */}
                <LinearGradient
                    colors={['#1A237E', '#4A148C']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.walletCard}
                >
                    <View style={styles.walletInfo}>
                        <View>
                            <Text style={styles.balanceLabel}>Available Balance</Text>
                            <Text style={styles.balanceAmount}>₹{wallet.balance.toLocaleString('en-IN')}</Text>
                        </View>
                        <MaterialCommunityIcons name="wallet-outline" size={32} color="rgba(255,255,255,0.6)" />
                    </View>
                    <View style={styles.walletFooter}>
                        <Text style={styles.accountType}>Default Wallet • UPI Active</Text>
                        <TouchableOpacity
                            style={styles.addMoneyBtn}
                            onPress={() => Alert.alert('Add Money', 'Link your bank account via UPI to add money to your TxnShield wallet.\n\nThis feature will be available in the next update.', [{ text: 'OK' }])}
                        >
                            <Text style={styles.addMoneyText}>+ Add Money</Text>
                        </TouchableOpacity>
                    </View>
                </LinearGradient>

                {/* Spending Stats Mini Bar */}
                {stats.txnCount > 0 && (
                    <View style={styles.statsRow}>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>₹{stats.totalSent.toLocaleString('en-IN')}</Text>
                            <Text style={styles.statLabel}>Sent</Text>
                        </View>
                        <View style={[styles.statBox, styles.statBoxMiddle]}>
                            <Text style={[styles.statValue, { color: '#4FC3F7' }]}>₹{stats.protected.toLocaleString('en-IN')}</Text>
                            <Text style={styles.statLabel}>Protected</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{stats.txnCount}</Text>
                            <Text style={styles.statLabel}>Transactions</Text>
                        </View>
                    </View>
                )}

                {/* Smart Alerts */}
                {alertsList.length > 0 && (
                    <View style={styles.alertsSection}>
                        <View style={styles.alertsHeader}>
                            <MaterialCommunityIcons name="bell-ring" size={16} color="#FFD600" />
                            <Text style={styles.alertsTitle}>Smart Alerts</Text>
                        </View>
                        {alertsList.map((a, i) => {
                            const aColor = a.type === 'health_warning' ? '#FF6D00'
                                : a.type === 'anomaly' ? '#FF1744'
                                    : a.type === 'time_suggestion' ? '#4FC3F7'
                                        : '#FFD600';
                            const aIcon = a.type === 'health_warning' ? 'alert-circle'
                                : a.type === 'anomaly' ? 'lightning-bolt'
                                    : a.type === 'time_suggestion' ? 'clock-check'
                                        : 'bell';
                            return (
                                <View key={i} style={[styles.alertCard, { borderLeftColor: aColor }]}>
                                    <MaterialCommunityIcons name={aIcon} size={18} color={aColor} />
                                    <Text style={styles.alertText}>{a.message}</Text>
                                </View>
                            );
                        })}
                    </View>
                )}

                {/* Search / Quick Pay */}
                <TouchableOpacity style={styles.searchBar} onPress={() => goToPay({ type: 'upi' })}>
                    <MaterialCommunityIcons name="magnify" size={20} color="#666" style={{ marginRight: 10 }} />
                    <Text style={styles.searchText}>Pay by phone, UPI ID or Name</Text>
                    <MaterialCommunityIcons name="qrcode-scan" size={20} color="#4FC3F7" style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>

                {/* Grievance Alert */}
                {disputes.length > 0 && (
                    <TouchableOpacity
                        style={styles.grievanceAlert}
                        onPress={() => navigation.navigate('Track')}
                    >
                        <LinearGradient
                            colors={['rgba(255, 109, 0, 0.1)', 'rgba(79, 195, 247, 0.05)']}
                            style={styles.grievanceGradient}
                        >
                            <MaterialCommunityIcons name="shield-alert" size={20} color="#FF6D00" />
                            <Text style={styles.grievanceText}>
                                {disputes.length} Active Money Recovery Tracker{disputes.length > 1 ? 's' : ''}
                            </Text>
                            <MaterialCommunityIcons name="chevron-right" size={20} color="#FF6D00" style={{ marginLeft: 'auto' }} />
                        </LinearGradient>
                    </TouchableOpacity>
                )}

                {/* Main Actions — Transfer Money */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Transfer Money</Text>
                </View>
                <View style={styles.actionsGrid}>
                    <ActionCard title="To Phone" icon="cellphone" color="#4FC3F7" onPress={() => goToPay({ type: 'phone' })} />
                    <ActionCard title="To Bank" icon="bank" color="#FFD600" onPress={() => goToPay({ type: 'bank' })} />
                    <ActionCard title="To UPI ID" icon="flash" color="#E91E63" onPress={() => goToPay({ type: 'upi' })} />
                    <ActionCard title="Self" icon="account-arrow-left" color="#00C853" onPress={() => goToPay({ type: 'self' })} />
                </View>

                {/* Services Grid — Bills & Recharges */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Bills & Recharges</Text>
                </View>
                <View style={styles.actionsGrid}>
                    <ActionCard title="Mobile" icon="phone-plus" color="#FF9800" onPress={() => goToPay({ type: 'recharge' })} />
                    <ActionCard title="Electricity" icon="lightning-bolt" color="#FFEB3B" onPress={() => goToPay({ type: 'electricity' })} />
                    <ActionCard title="DTH" icon="satellite-variant" color="#03A9F4" onPress={() => goToPay({ type: 'dth' })} />
                    <ActionCard title="More" icon="dots-grid" color="#9C27B0" onPress={() => navigation.navigate('History')} />
                </View>

                {/* Contacts Section — People */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>People</Text>
                    <TouchableOpacity onPress={loadContacts}>
                        <Text style={styles.seeAll}>Refresh</Text>
                    </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.contactsScroll}>
                    {contacts.length === 0 ? (
                        <TouchableOpacity style={[styles.contactCard, styles.allowContacts]} onPress={loadContacts}>
                            <View style={[styles.avatar, { backgroundColor: '#1E1E2E' }]}>
                                <MaterialCommunityIcons name="account-plus" size={24} color="#4FC3F7" />
                            </View>
                            <Text style={styles.contactName}>Enable</Text>
                        </TouchableOpacity>
                    ) : (
                        contacts.map((contact, i) => (
                            <TouchableOpacity
                                key={contact.id || i}
                                style={styles.contactCard}
                                onPress={() => goToPay({
                                    type: 'phone',
                                    contact: {
                                        name: contact.name,
                                        phone: contact.phoneNumbers?.[0]?.number
                                    }
                                })}
                            >
                                <View style={[styles.avatar, { backgroundColor: getContactColor(i) }]}>
                                    <Text style={styles.avatarText}>{getInitial(contact)}</Text>
                                </View>
                                <Text style={styles.contactName} numberOfLines={1}>
                                    {(contact.name || 'User').split(' ')[0]}
                                </Text>
                            </TouchableOpacity>
                        ))
                    )}
                </ScrollView>

                {/* Protection Banner */}
                <LinearGradient
                    colors={['rgba(79,195,247,0.15)', 'rgba(26,35,126,0.3)']}
                    style={styles.protectionBanner}
                >
                    <MaterialCommunityIcons name="shield-check" size={40} color="#4FC3F7" />
                    <View style={styles.bannerContent}>
                        <Text style={styles.bannerTitle}>3-Layer Protection Active</Text>
                        <Text style={styles.bannerDesc}>Pre-checks, Smart Routing & Saga Recovery</Text>
                    </View>
                    <TouchableOpacity onPress={() => navigation.navigate('HowItWorks')}>
                        <MaterialCommunityIcons name="chevron-right" size={24} color="#4FC3F7" />
                    </TouchableOpacity>
                </LinearGradient>

                {/* Quick Shortcuts */}
                <View style={styles.bottomButtons}>
                    <TouchableOpacity style={styles.minorBtn} onPress={() => navigation.navigate('Admin')}>
                        <MaterialCommunityIcons name="cog" size={20} color="#666" />
                        <Text style={styles.minorBtnText}>Admin Settings</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0A0A1A' },
    header: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, paddingTop: 50, marginBottom: 20,
    },
    welcomeText: { color: '#888', fontSize: 13, fontWeight: '500' },
    appName: { fontSize: 24, fontWeight: 'bold', color: '#FFF' },
    grievanceAlert: { marginTop: 20, borderRadius: 12, overflow: 'hidden', marginHorizontal: 20 },
    grievanceGradient: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10, borderWidth: 1, borderColor: 'rgba(255,109,0,0.2)' },
    grievanceText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
    shieldBadge: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E1E2E',
        paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 8,
    },
    pulseDot: { width: 6, height: 6, borderRadius: 3 },
    shieldLabel: { fontSize: 12, fontWeight: 'bold' },

    walletCard: {
        marginHorizontal: 20, padding: 20, borderRadius: 24, marginBottom: 15,
        elevation: 10, shadowColor: '#4A148C', shadowOpacity: 0.3, shadowRadius: 10,
    },
    walletInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
    balanceLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginBottom: 4 },
    balanceAmount: { color: '#FFF', fontSize: 32, fontWeight: 'bold' },
    walletFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    accountType: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
    addMoneyBtn: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },
    addMoneyText: { color: '#FFF', fontSize: 12, fontWeight: 'bold' },

    statsRow: {
        flexDirection: 'row', marginHorizontal: 20, marginBottom: 25,
        backgroundColor: '#161625', borderRadius: 16, padding: 14,
        borderWidth: 1, borderColor: '#1E1E2E',
    },
    statBox: { flex: 1, alignItems: 'center' },
    statBoxMiddle: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#1E1E2E' },
    statValue: { color: '#FFF', fontSize: 14, fontWeight: 'bold' },
    statLabel: { color: '#666', fontSize: 10, marginTop: 3 },

    searchBar: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#161625',
        marginHorizontal: 20, padding: 16, borderRadius: 16, marginBottom: 25,
        borderWidth: 1, borderColor: '#1E1E2E',
    },
    searchText: { color: '#666', fontSize: 14 },

    sectionHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, marginBottom: 15,
    },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
    seeAll: { color: '#4FC3F7', fontSize: 13 },

    actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, gap: 10, marginBottom: 25 },
    actionCard: { width: '22%', alignItems: 'center' },
    actionIconContainer: { width: 56, height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    actionLabel: { fontSize: 11, color: '#AAA', textAlign: 'center' },

    contactsScroll: { paddingLeft: 20, marginBottom: 25 },
    contactCard: { alignItems: 'center', marginRight: 20 },
    avatar: { width: 52, height: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    avatarText: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
    contactName: { color: '#888', fontSize: 12 },

    protectionBanner: {
        marginHorizontal: 20, padding: 20, borderRadius: 20,
        flexDirection: 'row', alignItems: 'center', marginBottom: 30,
        borderWidth: 1, borderColor: 'rgba(79,195,247,0.2)',
    },
    bannerContent: { flex: 1, marginLeft: 15 },
    bannerTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
    bannerDesc: { color: '#888', fontSize: 12, marginTop: 2 },

    bottomButtons: { alignItems: 'center', marginTop: 10 },
    minorBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, opacity: 0.5 },
    minorBtnText: { color: '#888', fontSize: 13 },

    // Smart Alerts
    alertsSection: { marginHorizontal: 20, marginBottom: 15 },
    alertsHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
    alertsTitle: { color: '#FFD600', fontSize: 12, fontWeight: 'bold' },
    alertCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#0F0F22', borderRadius: 10, padding: 12, marginBottom: 6, borderLeftWidth: 3 },
    alertText: { color: '#CCC', fontSize: 11, flex: 1 },
});

export default HomeScreen;
