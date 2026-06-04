import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, ScrollView, StatusBar, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getRecommendations, getWallet } from '../services/api';
import ProcessingScreen from '../components/ProcessingScreen';

// ─── Type-specific form configurations ──────────────────────────────────────
const PAY_TYPE_CONFIG = {
    phone: {
        title: 'Send to Phone',
        icon: 'cellphone',
        color: '#4FC3F7',
        fields: [
            { key: 'phone', label: 'Mobile Number', placeholder: 'Enter 10-digit mobile number', icon: 'cellphone', keyboardType: 'phone-pad' },
            { key: 'name', label: 'Receiver Name', placeholder: 'Enter receiver name', icon: 'account-outline', keyboardType: 'default' },
        ],
    },
    bank: {
        title: 'Bank Transfer',
        icon: 'bank',
        color: '#FFD600',
        fields: [
            { key: 'accountNumber', label: 'Account Number', placeholder: 'Enter bank account number', icon: 'bank-outline', keyboardType: 'numeric' },
            { key: 'ifsc', label: 'IFSC Code', placeholder: 'Enter IFSC code (e.g. SBIN0001234)', icon: 'card-text-outline', keyboardType: 'default', autoCapitalize: 'characters' },
            { key: 'name', label: 'Beneficiary Name', placeholder: 'Enter account holder name', icon: 'account-outline', keyboardType: 'default' },
        ],
    },
    upi: {
        title: 'Pay via UPI',
        icon: 'flash',
        color: '#E91E63',
        fields: [
            { key: 'upiId', label: 'UPI ID', placeholder: 'Enter UPI ID (e.g. name@upi)', icon: 'at', keyboardType: 'email-address' },
            { key: 'name', label: 'Receiver Name', placeholder: 'Enter receiver name', icon: 'account-outline', keyboardType: 'default' },
        ],
    },
    self: {
        title: 'Self Transfer',
        icon: 'account-arrow-left',
        color: '#00C853',
        fields: [],  // No fields — pre-filled
    },
    recharge: {
        title: 'Mobile Recharge',
        icon: 'phone-plus',
        color: '#FF9800',
        fields: [
            { key: 'phone', label: 'Mobile Number', placeholder: 'Enter mobile number to recharge', icon: 'cellphone', keyboardType: 'phone-pad' },
            { key: 'operator', label: 'Operator', placeholder: 'e.g. Jio, Airtel, Vi, BSNL', icon: 'sim-outline', keyboardType: 'default' },
        ],
    },
    electricity: {
        title: 'Electricity Bill',
        icon: 'lightning-bolt',
        color: '#FFEB3B',
        fields: [
            { key: 'consumerNumber', label: 'Consumer Number', placeholder: 'Enter consumer / service number', icon: 'pound', keyboardType: 'default' },
            { key: 'provider', label: 'Electricity Provider', placeholder: 'e.g. TNEB, BESCOM, MSEB', icon: 'transmission-tower', keyboardType: 'default' },
            { key: 'name', label: 'Account Holder Name', placeholder: 'Enter name on bill', icon: 'account-outline', keyboardType: 'default' },
        ],
    },
    dth: {
        title: 'DTH Recharge',
        icon: 'satellite-variant',
        color: '#03A9F4',
        fields: [
            { key: 'subscriberId', label: 'Subscriber ID', placeholder: 'Enter DTH subscriber ID', icon: 'satellite-variant', keyboardType: 'numeric' },
            { key: 'provider', label: 'DTH Provider', placeholder: 'e.g. Tata Play, Airtel DTH, Dish TV', icon: 'television', keyboardType: 'default' },
        ],
    },
};

const PaymentScreen = ({ navigation, route }) => {
    const contact = route.params?.contact || null;
    const payType = route.params?.type || 'phone';
    const config = PAY_TYPE_CONFIG[payType] || PAY_TYPE_CONFIG.phone;

    // Form field values (dynamic based on type)
    const [fieldValues, setFieldValues] = useState({});
    const [amount, setAmount] = useState('');
    const [step, setStep] = useState(1);
    const [recommendations, setRecommendations] = useState([]);
    const [selectedOption, setSelectedOption] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [selfName, setSelfName] = useState('');

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    // ─── CRITICAL FIX: Reset form every time this screen gains focus ─────
    useFocusEffect(
        useCallback(() => {
            // Build initial field values from contact or empty
            const initial = {};
            if (contact && payType === 'phone') {
                initial.phone = contact.phone || '';
                initial.name = contact.name || '';
            }
            config.fields.forEach(f => {
                if (!initial[f.key]) initial[f.key] = '';
            });

            setFieldValues(initial);
            setAmount('');
            setRecommendations([]);
            setSelectedOption(null);
            setResult(null);
            setProcessing(false);
            setLoading(false);

            // If contact was passed, skip to step 2 (amount)
            if (contact && contact.name) {
                setStep(2);
            } else if (payType === 'self') {
                // For self transfer, load wallet info and go to amount directly
                loadSelfInfo();
                setStep(2);
            } else {
                setStep(1);
            }
        }, [route.params?.contact, route.params?.type])
    );

    const loadSelfInfo = async () => {
        try {
            const wallet = await getWallet();
            setSelfName(wallet.name || 'Self');
        } catch {
            setSelfName('Self');
        }
    };

    useEffect(() => {
        fadeAnim.setValue(0);
        slideAnim.setValue(20);
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true })
        ]).start();
    }, [step]);

    const updateField = (key, value) => {
        setFieldValues(prev => ({ ...prev, [key]: value }));
    };

    const getReceiverName = () => {
        if (payType === 'self') return selfName || 'Self Account';
        return fieldValues.name || fieldValues.operator || fieldValues.provider || 'Recipient';
    };

    const getReceiverIdentifier = () => {
        if (payType === 'phone' || payType === 'recharge') return fieldValues.phone || '';
        if (payType === 'bank') return fieldValues.accountNumber || '';
        if (payType === 'upi') return fieldValues.upiId || '';
        if (payType === 'electricity') return fieldValues.consumerNumber || '';
        if (payType === 'dth') return fieldValues.subscriberId || '';
        if (payType === 'self') return 'Self';
        return '';
    };

    const proceedToAmount = () => {
        if (payType !== 'self') {
            // Validate at least the first field is filled
            const firstField = config.fields[0];
            if (firstField && !fieldValues[firstField.key]?.trim()) {
                Alert.alert("Required", `Please enter ${firstField.label.toLowerCase()}`);
                return;
            }
        }
        setStep(2);
    };

    const fetchRouting = async (val) => {
        const amtToUse = val || amount;
        setAmount(amtToUse);
        const amt = parseFloat(amtToUse);
        if (!amt || amt <= 0) {
            Alert.alert("Error", "Please enter a valid amount");
            return;
        }
        setLoading(true);
        try {
            const data = await getRecommendations(amt);
            const bestPerBank = [];
            const seen = {};
            for (const route of data) {
                if (!seen[route.bank]) {
                    seen[route.bank] = true;
                    bestPerBank.push(route);
                }
            }
            setRecommendations(bestPerBank);
            if (bestPerBank.length > 0) setSelectedOption(bestPerBank[0]);
            setStep(3);
        } catch (e) {
            Alert.alert("Connection Error", "Could not reach the server.\n\nMake sure:\n• Backend is running (node server.js)\n• Phone and PC are on same WiFi\n• IP address in api.js matches your PC");
        } finally {
            setLoading(false);
        }
    };

    const handlePay = async () => {
        if (!selectedOption || !amount) return;
        setProcessing(true);
    };

    const onPaymentComplete = (paymentResult) => {
        setResult(paymentResult);
        setProcessing(false);
        setStep(4);
    };

    const getRiskColor = (level) => {
        switch (level) {
            case 'HIGH': return '#FF1744';
            case 'MEDIUM': return '#FFD600';
            default: return '#00C853';
        }
    };

    const resetForm = () => {
        const initial = {};
        config.fields.forEach(f => { initial[f.key] = ''; });
        setFieldValues(initial);
        setStep(1);
        setAmount('');
        setRecommendations([]);
        setSelectedOption(null);
        setResult(null);
        if (payType === 'self') {
            loadSelfInfo();
            setStep(2);
        }
    };

    // ═══════════════════════════════════════════════════
    // PROCESSING SCREEN
    // ═══════════════════════════════════════════════════
    if (processing) {
        return (
            <ProcessingScreen
                amount={parseFloat(amount)}
                bank={selectedOption.bank}
                channel={selectedOption.channel}
                receiverName={getReceiverName()}
                onComplete={onPaymentComplete}
            />
        );
    }

    // ═══════════════════════════════════════════════════
    // RESULT SCREEN (Step 4)
    // ═══════════════════════════════════════════════════
    if (step === 4 && result) {
        const isSuccess = result.success === true;
        const isBlocked = result.blocked === true;
        const isRefund = !isSuccess && !isBlocked;

        const resultColor = isSuccess ? '#00C853' : isBlocked ? '#4FC3F7' : '#FFD600';
        const resultIcon = isSuccess ? 'check-circle' : isBlocked ? 'shield-lock' : 'cached';
        const resultLabel = isSuccess ? 'Payment Successful' : isBlocked ? 'Payment Protected' : 'Auto-Refunded';

        return (
            <View style={styles.container}>
                <StatusBar barStyle="light-content" backgroundColor="#0A0A1A" />
                <ScrollView contentContainerStyle={styles.resultContainer} showsVerticalScrollIndicator={false}>
                    <View style={styles.resultHeader}>
                        <View style={[styles.resultIconBg, { backgroundColor: resultColor + '15' }]}>
                            <MaterialCommunityIcons name={resultIcon} size={80} color={resultColor} />
                        </View>
                        <Text style={[styles.resultTitle, { color: resultColor }]}>{resultLabel}</Text>
                        <Text style={styles.resultAmount}>₹{parseFloat(amount).toLocaleString('en-IN')}</Text>
                        <Text style={styles.resultReceiver}>to {getReceiverName()}</Text>
                    </View>

                    {/* Transaction Detail Card */}
                    <LinearGradient colors={['#1E1E2E', '#161625']} style={styles.messageCard}>
                        <Text style={styles.messageText}>{result.data?.message || 'Transaction processed.'}</Text>
                        {result.data?.txnId && <Text style={styles.txnId}>Txn ID: {result.data.txnId}</Text>}
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Type</Text>
                            <Text style={styles.detailValue}>{config.title}</Text>
                        </View>
                        {getReceiverIdentifier() !== 'Self' && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>To</Text>
                                <Text style={styles.detailValue}>{getReceiverIdentifier()}</Text>
                            </View>
                        )}
                    </LinearGradient>

                    {/* Saga Timeline */}
                    {result.sagaSteps && result.sagaSteps.length > 0 && (
                        <View style={styles.timelineSection}>
                            <Text style={styles.timelineTitle}>Transaction Saga Steps</Text>
                            {result.sagaSteps.map((s, i) => (
                                <View key={i} style={styles.timelineRow}>
                                    <View style={styles.timelineLine}>
                                        <View style={[styles.timelineDot, { backgroundColor: s.success ? '#00C853' : '#FF1744' }]} />
                                        {i < result.sagaSteps.length - 1 && <View style={styles.timelineConnector} />}
                                    </View>
                                    <View style={styles.timelineContent}>
                                        <Text style={styles.timelineLabel}>{s.label}</Text>
                                        <Text style={styles.timelineTime}>{s.time}</Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}

                    <TouchableOpacity style={styles.shieldInfoBox}>
                        <MaterialCommunityIcons name="information-outline" size={20} color="#4FC3F7" />
                        <Text style={styles.shieldInfoText}>
                            {isSuccess ? 'Verified bank health before processing.' : 'TxnShield prevented money from being stuck.'}
                        </Text>
                    </TouchableOpacity>

                    <View style={styles.resultActions}>
                        <TouchableOpacity style={styles.primaryDoneBtn} onPress={resetForm}>
                            <LinearGradient colors={['#4FC3F7', '#1A237E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradientBtn}>
                                <Text style={styles.primaryDoneText}>New Payment</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.secondaryHistoryBtn} onPress={() => navigation.navigate('Home')}>
                            <MaterialCommunityIcons name="home" size={20} color="#4FC3F7" style={{ marginRight: 8 }} />
                            <Text style={styles.secondaryHistoryText}>Go Home</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.secondaryHistoryBtn} onPress={() => navigation.navigate('History')}>
                            <MaterialCommunityIcons name="history" size={20} color="#888" style={{ marginRight: 8 }} />
                            <Text style={styles.secondaryHistoryText}>View History</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </View>
        );
    }

    // ═══════════════════════════════════════════════════
    // MAIN PAYMENT FORM
    // ═══════════════════════════════════════════════════
    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0A0A1A" />
            <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
                <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

                    {/* Type Header Badge */}
                    <View style={styles.typeHeader}>
                        <View style={[styles.typeBadge, { backgroundColor: config.color + '15' }]}>
                            <MaterialCommunityIcons name={config.icon} size={22} color={config.color} />
                            <Text style={[styles.typeTitle, { color: config.color }]}>{config.title}</Text>
                        </View>
                    </View>

                    {/* Step 1: Receiver Details (skipped for Self) */}
                    {step >= 1 && payType !== 'self' && config.fields.length > 0 && (
                        <View style={styles.inputSection}>
                            <Text style={styles.inputLabel}>RECIPIENT DETAILS</Text>
                            {config.fields.map(field => (
                                <View key={field.key} style={styles.inputWrapper}>
                                    <MaterialCommunityIcons name={field.icon} size={22} color={config.color} style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.textInput}
                                        placeholder={field.placeholder}
                                        placeholderTextColor="#444"
                                        value={fieldValues[field.key] || ''}
                                        onChangeText={(v) => updateField(field.key, v)}
                                        editable={step === 1}
                                        keyboardType={field.keyboardType || 'default'}
                                        autoCapitalize={field.autoCapitalize || 'sentences'}
                                    />
                                </View>
                            ))}
                            {step === 1 && (
                                <TouchableOpacity style={styles.actionBtn} onPress={proceedToAmount}>
                                    <LinearGradient colors={['#1A237E', '#4A148C']} style={styles.gradientBtn}>
                                        <Text style={styles.actionBtnText}>Continue</Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                            )}
                        </View>
                    )}

                    {/* Self Transfer Info */}
                    {payType === 'self' && step >= 2 && (
                        <View style={styles.selfInfoCard}>
                            <MaterialCommunityIcons name="account-check" size={32} color="#00C853" />
                            <View style={{ marginLeft: 12 }}>
                                <Text style={styles.selfName}>{selfName || 'Loading...'}</Text>
                                <Text style={styles.selfLabel}>Transfer to your own account</Text>
                            </View>
                        </View>
                    )}

                    {/* Step 2: Amount */}
                    {step >= 2 && (
                        <View style={styles.inputSection}>
                            <Text style={styles.inputLabel}>AMOUNT</Text>
                            <View style={styles.amountDisplayRow}>
                                <Text style={styles.currencySymbol}>₹</Text>
                                <TextInput
                                    style={styles.amountInput}
                                    placeholder="0"
                                    placeholderTextColor="#222"
                                    keyboardType="numeric"
                                    value={amount}
                                    onChangeText={setAmount}
                                    autoFocus={step === 2}
                                    editable={step === 2}
                                />
                            </View>
                            <View style={styles.chipsRow}>
                                {['500', '1000', '2000', '5000'].map(val => (
                                    <TouchableOpacity key={val} style={styles.chip} onPress={() => step === 2 && fetchRouting(val)}>
                                        <Text style={styles.chipText}>+₹{val}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            {step === 2 && (
                                <TouchableOpacity style={[styles.actionBtn, loading && { opacity: 0.6 }]} onPress={() => fetchRouting(amount)} disabled={loading}>
                                    <LinearGradient colors={['#1A237E', '#4A148C']} style={styles.gradientBtn}>
                                        <Text style={styles.actionBtnText}>{loading ? 'Finding Routes...' : 'Check Safest Routes'}</Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                            )}
                        </View>
                    )}

                    {/* Step 3: Routing with Risk Score */}
                    {step === 3 && recommendations.length > 0 && (
                        <View style={styles.routingSection}>
                            <View style={styles.routingHeader}>
                                <MaterialCommunityIcons name="shield-star" size={24} color="#4FC3F7" />
                                <Text style={styles.routingTitle}>Smart Routing</Text>
                            </View>
                            <Text style={styles.routingSubtitle}>Choose the safest channel for your payment</Text>

                            {/* Smart Scheduler Suggestion */}
                            {recommendations[0]?.bestTimeToday && (
                                <View style={styles.schedulerCard}>
                                    <View style={styles.schedulerHeader}>
                                        <MaterialCommunityIcons name="brain" size={20} color="#FFD600" />
                                        <Text style={styles.schedulerTitle}>🧠 Smart Suggestion</Text>
                                    </View>
                                    <Text style={styles.schedulerBody}>Peak hours detected. Best time to pay: <Text style={{ color: '#00C853', fontWeight: 'bold' }}>{recommendations[0].bestTimeToday}</Text> (success rate ~99%)</Text>
                                    <Text style={styles.schedulerNote}>You can still pay now — routes below are live.</Text>
                                </View>
                            )}

                            {recommendations.map((item, idx) => {
                                const isSelected = selectedOption === item;
                                const rColor = getRiskColor(item.riskLevel);
                                const scoreColor = (item.shieldScore || 0) >= 85 ? '#00C853' : (item.shieldScore || 0) >= 60 ? '#FFD600' : '#FF1744';
                                return (
                                    <TouchableOpacity
                                        key={idx}
                                        style={[styles.routeCard, isSelected && styles.selectedRoute]}
                                        onPress={() => setSelectedOption(item)}
                                    >
                                        <View style={styles.routeTop}>
                                            <View style={styles.bankTag}>
                                                <MaterialCommunityIcons name="bank-check" size={16} color="#4FC3F7" />
                                                <Text style={styles.bankTagText}>{item.bank}</Text>
                                            </View>
                                            <View style={[styles.riskTag, { backgroundColor: rColor + '15' }]}>
                                                <Text style={[styles.riskTagText, { color: rColor }]}>{item.riskLevel} RISK</Text>
                                            </View>
                                        </View>

                                        {/* Shield Score + Stats Row */}
                                        <View style={styles.shieldRow}>
                                            <View style={[styles.shieldScoreCircle, { borderColor: scoreColor }]}>
                                                <Text style={[styles.shieldScoreNum, { color: scoreColor }]}>{item.shieldScore || '—'}</Text>
                                                <Text style={styles.shieldScoreLabel}>SHIELD</Text>
                                            </View>
                                            <View style={styles.statsCol}>
                                                <View style={styles.statItem}>
                                                    <MaterialCommunityIcons name="check-circle" size={14} color="#00C853" />
                                                    <Text style={styles.statText}>Success: <Text style={{ color: '#00C853', fontWeight: 'bold' }}>{item.successRate || '—'}%</Text></Text>
                                                </View>
                                                <View style={styles.statItem}>
                                                    <MaterialCommunityIcons name="speedometer" size={14} color="#4FC3F7" />
                                                    <Text style={styles.statText}>Speed: <Text style={{ color: '#4FC3F7', fontWeight: 'bold' }}>{item.avgSpeed || '—'}</Text></Text>
                                                </View>
                                                <View style={styles.statItem}>
                                                    <MaterialCommunityIcons name="swap-horizontal" size={14} color="#888" />
                                                    <Text style={styles.statText}>Channel: {item.channel}</Text>
                                                </View>
                                            </View>
                                        </View>

                                        <Text style={styles.routeReason}>{item.reason}</Text>
                                        {isSelected && <MaterialCommunityIcons name="check-circle" size={24} color="#4FC3F7" style={styles.selectionIcon} />}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}
                </Animated.View>
                <View style={{ height: 120 }} />
            </ScrollView>

            {step === 3 && selectedOption && (
                <View style={styles.footerSticky}>
                    <Text style={styles.payPreview}>Paying {getReceiverName()} via {selectedOption.bank} {selectedOption.channel}</Text>
                    <TouchableOpacity style={styles.payBtn} onPress={handlePay}>
                        <LinearGradient colors={['#4FC3F7', '#1A237E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.payGradient}>
                            <Text style={styles.payBtnText}>PROCEED TO PAY ₹{parseFloat(amount).toLocaleString('en-IN')}</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0A0A1A' },
    scroll: { flex: 1, paddingHorizontal: 20 },

    typeHeader: { marginTop: 20, marginBottom: 10, alignItems: 'flex-start' },
    typeBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    },
    typeTitle: { fontSize: 14, fontWeight: 'bold' },

    inputSection: { marginTop: 20, marginBottom: 20 },
    inputLabel: { color: '#555', fontSize: 11, fontWeight: 'bold', letterSpacing: 1, marginBottom: 12 },
    inputWrapper: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#161625',
        borderRadius: 16, paddingHorizontal: 16, marginBottom: 12, borderWidth: 1, borderColor: '#1E1E2E'
    },
    inputIcon: { marginRight: 12 },
    textInput: { flex: 1, height: 56, color: '#FFF', fontSize: 16 },

    selfInfoCard: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: '#161625',
        borderRadius: 20, padding: 20, marginTop: 20, marginBottom: 10,
        borderWidth: 1, borderColor: '#00C85330',
    },
    selfName: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    selfLabel: { color: '#888', fontSize: 12, marginTop: 2 },

    amountDisplayRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 10, borderBottomWidth: 1, borderBottomColor: '#1E1E2E' },
    currencySymbol: { fontSize: 40, color: '#4FC3F7', fontWeight: 'bold', marginRight: 10 },
    amountInput: { flex: 1, fontSize: 48, fontWeight: 'bold', color: '#FFF' },

    chipsRow: { flexDirection: 'row', gap: 10, marginBottom: 25 },
    chip: { backgroundColor: '#1E1E2E', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#333' },
    chipText: { color: '#AAA', fontSize: 13 },

    actionBtn: { height: 56, borderRadius: 16, overflow: 'hidden', marginTop: 10 },
    gradientBtn: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    actionBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },

    routingSection: { marginTop: 20 },
    routingHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
    routingTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
    routingSubtitle: { fontSize: 13, color: '#666', marginBottom: 20 },

    routeCard: {
        backgroundColor: '#161625', borderRadius: 20, padding: 18, marginBottom: 12,
        borderWidth: 1.5, borderColor: '#1E1E2E'
    },
    selectedRoute: { borderColor: '#4FC3F7', backgroundColor: 'rgba(79,195,247,0.05)' },
    routeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    bankTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    bankTagText: { color: '#AAA', fontSize: 13, fontWeight: 'bold' },
    riskTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    riskTagText: { fontSize: 10, fontWeight: 'bold' },
    routeBottom: { flexDirection: 'column', gap: 2 },
    channelName: { color: '#FFF', fontSize: 15, fontWeight: '600' },
    routeReason: { color: '#888', fontSize: 11, marginTop: 4 },
    selectionIcon: { position: 'absolute', top: 14, right: 14 },

    // Shield Score + Stats
    shieldRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 6, gap: 14 },
    shieldScoreCircle: {
        width: 56, height: 56, borderRadius: 28, borderWidth: 3,
        alignItems: 'center', justifyContent: 'center', backgroundColor: '#0A0A1A',
    },
    shieldScoreNum: { fontSize: 18, fontWeight: 'bold' },
    shieldScoreLabel: { color: '#666', fontSize: 7, fontWeight: 'bold', letterSpacing: 1 },
    statsCol: { flex: 1, gap: 5 },
    statItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    statText: { color: '#999', fontSize: 12 },

    // Smart Scheduler Card
    schedulerCard: {
        backgroundColor: '#1A1A0A', borderRadius: 14, padding: 14, marginBottom: 14,
        borderWidth: 1, borderColor: '#FFD60033',
    },
    schedulerHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
    schedulerTitle: { color: '#FFD600', fontSize: 13, fontWeight: 'bold' },
    schedulerBody: { color: '#CCC', fontSize: 12, lineHeight: 18 },
    schedulerNote: { color: '#666', fontSize: 10, marginTop: 6, fontStyle: 'italic' },

    footerSticky: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        padding: 16, backgroundColor: '#0A0A1A',
        borderTopWidth: 1, borderTopColor: '#1E1E35',
    },
    payPreview: { color: '#888', fontSize: 11, textAlign: 'center', marginBottom: 8 },
    payBtn: { borderRadius: 16, overflow: 'hidden' },
    payGradient: { paddingVertical: 16, alignItems: 'center' },
    payBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 },

    // Results
    resultContainer: { flex: 1, backgroundColor: '#0A0A1A' },
    resultScroll: { padding: 20, paddingTop: 60 },
    resultIcon: { alignItems: 'center', marginBottom: 10 },
    resultHeader: { alignItems: 'center', marginTop: 20, marginBottom: 30 },
    resultIconBg: { width: 140, height: 140, borderRadius: 70, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    resultTitle: { color: '#FFF', fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginBottom: 6 },
    resultAmount: { fontSize: 48, fontWeight: 'bold', color: '#FFF' },
    resultReceiver: { fontSize: 16, color: '#888', marginTop: 5 },
    resultTxnId: { color: '#555', fontSize: 10, fontFamily: 'monospace', textAlign: 'center', marginBottom: 16 },
    resultMsg: { color: '#AAA', fontSize: 13, textAlign: 'center', lineHeight: 22, marginBottom: 25, paddingHorizontal: 10 },

    messageCard: { width: '100%', padding: 20, borderRadius: 20, marginBottom: 25 },
    messageText: { color: '#CCC', fontSize: 15, lineHeight: 22, textAlign: 'center' },
    txnId: { color: '#555', fontSize: 11, textAlign: 'center', marginTop: 10 },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#1E1E2E' },
    detailLabel: { color: '#666', fontSize: 12 },
    detailValue: { color: '#AAA', fontSize: 12, fontWeight: 'bold' },

    timelineSection: { backgroundColor: '#0F0F22', borderRadius: 16, padding: 16, marginBottom: 20 },
    timelineTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 16 },
    timelineStep: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
    timelineRow: { flexDirection: 'row', marginBottom: 10 },
    timelineLine: { width: 30, alignItems: 'center' },
    timelineDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
    timelineConnector: { width: 2, flex: 1, backgroundColor: '#1E1E2E', marginVertical: 4 },
    timelineContent: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
    timelineLabel: { color: '#AAA', fontSize: 13 },
    timelineTime: { color: '#555', fontSize: 11 },

    shieldInfoBox: {
        flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(79,195,247,0.1)',
        paddingHorizontal: 20, paddingVertical: 12, borderRadius: 15, marginBottom: 30
    },
    shieldInfoText: { color: '#4FC3F7', fontSize: 12, fontWeight: '500', flex: 1 },

    resultActions: { width: '100%', gap: 12 },
    primaryDoneBtn: { height: 60, borderRadius: 18, overflow: 'hidden' },
    primaryDoneText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    secondaryHistoryBtn: {
        height: 52, borderRadius: 18, justifyContent: 'center', alignItems: 'center',
        borderWidth: 1, borderColor: '#1E1E2E', flexDirection: 'row',
    },
    secondaryHistoryText: { color: '#888', fontSize: 15 },
});

export default PaymentScreen;
