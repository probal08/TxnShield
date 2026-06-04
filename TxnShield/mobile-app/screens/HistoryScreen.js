import React, { useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, RefreshControl
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getTransactions, requestReversal } from '../services/api';

export default function HistoryScreen({ navigation }) {
    const [transactions, setTransactions] = useState([]);
    const [refreshing, setRefreshing] = useState(false);
    const [expandedId, setExpandedId] = useState(null);
    const [reversingId, setReversingId] = useState(null);

    const fetchTxns = async () => {
        try {
            const data = await getTransactions();
            // Filter out intermediate saga states
            const filtered = data.filter(t => t.status !== 'WALLET_DEBITED');
            setTransactions(filtered);
        } catch (e) {
            console.log('History fetch failed:', e.message);
        }
    };

    // Auto-refresh when tab is focused
    useFocusEffect(useCallback(() => { fetchTxns(); }, []));

    const handleReversal = async (txn) => {
        Alert.alert(
            '🔄 Request Reversal',
            `Request reversal of ₹${txn.amount} from ${txn.receiver_name || 'recipient'}?\n\nIf unresolved in 48 hours, this will auto-escalate to NPCI.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Request', onPress: async () => {
                        setReversingId(txn.txn_id);
                        try {
                            const result = await requestReversal(txn.txn_id, 'Wrong recipient / Incorrect amount');
                            Alert.alert('✅ Reversal Requested', result.message);
                        } catch (e) {
                            Alert.alert('Error', 'Could not submit reversal request.');
                        } finally {
                            setReversingId(null);
                        }
                    }
                }
            ]
        );
    };

    const getStatusConfig = (status) => {
        switch (status) {
            case 'SUCCESS': return { color: '#00C853', icon: 'check-circle', label: 'Success' };
            case 'REFUNDED': return { color: '#FF6D00', icon: 'cash-refund', label: 'Refunded' };
            case 'BLOCKED_BY_SHIELD': return { color: '#4FC3F7', icon: 'shield-lock', label: 'Blocked' };
            default: return { color: '#888', icon: 'help-circle', label: status };
        }
    };

    const renderItem = ({ item }) => {
        const cfg = getStatusConfig(item.status);
        const isExpanded = expandedId === item.txn_id;
        const isReversing = reversingId === item.txn_id;
        // Parse proof from channel field if it contains proof data (for demo)
        const hasProof = item.bank && item.channel;

        return (
            <TouchableOpacity
                style={styles.card}
                activeOpacity={0.8}
                onPress={() => setExpandedId(isExpanded ? null : item.txn_id)}
            >
                {/* Main Row */}
                <View style={styles.row}>
                    <View style={[styles.iconBg, { backgroundColor: cfg.color + '15' }]}>
                        <MaterialCommunityIcons name={cfg.icon} size={20} color={cfg.color} />
                    </View>
                    <View style={styles.info}>
                        <Text style={styles.name}>{item.receiver_name || 'Recipient'}</Text>
                        <Text style={styles.meta}>{item.bank} • {item.channel} • {new Date(item.timestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                    </View>
                    <View style={styles.amtCol}>
                        <Text style={[styles.amount, { color: cfg.color }]}>
                            {item.status === 'REFUNDED' ? '+' : '-'}₹{item.amount}
                        </Text>
                        <View style={[styles.statusTag, { backgroundColor: cfg.color + '15' }]}>
                            <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.label}</Text>
                        </View>
                    </View>
                </View>

                {/* Expanded: Proof Vault + Actions */}
                {isExpanded && (
                    <View style={styles.expanded}>
                        <View style={styles.divider} />

                        {/* Proof Vault */}
                        <View style={styles.proofSection}>
                            <View style={styles.proofHeader}>
                                <MaterialCommunityIcons name="shield-lock" size={16} color="#4FC3F7" />
                                <Text style={styles.proofTitle}>Transaction Proof Vault</Text>
                            </View>

                            <View style={styles.proofGrid}>
                                <View style={styles.proofItem}>
                                    <Text style={styles.proofLabel}>TXN ID</Text>
                                    <Text style={styles.proofValue}>{item.txn_id}</Text>
                                </View>
                                <View style={styles.proofItem}>
                                    <Text style={styles.proofLabel}>Bank</Text>
                                    <Text style={styles.proofValue}>{item.bank || 'N/A'}</Text>
                                </View>
                                <View style={styles.proofItem}>
                                    <Text style={styles.proofLabel}>Channel</Text>
                                    <Text style={styles.proofValue}>{item.channel || 'N/A'}</Text>
                                </View>
                                <View style={styles.proofItem}>
                                    <Text style={styles.proofLabel}>Amount</Text>
                                    <Text style={styles.proofValue}>₹{item.amount}</Text>
                                </View>
                                <View style={styles.proofItem}>
                                    <Text style={styles.proofLabel}>Receiver</Text>
                                    <Text style={styles.proofValue}>{item.receiver_name || 'N/A'}</Text>
                                </View>
                                <View style={styles.proofItem}>
                                    <Text style={styles.proofLabel}>Status</Text>
                                    <Text style={[styles.proofValue, { color: cfg.color }]}>{cfg.label}</Text>
                                </View>
                                <View style={styles.proofItem}>
                                    <Text style={styles.proofLabel}>Timestamp</Text>
                                    <Text style={styles.proofValue}>{new Date(item.timestamp).toLocaleString('en-IN')}</Text>
                                </View>
                            </View>

                            <Text style={styles.proofFooter}>🔐 This proof snapshot was captured by TxnShield at the time of transaction.</Text>
                        </View>

                        {/* Actions */}
                        <View style={styles.actionRow}>
                            {item.status === 'SUCCESS' && (
                                <TouchableOpacity
                                    style={[styles.reversalBtn, isReversing && { opacity: 0.5 }]}
                                    onPress={() => handleReversal(item)}
                                    disabled={isReversing}
                                >
                                    <MaterialCommunityIcons name="undo-variant" size={16} color="#FFD600" />
                                    <Text style={styles.reversalText}>{isReversing ? 'Requesting...' : 'Request Reversal'}</Text>
                                </TouchableOpacity>
                            )}
                            {(item.status === 'REFUNDED' || item.status === 'BLOCKED_BY_SHIELD') && (
                                <TouchableOpacity
                                    style={styles.trackBtn}
                                    onPress={() => navigation.navigate('Track')}
                                >
                                    <MaterialCommunityIcons name="radar" size={16} color="#FF6D00" />
                                    <Text style={styles.trackText}>Track & Resolve</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient colors={['#0D0D2B', '#1A0A2E']} style={styles.header}>
                <MaterialCommunityIcons name="history" size={24} color="#4FC3F7" />
                <Text style={styles.headerTitle}>Transaction History</Text>
                <Text style={styles.headerSub}>Tap any transaction to view proof vault</Text>
            </LinearGradient>

            <FlatList
                data={transactions}
                keyExtractor={(item) => item.txn_id}
                renderItem={renderItem}
                contentContainerStyle={styles.list}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await fetchTxns(); setRefreshing(false); }} tintColor="#4FC3F7" />}
                ListEmptyComponent={
                    <View style={styles.empty}>
                        <MaterialCommunityIcons name="cash-clock" size={60} color="#333" />
                        <Text style={styles.emptyText}>No transactions yet</Text>
                        <Text style={styles.emptyDesc}>Make a payment to see it here.</Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#05050F' },
    header: { padding: 20, paddingTop: 50, paddingBottom: 15 },
    headerTitle: { color: '#FFF', fontSize: 22, fontWeight: 'bold', marginTop: 8 },
    headerSub: { color: '#666', fontSize: 11, marginTop: 4 },

    list: { padding: 15, paddingBottom: 30 },

    card: {
        backgroundColor: '#0F0F22', borderRadius: 16, padding: 16,
        marginBottom: 10, borderWidth: 1, borderColor: '#1E1E35',
    },
    row: { flexDirection: 'row', alignItems: 'center' },
    iconBg: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
    info: { flex: 1, marginLeft: 12 },
    name: { color: '#FFF', fontSize: 14, fontWeight: '600' },
    meta: { color: '#555', fontSize: 10, marginTop: 3 },
    amtCol: { alignItems: 'flex-end' },
    amount: { fontSize: 16, fontWeight: 'bold' },
    statusTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginTop: 4 },
    statusText: { fontSize: 9, fontWeight: 'bold' },

    // Expanded Section
    expanded: { marginTop: 10 },
    divider: { height: 1, backgroundColor: '#1E1E35', marginBottom: 12 },

    // Proof Vault
    proofSection: { backgroundColor: '#0A0A2A', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#4FC3F722' },
    proofHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    proofTitle: { color: '#4FC3F7', fontSize: 12, fontWeight: 'bold' },
    proofGrid: { gap: 8 },
    proofItem: { flexDirection: 'row', justifyContent: 'space-between' },
    proofLabel: { color: '#555', fontSize: 11 },
    proofValue: { color: '#CCC', fontSize: 11, fontWeight: '600', maxWidth: '60%', textAlign: 'right' },
    proofFooter: { color: '#333', fontSize: 9, fontStyle: 'italic', marginTop: 10 },

    // Action Buttons
    actionRow: { flexDirection: 'row', gap: 10 },
    reversalBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        backgroundColor: '#FFD60015', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#FFD60033',
    },
    reversalText: { color: '#FFD600', fontSize: 12, fontWeight: 'bold' },
    trackBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        backgroundColor: '#FF6D0015', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#FF6D0033',
    },
    trackText: { color: '#FF6D00', fontSize: 12, fontWeight: 'bold' },

    // Empty
    empty: { alignItems: 'center', paddingTop: 80 },
    emptyText: { color: '#555', fontSize: 16, marginTop: 10 },
    emptyDesc: { color: '#333', fontSize: 12, marginTop: 4 },
});
