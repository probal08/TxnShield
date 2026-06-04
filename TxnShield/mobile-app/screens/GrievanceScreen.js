import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    RefreshControl, Modal, TextInput, Alert, KeyboardAvoidingView, Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getTransactions, fileDispute, logIssue } from '../services/api';

// ─── T+5 logic (DEMO: each "day" = 60 seconds) ────────────────────────────────
const DEMO_DAY_MS = 60 * 1000;
const PENALTY_PER_DAY = 100;
const T5_DEADLINE_DAYS = 5;
const OVERNIGHT_RATE = 0.065; // 6.5% annual

const getT5Info = (timestamp) => {
    const start = new Date(timestamp).getTime();
    const now = Date.now();
    const elapsedDays = (now - start) / DEMO_DAY_MS;
    const daysLeft = Math.max(0, T5_DEADLINE_DAYS - elapsedDays);
    const penaltyDays = Math.max(0, elapsedDays - T5_DEADLINE_DAYS);
    const penalty = Math.floor(penaltyDays) * PENALTY_PER_DAY;
    const breached = elapsedDays >= T5_DEADLINE_DAYS;
    return { daysLeft: daysLeft.toFixed(1), penalty, breached, elapsedDays: elapsedDays.toFixed(1), realDays: elapsedDays };
};

// ─── Float Interest Calculator ──────────────────────────────────────────────────
const calcBankFloat = (amount, days) => {
    return (amount * OVERNIGHT_RATE * days / 365).toFixed(2);
};

// ─── Money Map per status ──────────────────────────────────────────────────────
const MONEY_MAPS = {
    REFUNDED: [
        { label: 'YOU', icon: 'account-circle', done: true },
        { label: 'SHIELD', icon: 'shield-check', done: true },
        { label: 'BANK', icon: 'bank', active: true, stuck: true },
        { label: 'NPCI', icon: 'swap-horizontal-circle', done: false },
        { label: 'RECEIVER', icon: 'account-cash', done: false },
    ],
    BLOCKED_BY_SHIELD: [
        { label: 'YOU', icon: 'account-circle', done: true },
        { label: 'SHIELD', icon: 'shield-check', done: true, blocked: true },
        { label: 'BANK', icon: 'bank', done: false },
        { label: 'NPCI', icon: 'swap-horizontal-circle', done: false },
        { label: 'RECEIVER', icon: 'account-cash', done: false },
    ],
    SUCCESS: [
        { label: 'YOU', icon: 'account-circle', done: true },
        { label: 'SHIELD', icon: 'shield-check', done: true },
        { label: 'BANK', icon: 'bank', done: true },
        { label: 'NPCI', icon: 'swap-horizontal-circle', done: true },
        { label: 'RECEIVER', icon: 'account-cash', done: true },
    ],
};

// ─── Issue Types ────────────────────────────────────────────────────────────────
const ISSUE_TYPES = [
    { key: 'atm_failed', label: 'ATM Cash Not Dispensed', icon: 'cash-remove', color: '#FF6D00' },
    { key: 'double_debit', label: 'Charged Twice', icon: 'cash-multiple', color: '#FF1744' },
    { key: 'wrong_transfer', label: 'Sent to Wrong Person', icon: 'account-switch', color: '#FFD600' },
    { key: 'refund_pending', label: 'Refund Not Received', icon: 'cash-refund', color: '#4FC3F7' },
    { key: 'fraud', label: 'Fraud / Scam', icon: 'alert-decagram', color: '#FF1744' },
];

// ═══════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════

function MoneyMap({ status }) {
    const steps = MONEY_MAPS[status] || MONEY_MAPS['REFUNDED'];
    return (
        <View style={styles.mapRow}>
            {steps.map((step, i) => (
                <React.Fragment key={step.label}>
                    <View style={styles.mapCol}>
                        <View style={[
                            styles.mapCircle,
                            step.done && styles.mapDone,
                            step.active && styles.mapActive,
                            step.blocked && styles.mapBlocked,
                        ]}>
                            <MaterialCommunityIcons
                                name={step.icon}
                                size={18}
                                color={step.done || step.active || step.blocked ? '#FFF' : '#333'}
                            />
                            {step.active && <View style={styles.pulseDot} />}
                        </View>
                        <Text style={[
                            styles.mapLabel,
                            step.stuck && { color: '#FF6D00', fontWeight: 'bold' },
                            step.blocked && { color: '#4FC3F7', fontWeight: 'bold' },
                        ]}>
                            {step.stuck ? '🔴 STUCK' : step.blocked ? '🛡️ STOPPED' : step.label}
                        </Text>
                    </View>
                    {i < steps.length - 1 && (
                        <View style={[styles.mapLine, step.done && styles.mapLineDone]} />
                    )}
                </React.Fragment>
            ))}
        </View>
    );
}

// ─── Auto-Escalation Pipeline ───────────────────────────────────────────────────
function EscalationPipeline({ timestamp, amount }) {
    const [info, setInfo] = useState(getT5Info(timestamp));
    const bankFloat = calcBankFloat(amount, info.realDays);

    useEffect(() => {
        const id = setInterval(() => setInfo(getT5Info(timestamp)), 3000);
        return () => clearInterval(id);
    }, [timestamp]);

    const steps = [
        { day: '0-2', label: 'Internal complaint filed with bank', icon: 'file-document-edit', reached: info.realDays >= 0 },
        { day: '3-4', label: 'Follow-up notice sent', icon: 'email-fast', reached: info.realDays >= 3 },
        { day: '5', label: 'T+5 Deadline — Final notice to bank', icon: 'alarm-light', reached: info.realDays >= 5, isDeadline: true },
        { day: '6+', label: 'RBI Ombudsman complaint generated', icon: 'gavel', reached: info.realDays >= 6, isEscalation: true },
        { day: '7+', label: 'Consumer Forum notice template ready', icon: 'scale-balance', reached: info.realDays >= 7, isEscalation: true },
    ];

    return (
        <View style={styles.escalationBox}>
            {/* Float Interest Calculator */}
            <View style={styles.floatCard}>
                <View style={styles.floatRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.floatTitle}>💰 Bank's Profit from YOUR Money</Text>
                        <Text style={styles.floatSub}>At {(OVERNIGHT_RATE * 100).toFixed(1)}% overnight lending rate</Text>
                    </View>
                    <Text style={styles.floatAmount}>₹{bankFloat}</Text>
                </View>
                {info.breached && (
                    <View style={styles.penaltyRow}>
                        <Text style={styles.penaltyLabel}>Your Compensation Due (₹{PENALTY_PER_DAY}/day):</Text>
                        <Text style={styles.penaltyAmount}>+₹{info.penalty}</Text>
                    </View>
                )}
            </View>

            {/* Escalation Timeline */}
            <Text style={styles.escalationTitle}>⚡ Auto-Escalation Pipeline</Text>
            {steps.map((s, i) => {
                const active = s.reached && (i === steps.length - 1 || !steps[i + 1].reached);
                return (
                    <View key={i} style={styles.escStep}>
                        <View style={[
                            styles.escDot,
                            s.reached && styles.escDotDone,
                            active && styles.escDotActive,
                            s.isDeadline && s.reached && styles.escDotDeadline,
                            s.isEscalation && s.reached && styles.escDotEscalation,
                        ]}>
                            <MaterialCommunityIcons name={s.icon} size={14} color={s.reached ? '#FFF' : '#444'} />
                        </View>
                        {i < steps.length - 1 && (
                            <View style={[styles.escLine, s.reached && styles.escLineDone]} />
                        )}
                        <View style={styles.escContent}>
                            <Text style={[styles.escDay, s.reached && { color: '#FFF' }]}>Day {s.day}</Text>
                            <Text style={[styles.escLabel, active && { color: '#FFD600', fontWeight: 'bold' }]}>{s.label}</Text>
                        </View>
                    </View>
                );
            })}

            {/* Status badge */}
            <View style={[styles.statusChip, info.breached ? styles.statusChipRed : styles.statusChipBlue]}>
                <MaterialCommunityIcons name={info.breached ? 'alarm-light' : 'timer-sand'} size={14} color={info.breached ? '#FF6D00' : '#4FC3F7'} />
                <Text style={[styles.statusChipText, { color: info.breached ? '#FF6D00' : '#4FC3F7' }]}>
                    {info.breached ? `T+5 BREACHED — Day ${info.elapsedDays}` : `Day ${info.elapsedDays} of 5 — ${info.daysLeft} left`}
                </Text>
            </View>
        </View>
    );
}

// ═══════════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════════
export default function GrievanceScreen() {
    const [transactions, setTransactions] = useState([]);
    const [refreshing, setRefreshing] = useState(false);
    const [filing, setFiling] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [issueType, setIssueType] = useState(null);
    const [issueAmount, setIssueAmount] = useState('');
    const [issueBank, setIssueBank] = useState('');
    const [issueDetails, setIssueDetails] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const load = async () => {
        try {
            const all = await getTransactions();
            const risky = all.filter(t =>
                t.status === 'REFUNDED' || t.status === 'BLOCKED_BY_SHIELD'
            );
            setTransactions(risky);
        } catch (e) {
            console.log('Grievance load failed:', e.message);
        }
    };

    // Auto-refresh when tab is focused
    useFocusEffect(useCallback(() => { load(); }, []));

    const handleFile = async (txn) => {
        setFiling(txn.txn_id);
        try {
            await fileDispute({
                txnId: txn.txn_id,
                amount: txn.amount,
                bank: txn.bank,
                reason: `User escalated: ${txn.status} transaction not resolved`,
            });
            Alert.alert('✅ Escalated', 'Dispute filed with NPCI Shield Registry!');
        } catch (e) {
            Alert.alert('Error', 'Filing failed. Please retry.');
        } finally {
            setFiling(null);
        }
    };

    const handleReportSubmit = async () => {
        if (!issueType) { Alert.alert('Select Issue Type'); return; }
        if (!issueAmount || parseFloat(issueAmount) <= 0) { Alert.alert('Enter Valid Amount'); return; }
        setSubmitting(true);
        try {
            const result = await logIssue({
                amount: parseFloat(issueAmount),
                bank: issueBank || 'Unknown',
                issueType: issueType.key,
                details: issueDetails || issueType.label,
            });
            Alert.alert('✅ Issue Logged', `${result.message}\n\nT+5 tracking has started.`);
            setShowModal(false);
            resetForm();
            load();
        } catch (e) {
            Alert.alert('Error', 'Could not log issue. Try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const resetForm = () => {
        setIssueType(null);
        setIssueAmount('');
        setIssueBank('');
        setIssueDetails('');
    };

    const getStatusLabel = (s) => ({
        REFUNDED: { label: 'Money Stuck at Bank', color: '#FF6D00', icon: 'bank-off' },
        BLOCKED_BY_SHIELD: { label: 'Blocked by TxnShield', color: '#4FC3F7', icon: 'shield-lock' },
    }[s] || { label: s, color: '#888', icon: 'help' });

    return (
        <View style={styles.container}>
            {/* Header */}
            <LinearGradient colors={['#0D0D2B', '#1A0A2E']} style={styles.header}>
                <View style={styles.headerTop}>
                    <MaterialCommunityIcons name="shield-alert" size={28} color="#FF6D00" />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text style={styles.title}>Money Tracker</Text>
                        <Text style={styles.subtitle}>RBI T+5 Penalty Monitor • NPCI Shield Registry</Text>
                    </View>
                </View>
                <View style={styles.legend}>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#00C853' }]} />
                        <Text style={styles.legendText}>Cleared</Text>
                    </View>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#FF6D00' }]} />
                        <Text style={styles.legendText}>Stuck at Bank</Text>
                    </View>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#4FC3F7' }]} />
                        <Text style={styles.legendText}>Shield Blocked</Text>
                    </View>
                </View>
            </LinearGradient>

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor="#4FC3F7" />}
            >
                {transactions.length === 0 ? (
                    <View style={styles.empty}>
                        <MaterialCommunityIcons name="check-decagram" size={70} color="#00C853" />
                        <Text style={styles.emptyTitle}>All Money Clear! 🎉</Text>
                        <Text style={styles.emptyDesc}>No stuck or blocked transactions.</Text>
                        <View style={styles.infoBox}>
                            <Text style={styles.infoBoxText}>💡 Tap the + button below to manually report an ATM failure, double debit, or fraud.</Text>
                        </View>
                    </View>
                ) : (
                    transactions.map((txn) => {
                        const meta = getStatusLabel(txn.status);
                        const isFiling = filing === txn.txn_id;
                        return (
                            <View key={txn.txn_id} style={styles.card}>
                                {/* Card Header */}
                                <View style={styles.cardHead}>
                                    <View style={[styles.statusBadge, { backgroundColor: meta.color + '22', borderColor: meta.color + '44' }]}>
                                        <MaterialCommunityIcons name={meta.icon} size={14} color={meta.color} />
                                        <Text style={[styles.statusLabel, { color: meta.color }]}>{meta.label}</Text>
                                    </View>
                                    <Text style={styles.txnAmt}>₹{txn.amount}</Text>
                                </View>

                                {/* Bank & TxnID */}
                                <Text style={styles.bankName}>{txn.bank} — {txn.receiver_name || 'Unknown'}</Text>
                                <Text style={styles.txnId}>TXN: {txn.txn_id}</Text>
                                <Text style={styles.txnTime}>{new Date(txn.timestamp).toLocaleString('en-IN')}</Text>

                                <View style={styles.divider} />

                                {/* Money Map */}
                                <Text style={styles.sectionLabel}>📍 Where is your money?</Text>
                                <MoneyMap status={txn.status} />

                                {/* Auto-Escalation Pipeline (replaces old PenaltyTicker) */}
                                <EscalationPipeline timestamp={txn.timestamp} amount={txn.amount} />

                                {/* Action */}
                                {txn.status === 'REFUNDED' && (
                                    <TouchableOpacity
                                        style={[styles.fileBtn, isFiling && styles.fileBtnDisabled]}
                                        onPress={() => handleFile(txn)}
                                        disabled={isFiling}
                                    >
                                        <MaterialCommunityIcons name="file-document-edit" size={16} color="#FFF" />
                                        <Text style={styles.fileBtnText}>
                                            {isFiling ? 'Filing...' : 'Escalate to NPCI Ombudsman'}
                                        </Text>
                                    </TouchableOpacity>
                                )}

                                <Text style={styles.footnote}>
                                    Per RBI Circular DPSS.CO.PD No.629: Bank must resolve within T+5 days or pay ₹100/day.
                                </Text>
                            </View>
                        );
                    })
                )}
                <View style={{ height: 80 }} />
            </ScrollView>

            {/* FAB — Report Issue */}
            <TouchableOpacity style={styles.fab} onPress={() => setShowModal(true)}>
                <LinearGradient colors={['#FF6D00', '#FF1744']} style={styles.fabGrad}>
                    <MaterialCommunityIcons name="plus" size={28} color="#FFF" />
                </LinearGradient>
            </TouchableOpacity>

            {/* Report Issue Modal */}
            <Modal visible={showModal} animationType="slide" transparent>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Report an Issue</Text>
                            <TouchableOpacity onPress={() => { setShowModal(false); resetForm(); }}>
                                <MaterialCommunityIcons name="close" size={24} color="#888" />
                            </TouchableOpacity>
                        </View>

                        {/* Issue Type Selector */}
                        <Text style={styles.modalLabel}>ISSUE TYPE</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeScroll}>
                            {ISSUE_TYPES.map(t => (
                                <TouchableOpacity
                                    key={t.key}
                                    style={[styles.typeChip, issueType?.key === t.key && { backgroundColor: t.color + '33', borderColor: t.color }]}
                                    onPress={() => setIssueType(t)}
                                >
                                    <MaterialCommunityIcons name={t.icon} size={18} color={issueType?.key === t.key ? t.color : '#888'} />
                                    <Text style={[styles.typeChipText, issueType?.key === t.key && { color: t.color }]}>{t.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        {/* Fields */}
                        <Text style={styles.modalLabel}>AMOUNT (₹)</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="e.g. 5000"
                            placeholderTextColor="#444"
                            keyboardType="numeric"
                            value={issueAmount}
                            onChangeText={setIssueAmount}
                        />

                        <Text style={styles.modalLabel}>BANK NAME</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="e.g. SBI, HDFC"
                            placeholderTextColor="#444"
                            value={issueBank}
                            onChangeText={setIssueBank}
                        />

                        <Text style={styles.modalLabel}>DETAILS (Optional)</Text>
                        <TextInput
                            style={[styles.modalInput, { height: 70, textAlignVertical: 'top' }]}
                            placeholder="ATM location, order ID, scammer UPI, etc."
                            placeholderTextColor="#444"
                            multiline
                            value={issueDetails}
                            onChangeText={setIssueDetails}
                        />

                        <TouchableOpacity
                            style={[styles.submitBtn, submitting && { opacity: 0.5 }]}
                            onPress={handleReportSubmit}
                            disabled={submitting}
                        >
                            <LinearGradient colors={['#FF6D00', '#FF1744']} style={styles.submitGrad}>
                                <Text style={styles.submitText}>{submitting ? 'Submitting...' : 'Log Issue & Start Tracking'}</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

// ═══════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#05050F' },
    header: { padding: 20, paddingTop: 50, paddingBottom: 15 },
    headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    title: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
    subtitle: { color: '#FF6D00', fontSize: 11, marginTop: 2 },
    legend: { flexDirection: 'row', gap: 16 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendText: { color: '#888', fontSize: 11 },

    scroll: { flex: 1 },
    scrollContent: { padding: 15, paddingBottom: 40 },

    card: {
        backgroundColor: '#0F0F22', borderRadius: 20, padding: 18,
        marginBottom: 16, borderWidth: 1, borderColor: '#1E1E35',
    },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
    statusLabel: { fontSize: 11, fontWeight: 'bold' },
    txnAmt: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
    bankName: { color: '#FFF', fontSize: 15, fontWeight: '600', marginBottom: 2 },
    txnId: { color: '#555', fontSize: 10, fontFamily: 'monospace' },
    txnTime: { color: '#444', fontSize: 10, marginTop: 1 },
    divider: { height: 1, backgroundColor: '#1E1E35', marginVertical: 15 },
    sectionLabel: { color: '#888', fontSize: 11, fontWeight: '600', marginBottom: 10, letterSpacing: 0.5 },

    // Money Map
    mapRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
    mapCol: { alignItems: 'center', minWidth: 52 },
    mapCircle: {
        width: 44, height: 44, borderRadius: 22, backgroundColor: '#1E1E35',
        alignItems: 'center', justifyContent: 'center', position: 'relative',
    },
    mapDone: { backgroundColor: '#00C853' },
    mapActive: { backgroundColor: '#FF6D00', shadowColor: '#FF6D00', shadowOpacity: 0.6, elevation: 8 },
    mapBlocked: { backgroundColor: '#4FC3F7' },
    pulseDot: { position: 'absolute', top: 2, right: 2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFD600' },
    mapLabel: { color: '#666', fontSize: 8, marginTop: 4, textAlign: 'center' },
    mapLine: { flex: 1, height: 2, backgroundColor: '#1E1E35', marginTop: -20, maxWidth: 20 },
    mapLineDone: { backgroundColor: '#00C853' },

    // Float Interest Calculator
    floatCard: {
        backgroundColor: '#0A0A2A', borderRadius: 12, padding: 14, marginBottom: 14,
        borderWidth: 1, borderColor: '#FFD60022',
    },
    floatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    floatTitle: { color: '#FFD600', fontSize: 12, fontWeight: 'bold' },
    floatSub: { color: '#666', fontSize: 9, marginTop: 2 },
    floatAmount: { color: '#FF6D00', fontSize: 18, fontWeight: 'bold' },
    penaltyRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#1E1E35' },
    penaltyLabel: { color: '#888', fontSize: 11 },
    penaltyAmount: { color: '#00C853', fontSize: 16, fontWeight: 'bold' },

    // Escalation Pipeline
    escalationBox: { marginBottom: 15 },
    escalationTitle: { color: '#FFF', fontSize: 12, fontWeight: 'bold', marginBottom: 12 },
    escStep: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 2 },
    escDot: {
        width: 30, height: 30, borderRadius: 15, backgroundColor: '#1E1E35',
        alignItems: 'center', justifyContent: 'center', marginRight: 10, zIndex: 2,
    },
    escDotDone: { backgroundColor: '#00C853' },
    escDotActive: { backgroundColor: '#FFD600', shadowColor: '#FFD600', shadowOpacity: 0.6, elevation: 6 },
    escDotDeadline: { backgroundColor: '#FF6D00' },
    escDotEscalation: { backgroundColor: '#FF1744' },
    escLine: { position: 'absolute', left: 14, top: 30, width: 2, height: 22, backgroundColor: '#1E1E35', zIndex: 1 },
    escLineDone: { backgroundColor: '#00C853' },
    escContent: { flex: 1, paddingBottom: 14 },
    escDay: { color: '#555', fontSize: 10, fontWeight: 'bold' },
    escLabel: { color: '#888', fontSize: 11, marginTop: 1 },

    statusChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginTop: 8, marginBottom: 10 },
    statusChipRed: { backgroundColor: '#FF6D0015', borderWidth: 1, borderColor: '#FF6D0033' },
    statusChipBlue: { backgroundColor: '#4FC3F715', borderWidth: 1, borderColor: '#4FC3F733' },
    statusChipText: { fontSize: 11, fontWeight: 'bold' },

    // Action
    fileBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: '#FF6D00', borderRadius: 12, padding: 14, marginBottom: 12,
    },
    fileBtnDisabled: { opacity: 0.5 },
    fileBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
    footnote: { color: '#333', fontSize: 9, lineHeight: 13, fontStyle: 'italic' },

    // Empty
    empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 30 },
    emptyTitle: { color: '#FFF', fontSize: 22, fontWeight: 'bold', marginTop: 20 },
    emptyDesc: { color: '#555', textAlign: 'center', marginTop: 10, lineHeight: 18 },
    infoBox: { marginTop: 25, backgroundColor: '#1A1A2E', borderRadius: 12, padding: 15, borderLeftWidth: 3, borderLeftColor: '#4FC3F7' },
    infoBoxText: { color: '#4FC3F7', fontSize: 12 },

    // FAB
    fab: { position: 'absolute', bottom: 20, right: 20 },
    fabGrad: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', elevation: 10, shadowColor: '#FF6D00', shadowOpacity: 0.4, shadowRadius: 10 },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: '#0F0F22', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
    modalLabel: { color: '#555', fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginTop: 14, marginBottom: 8 },
    typeScroll: { flexGrow: 0, marginBottom: 4 },
    typeChip: {
        flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10,
        borderRadius: 14, backgroundColor: '#1A1A2E', marginRight: 10, borderWidth: 1, borderColor: '#2A2A3E',
    },
    typeChipText: { color: '#888', fontSize: 12, fontWeight: '600' },
    modalInput: {
        backgroundColor: '#1A1A2E', borderRadius: 12, padding: 14, color: '#FFF', fontSize: 14,
        borderWidth: 1, borderColor: '#2A2A3E',
    },
    submitBtn: { marginTop: 20, borderRadius: 14, overflow: 'hidden' },
    submitGrad: { paddingVertical: 16, alignItems: 'center' },
    submitText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
});
