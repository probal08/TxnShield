import axios from 'axios';

// ============================================================
// TRY BOTH IPs IF ONE FAILS:
// Option A: 10.160.232.195 (Current)
// Option B: 192.168.x.x (Home WiFi)
// ============================================================
const BASE_URL = 'http://10.160.232.195:3000';

const api = axios.create({
    baseURL: BASE_URL,
    timeout: 8000,
});

// Add a response interceptor for logging
api.interceptors.response.use(
    (response) => response,
    (error) => {
        console.log('API Error:', error.message);
        return Promise.reject(error);
    }
);

// ─── Core APIs ──────────────────────────────────────────────────────
export const getHealth = async () => {
    const res = await api.get('/health');
    return res.data;
};

export const getRecommendations = async (amount) => {
    const res = await api.get('/recommend', { params: { amount } });
    return res.data;
};

export const makePayment = async (amount, bank, channel, receiverName) => {
    const res = await api.post('/pay', { amount, bank, channel, receiverName });
    return res.data;
};

export const getTransactions = async () => {
    const res = await api.get('/transactions');
    return res.data;
};

export const getWallet = async () => {
    const res = await api.get('/wallet');
    return res.data;
};

export const resetWallet = async () => {
    const res = await api.post('/wallet/reset');
    return res.data;
};

// ─── Disputes ───────────────────────────────────────────────────────
export const getDisputes = async () => {
    const res = await api.get('/disputes');
    return res.data;
};

export const fileDispute = async (data) => {
    const res = await api.post('/dispute', data);
    return res.data;
};

// ─── v2: New Smart Features ─────────────────────────────────────────

/** Log any issue: ATM failed, double debit, wrong transfer, fraud, etc. */
export const logIssue = async ({ amount, bank, issueType, details }) => {
    const res = await api.post('/log-issue', { amount, bank, issueType, details });
    return res.data;
};

/** Request reversal for wrong-person payment */
export const requestReversal = async (txnId, reason) => {
    const res = await api.post('/request-reversal', { txnId, reason });
    return res.data;
};

/** Get smart alerts (bank health, anomalies, time-based) */
export const getAlerts = async () => {
    const res = await api.get('/alerts');
    return res.data;
};

// ─── Admin ──────────────────────────────────────────────────────────
export const toggleBank = async (bank) => {
    const res = await api.post('/admin/toggle-bank', { bank });
    return res.data;
};
