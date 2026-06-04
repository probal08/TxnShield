const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const db = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());

// Request logger
app.use((req, res, next) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
    next();
});

// ============================================================
// MOCK BANK SIMULATOR — Controls which banks are up/down
// ============================================================
const bankState = {
    SBI: { up: true },
    HDFC: { up: true },
    ICICI: { up: true },
};

// ============================================================
// HEALTH + RECOMMENDATIONS
// ============================================================
const { getRecommendation, bankStats } = require('./router');

app.get('/health', (req, res) => {
    const health = {};
    for (const bank in bankState) {
        const stats = bankStats[bank];
        const upiStats = stats?.UPI || { failureRate: 0, avgLatency: 0 };
        health[bank] = {
            up: bankState[bank].up,
            failureRate: bankState[bank].up ? upiStats.failureRate : 1.0,
            avgLatency: bankState[bank].up ? upiStats.avgLatency : 9999,
        };
    }
    res.json(health);
});

app.get('/recommend', (req, res) => {
    const amount = parseFloat(req.query.amount) || 1000;
    // CRITICAL: Pass live bankState so router uses real-time health data
    const results = getRecommendation(amount, bankState);
    // Filter out banks that are fully offline
    const filtered = results.filter(r => bankState[r.bank]?.up !== false);
    res.json(filtered);
});

// ============================================================
// WALLET
// ============================================================
app.get('/wallet', (req, res) => {
    db.get('SELECT * FROM users WHERE id = 1', (err, row) => {
        if (err || !row) {
            return res.json({ balance: 10000, name: 'User' });
        }
        res.json({ balance: row.balance, name: row.name || 'User' });
    });
});

app.post('/wallet/reset', (req, res) => {
    db.run('UPDATE users SET balance = 10000 WHERE id = 1', (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, balance: 10000 });
    });
});

// ============================================================
// PAYMENT — Saga Pattern with Proof Vault
// ============================================================
app.post('/pay', (req, res) => {
    const { amount, bank, channel, receiverName } = req.body;
    const txnId = 'TXN' + Date.now() + Math.floor(Math.random() * 10000);

    // ─── Capture Proof Snapshot ───────────────────────────────────
    const proofSnapshot = {
        capturedAt: new Date().toISOString(),
        bankHealth: { ...bankState },
        routingDecision: { bank, channel, reason: `Selected by user/TxnShield` },
        amount,
        receiverName,
    };

    // ─── Saga Step 1: Pre-check bank health ──────────────────────
    const sagaSteps = [];
    const step1Time = new Date().toLocaleTimeString();

    if (!bankState[bank] || !bankState[bank].up) {
        sagaSteps.push({ label: 'Pre-Check: Bank Health', time: step1Time, success: false });
        proofSnapshot.sagaSteps = sagaSteps;
        proofSnapshot.outcome = 'BLOCKED_BY_SHIELD';

        db.run(
            `INSERT INTO transactions (txn_id, user_id, amount, bank, channel, receiver_name, status) VALUES (?,?,?,?,?,?,?)`,
            [txnId, 1, amount, bank, channel, receiverName || 'Recipient', 'BLOCKED_BY_SHIELD'],
            () => {
                return res.json({
                    success: false,
                    blocked: true,
                    data: {
                        txnId,
                        message: `🛡️ TxnShield BLOCKED this payment!\n\n${bank} is currently DOWN. Your ₹${amount} is safe — no money was deducted.\n\nSaga compensation prevented a stuck transaction.`,
                    },
                    sagaSteps,
                    proof: proofSnapshot,
                });
            }
        );
        return;
    }

    sagaSteps.push({ label: 'Pre-Check: Bank Health', time: step1Time, success: true });

    // ─── Saga Step 2: Debit wallet ───────────────────────────────
    const step2Time = new Date().toLocaleTimeString();
    db.get('SELECT balance FROM users WHERE id = 1', (err, row) => {
        if (err || !row || row.balance < amount) {
            sagaSteps.push({ label: 'Debit Wallet', time: step2Time, success: false });
            proofSnapshot.sagaSteps = sagaSteps;
            proofSnapshot.outcome = 'INSUFFICIENT_FUNDS';
            return res.json({
                success: false,
                data: { txnId, message: 'Insufficient balance.' },
                sagaSteps,
                proof: proofSnapshot,
            });
        }

        sagaSteps.push({ label: 'Debit Wallet', time: step2Time, success: true });

        db.run('UPDATE users SET balance = balance - ? WHERE id = 1', [amount], () => {
            // Record debit for saga compensation
            db.run(
                `INSERT INTO transactions (txn_id, user_id, amount, bank, channel, receiver_name, status) VALUES (?,?,?,?,?,?,?)`,
                [txnId, 1, amount, bank, channel, receiverName || 'Recipient', 'WALLET_DEBITED']
            );

            // ─── Saga Step 3: Simulate bank processing ──────────
            const step3Time = new Date().toLocaleTimeString();
            const stats = bankStats[bank]?.[channel] || { failureRate: 0.05 };
            const shouldFail = Math.random() < stats.failureRate;

            if (shouldFail) {
                // ─── Saga COMPENSATION: Refund ───────────────────
                sagaSteps.push({ label: `Send to ${bank} (${channel})`, time: step3Time, success: false });
                const step4Time = new Date().toLocaleTimeString();
                sagaSteps.push({ label: 'Saga Compensation: Auto-Refund', time: step4Time, success: true });

                db.run('UPDATE users SET balance = balance + ? WHERE id = 1', [amount]);
                db.run('UPDATE transactions SET status = ? WHERE txn_id = ?', ['REFUNDED', txnId]);

                proofSnapshot.sagaSteps = sagaSteps;
                proofSnapshot.outcome = 'REFUNDED';

                return res.json({
                    success: false,
                    data: {
                        txnId,
                        message: `Transaction failed at ${bank}.\n\nSaga compensation triggered — ₹${amount} auto-refunded to your wallet.\n\nWithout TxnShield, this money would be stuck for up to 5 days.`,
                    },
                    sagaSteps,
                    proof: proofSnapshot,
                });
            }

            // ─── SUCCESS ─────────────────────────────────────────
            sagaSteps.push({ label: `Send to ${bank} (${channel})`, time: step3Time, success: true });
            const step4Time = new Date().toLocaleTimeString();
            sagaSteps.push({ label: 'Credit to Receiver', time: step4Time, success: true });

            db.run('UPDATE transactions SET status = ? WHERE txn_id = ?', ['SUCCESS', txnId]);

            proofSnapshot.sagaSteps = sagaSteps;
            proofSnapshot.outcome = 'SUCCESS';

            return res.json({
                success: true,
                data: {
                    txnId,
                    message: `₹${amount} sent to ${receiverName || 'Recipient'} via ${bank} ${channel}.\n\nTxnShield verified bank health before processing.`,
                },
                sagaSteps,
                proof: proofSnapshot,
            });
        });
    });
});

// ============================================================
// TRANSACTIONS
// ============================================================
app.get('/transactions', (req, res) => {
    db.all('SELECT * FROM transactions ORDER BY timestamp DESC LIMIT 50', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

// ============================================================
// LOG ISSUE (ATM, Double Debit, Wrong Transfer, Refund, Fraud)
// ============================================================
app.post('/log-issue', (req, res) => {
    const { amount, bank, issueType, details } = req.body;
    const txnId = 'ISSUE' + Date.now() + Math.floor(Math.random() * 10000);
    const receiverName = details || issueType || 'Manual Report';

    // Map issue types to trackable status
    const statusMap = {
        'atm_failed': 'REFUNDED',
        'double_debit': 'REFUNDED',
        'wrong_transfer': 'REFUNDED',
        'refund_pending': 'REFUNDED',
        'fraud': 'BLOCKED_BY_SHIELD',
    };
    const status = statusMap[issueType] || 'REFUNDED';

    db.run(
        `INSERT INTO transactions (txn_id, user_id, amount, bank, channel, receiver_name, status) VALUES (?,?,?,?,?,?,?)`,
        [txnId, 1, amount, bank || 'Unknown', issueType || 'MANUAL', receiverName, status],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, txnId, message: `Issue logged. Tracking ID: ${txnId}` });
        }
    );
});

// ============================================================
// REQUEST REVERSAL (Wrong person paid)
// ============================================================
app.post('/request-reversal', (req, res) => {
    const { txnId, reason } = req.body;

    db.run(
        `INSERT INTO disputes (txn_id, user_id, status, reason) VALUES (?,?,?,?)`,
        [txnId, 1, 'REVERSAL_REQUESTED', reason || 'Wrong recipient'],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({
                success: true,
                message: 'Reversal request submitted. If unresolved in 48 hours, it will auto-escalate to NPCI arbitration.',
                disputeId: this.lastID,
            });
        }
    );
});

// ============================================================
// SMART ALERTS — uses live bankState, consistent with /health
// ============================================================
app.get('/alerts', (req, res) => {
    const alerts = [];

    // Bank health alerts — using live state
    for (const bank in bankState) {
        if (!bankState[bank].up) {
            alerts.push({
                type: 'health_warning',
                icon: 'bank-off',
                title: `${bank} is DOWN`,
                message: `🔴 ${bank} is currently offline. Avoid payments via ${bank} until restored.`,
            });
        } else {
            const stats = bankStats[bank]?.UPI;
            if (stats && stats.failureRate > 0.08) {
                alerts.push({
                    type: 'health_warning',
                    icon: 'alert-circle',
                    title: `${bank} High Failure Rate`,
                    message: `⚠️ ${bank} UPI has ${Math.round(stats.failureRate * 100)}% failure rate. Use IMPS or another bank.`,
                });
            }
        }
    }

    // Time-based alerts — covering all peak hours
    const hour = new Date().getHours();
    if (hour >= 9 && hour <= 11) {
        alerts.push({
            type: 'time_suggestion',
            icon: 'clock-alert',
            title: 'Morning Peak',
            message: '🕘 Peak hours (9-11 AM). Payments may be slower. Best time: 12-5 AM.',
        });
    } else if (hour >= 13 && hour <= 15) {
        alerts.push({
            type: 'time_suggestion',
            icon: 'clock-alert',
            title: 'Afternoon Rush',
            message: '🕐 Post-lunch peak detected. Consider scheduling large payments for after 6 PM.',
        });
    } else if (hour >= 18 && hour <= 21) {
        alerts.push({
            type: 'time_suggestion',
            icon: 'clock-alert',
            title: 'Evening Rush',
            message: '🌙 Evening peak hours. Success rates dip slightly. Late night (12-5 AM) is optimal.',
        });
    } else if (hour >= 22 || hour <= 5) {
        alerts.push({
            type: 'time_suggestion',
            icon: 'clock-check',
            title: 'Optimal Time',
            message: '✅ Low traffic window! This is the best time to make large payments.',
        });
    }

    res.json(alerts);
});

// ============================================================
// DISPUTES
// ============================================================
app.get('/disputes', (req, res) => {
    db.all('SELECT * FROM disputes WHERE user_id = 1 ORDER BY timestamp DESC', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.post('/dispute', (req, res) => {
    const { txnId, amount, bank, reason } = req.body;
    db.run(
        `INSERT INTO disputes (txn_id, user_id, status, amount, bank, reason) VALUES (?,?,?,?,?,?)`,
        [txnId, 1, 'FILED', amount, bank, reason],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, disputeId: this.lastID });
        }
    );
});

// ============================================================
// ADMIN (Demo Controls)
// ============================================================
app.post('/admin/toggle-bank', (req, res) => {
    const { bank } = req.body;
    if (bankState[bank]) {
        bankState[bank].up = !bankState[bank].up;
        console.log(`🔧 ${bank} is now ${bankState[bank].up ? 'ONLINE ✅' : 'OFFLINE ❌'}`);
    }
    res.json(bankState);
});

// ============================================================
// INIT — Ensure default user exists
// ============================================================
db.get('SELECT * FROM users WHERE id = 1', (err, row) => {
    if (!row) {
        db.run('INSERT INTO users (name, balance) VALUES (?, ?)', ['Praba', 10000]);
    }
});

// ============================================================
// START SERVER
// ============================================================
app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🛡️  TxnShield Backend running on http://0.0.0.0:${PORT}`);
    console.log(`    Access from phone: http://<YOUR_IP>:${PORT}\n`);
});
