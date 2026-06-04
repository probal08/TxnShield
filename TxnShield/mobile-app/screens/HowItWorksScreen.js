import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, Share } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const TABS = ['How It Works', 'Your Rights', 'Templates'];

// ─── Content Data ───────────────────────────────────────────────────────────────
const HOW_STEPS = [
    { title: 'Real-time Health Monitoring', desc: 'TxnShield pings bank servers and NPCI systems every 3 seconds to detect outages before you pay.', icon: 'pulse', color: '#4FC3F7' },
    { title: 'Pre-Pay Risk Score', desc: 'Before you pay, see the Shield Score, success rate, and speed of each route. Choose the safest one.', icon: 'shield-star', color: '#00C853' },
    { title: 'Saga Pattern Protection', desc: 'If a payment fails mid-way, TxnShield triggers an instant refund so your money is never stuck.', icon: 'shield-sync', color: '#FFD600' },
    { title: 'Auto-Escalation Pipeline', desc: 'If money gets stuck, TxnShield auto-escalates: Bank → RBI → Consumer Forum, day by day.', icon: 'trending-up', color: '#FF6D00' },
    { title: 'Transaction Proof Vault', desc: 'Every transaction is recorded with bank health, routing decision, and saga steps — irrefutable proof.', icon: 'shield-lock', color: '#FF1744' },
];

const RIGHTS = [
    {
        title: 'T+5 Auto-Reversal',
        circular: 'DPSS.CO.PD No.629/02.01.014/2019',
        desc: 'If a transaction fails and money is debited, the bank MUST reverse it within T+5 calendar days. After that, the bank pays YOU ₹100/day as compensation — automatically, without you asking.',
        icon: 'alarm-light',
        color: '#FF6D00',
    },
    {
        title: 'Zero Liability Protection',
        circular: 'RBI/2017-18/15 (DPSS.CO.PD No.1417)',
        desc: 'If an unauthorized transaction happens on your account and you report it within 3 working days, your liability is ZERO. The bank must refund the full amount within 10 days.',
        icon: 'shield-check',
        color: '#00C853',
    },
    {
        title: 'RBI Ombudsman Access',
        circular: 'Integrated Ombudsman Scheme 2021',
        desc: 'If your bank doesn\'t resolve your complaint within 30 days, you can escalate to the RBI Ombudsman for FREE. File online at cms.rbi.org.in.',
        icon: 'gavel',
        color: '#4FC3F7',
    },
    {
        title: 'Auto-Debit Mandate Control',
        circular: 'DPSS.CO.RPPD.No.517/04.07.005',
        desc: 'Banks MUST get your explicit e-mandate for recurring debits. You can revoke any auto-debit anytime. Banks must notify you before each debit.',
        icon: 'calendar-remove',
        color: '#FFD600',
    },
    {
        title: 'Cooling-Off Period',
        circular: 'Various RBI & TRAI Guidelines',
        desc: 'For certain financial products and services, you have a cooling-off period (typically 24-48 hours) during which you can cancel without penalty.',
        icon: 'timer-sand',
        color: '#9C27B0',
    },
];

const TEMPLATES = [
    {
        title: 'T+5 Penalty Claim',
        body: `To,\nThe Nodal Officer,\n[BANK NAME]\n\nSubject: Claim for compensation under RBI Circular DPSS.CO.PD No.629\n\nDear Sir/Madam,\n\nI made a transaction on [DATE] for ₹[AMOUNT] via [UPI/IMPS/ATM]. The transaction failed but my account was debited. The amount has NOT been reversed within T+5 calendar days.\n\nAs per RBI guidelines, I am entitled to ₹100/day compensation for each day of delay beyond T+5.\n\nTransaction ID: [TXN_ID]\nAmount: ₹[AMOUNT]\nDate: [DATE]\nDays overdue: [DAYS]\nCompensation due: ₹[PENALTY]\n\nPlease process the reversal and compensation immediately.\n\nRegards,\n[YOUR NAME]`,
        icon: 'cash-clock',
        color: '#FF6D00',
    },
    {
        title: 'Unauthorized Transaction',
        body: `To,\nThe Nodal Officer,\n[BANK NAME]\n\nSubject: Report of Unauthorized Transaction — Zero Liability Claim\n\nDear Sir/Madam,\n\nI noticed an unauthorized transaction on my account:\n\nTransaction ID: [TXN_ID]\nAmount: ₹[AMOUNT]\nDate: [DATE]\n\nI am reporting this within 3 working days as required. As per RBI Circular RBI/2017-18/15, my liability is ZERO and the bank must credit the disputed amount within 10 working days.\n\nPlease investigate and reverse the amount immediately.\n\nRegards,\n[YOUR NAME]`,
        icon: 'alert-decagram',
        color: '#FF1744',
    },
    {
        title: 'ATM Cash Not Dispensed',
        body: `To,\nThe Nodal Officer,\n[BANK NAME]\n\nSubject: ATM Transaction Failed — Cash Not Dispensed\n\nDear Sir/Madam,\n\nI attempted to withdraw cash from ATM on [DATE]:\n\nATM Location: [LOCATION]\nAmount Debited: ₹[AMOUNT]\nCash Dispensed: NIL\nReference Number: [REF_NO]\n\nAs per RBI guidelines, the amount must be reversed within T+5 days or compensation of ₹100/day applies.\n\nPlease reverse the debited amount immediately.\n\nRegards,\n[YOUR NAME]`,
        icon: 'cash-remove',
        color: '#4FC3F7',
    },
];

const HowItWorksScreen = () => {
    const [activeTab, setActiveTab] = useState(0);

    const shareTemplate = async (template) => {
        try {
            await Share.share({ message: template.body, title: template.title });
        } catch (e) {
            console.log('Share failed:', e);
        }
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0A0A1A" />

            {/* Tab Bar */}
            <View style={styles.tabBar}>
                {TABS.map((tab, i) => (
                    <TouchableOpacity
                        key={tab}
                        style={[styles.tab, activeTab === i && styles.tabActive]}
                        onPress={() => setActiveTab(i)}
                    >
                        <Text style={[styles.tabText, activeTab === i && styles.tabTextActive]}>{tab}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <ScrollView contentContainerStyle={styles.scroll}>

                {/* Tab 0: How It Works */}
                {activeTab === 0 && (
                    <>
                        <View style={styles.header}>
                            <Text style={styles.title}>The TxnShield Advantage</Text>
                            <Text style={styles.subtitle}>How we protect every single rupee you send</Text>
                        </View>
                        {HOW_STEPS.map((step, idx) => (
                            <View key={idx} style={styles.stepCard}>
                                <View style={styles.stepLeft}>
                                    <View style={[styles.stepIconContainer, { backgroundColor: step.color + '15' }]}>
                                        <MaterialCommunityIcons name={step.icon} size={28} color={step.color} />
                                    </View>
                                    {idx < HOW_STEPS.length - 1 && <View style={styles.connector} />}
                                </View>
                                <View style={styles.stepContent}>
                                    <Text style={[styles.stepTitle, { color: step.color }]}>{step.title}</Text>
                                    <Text style={styles.stepDesc}>{step.desc}</Text>
                                </View>
                            </View>
                        ))}
                        <LinearGradient colors={['#1A237E', '#4A148C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.trustBanner}>
                            <MaterialCommunityIcons name="shield-check" size={32} color="#FFF" />
                            <View>
                                <Text style={styles.trustTitle}>Zero-Stuck Guarantee</Text>
                                <Text style={styles.trustSub}>Money reaches safely or stays in your wallet.</Text>
                            </View>
                        </LinearGradient>
                    </>
                )}

                {/* Tab 1: Your Rights */}
                {activeTab === 1 && (
                    <>
                        <View style={styles.header}>
                            <Text style={styles.title}>Know Your Rights</Text>
                            <Text style={styles.subtitle}>Every Indian bank customer has these legal protections</Text>
                        </View>
                        {RIGHTS.map((right, idx) => (
                            <View key={idx} style={styles.rightCard}>
                                <View style={[styles.rightIcon, { backgroundColor: right.color + '15' }]}>
                                    <MaterialCommunityIcons name={right.icon} size={24} color={right.color} />
                                </View>
                                <Text style={[styles.rightTitle, { color: right.color }]}>{right.title}</Text>
                                <Text style={styles.rightCircular}>{right.circular}</Text>
                                <Text style={styles.rightDesc}>{right.desc}</Text>
                            </View>
                        ))}
                    </>
                )}

                {/* Tab 2: Complaint Templates */}
                {activeTab === 2 && (
                    <>
                        <View style={styles.header}>
                            <Text style={styles.title}>Complaint Templates</Text>
                            <Text style={styles.subtitle}>One-tap share — pre-filled with RBI format</Text>
                        </View>
                        {TEMPLATES.map((tmpl, idx) => (
                            <View key={idx} style={styles.templateCard}>
                                <View style={styles.templateHeader}>
                                    <MaterialCommunityIcons name={tmpl.icon} size={20} color={tmpl.color} />
                                    <Text style={[styles.templateTitle, { color: tmpl.color }]}>{tmpl.title}</Text>
                                </View>
                                <Text style={styles.templateBody} numberOfLines={6}>{tmpl.body}</Text>
                                <TouchableOpacity style={[styles.shareBtn, { borderColor: tmpl.color + '44' }]} onPress={() => shareTemplate(tmpl)}>
                                    <MaterialCommunityIcons name="share-variant" size={16} color={tmpl.color} />
                                    <Text style={[styles.shareBtnText, { color: tmpl.color }]}>Copy & Share</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                    </>
                )}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0A0A1A' },
    scroll: { padding: 24, paddingBottom: 60 },
    header: { marginBottom: 30, marginTop: 10 },
    title: { fontSize: 26, fontWeight: 'bold', color: '#FFF' },
    subtitle: { fontSize: 13, color: '#666', marginTop: 8 },

    // Tab Bar
    tabBar: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 10, gap: 8 },
    tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12, backgroundColor: '#0F0F22' },
    tabActive: { backgroundColor: '#1A237E' },
    tabText: { color: '#666', fontSize: 12, fontWeight: '600' },
    tabTextActive: { color: '#FFF' },

    // How It Works
    stepCard: { flexDirection: 'row', gap: 20, marginBottom: 5 },
    stepLeft: { alignItems: 'center', width: 50 },
    stepIconContainer: { width: 50, height: 50, borderRadius: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
    connector: { width: 2, flex: 1, backgroundColor: '#1E1E2E', marginVertical: 10 },
    stepContent: { flex: 1, paddingTop: 5, paddingBottom: 40 },
    stepTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
    stepDesc: { fontSize: 13, color: '#888', lineHeight: 22 },

    trustBanner: { flexDirection: 'row', alignItems: 'center', gap: 15, padding: 24, borderRadius: 24, marginTop: 20 },
    trustTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    trustSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },

    // Rights
    rightCard: {
        backgroundColor: '#0F0F22', borderRadius: 16, padding: 18,
        marginBottom: 14, borderWidth: 1, borderColor: '#1E1E35',
    },
    rightIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    rightTitle: { fontSize: 17, fontWeight: 'bold', marginBottom: 4 },
    rightCircular: { color: '#444', fontSize: 10, fontFamily: 'monospace', marginBottom: 10 },
    rightDesc: { color: '#999', fontSize: 13, lineHeight: 21 },

    // Templates
    templateCard: {
        backgroundColor: '#0F0F22', borderRadius: 16, padding: 18,
        marginBottom: 14, borderWidth: 1, borderColor: '#1E1E35',
    },
    templateHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    templateTitle: { fontSize: 15, fontWeight: 'bold' },
    templateBody: { color: '#666', fontSize: 11, lineHeight: 16, fontFamily: 'monospace', marginBottom: 12 },
    shareBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        paddingVertical: 10, borderRadius: 10, borderWidth: 1,
    },
    shareBtnText: { fontSize: 12, fontWeight: 'bold' },
});

export default HowItWorksScreen;
