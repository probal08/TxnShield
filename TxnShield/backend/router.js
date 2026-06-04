// ─── Base Bank Statistics (historical averages) ────────────────────────────────
// These are the BASELINE stats. Live bank state (up/down) from server.js
// overrides these at runtime to ensure consistency across the entire app.
const bankStats = {
    'SBI': {
        'UPI': { failureRate: 0.15, avgLatency: 200, dailyVolume: 450000 },
        'IMPS': { failureRate: 0.01, avgLatency: 800, dailyVolume: 120000 },
        'NEFT': { failureRate: 0.02, avgLatency: 3000, dailyVolume: 80000 }
    },
    'HDFC': {
        'UPI': { failureRate: 0.02, avgLatency: 150, dailyVolume: 380000 },
        'IMPS': { failureRate: 0.01, avgLatency: 600, dailyVolume: 95000 },
        'NEFT': { failureRate: 0.01, avgLatency: 2500, dailyVolume: 70000 }
    },
    'ICICI': {
        'UPI': { failureRate: 0.05, avgLatency: 180, dailyVolume: 310000 },
        'IMPS': { failureRate: 0.03, avgLatency: 700, dailyVolume: 85000 },
        'NEFT': { failureRate: 0.02, avgLatency: 2800, dailyVolume: 60000 }
    },
};

// ─── Peak hours simulation (salary days, festival load) ─────────────────────────
function getTimeFactor() {
    const hour = new Date().getHours();
    if (hour >= 9 && hour <= 11) return 1.3;   // Morning rush
    if (hour >= 13 && hour <= 15) return 1.2;  // Post-lunch
    if (hour >= 18 && hour <= 20) return 1.1;  // Evening
    if (hour >= 0 && hour <= 5) return 0.7;    // Low traffic — best time
    return 1.0;
}

// ─── Shield Score + Success Rate Calculator ─────────────────────────────────────
// NOW USES LIVE failure rate (from bank state) instead of hardcoded stats
function calculateShieldScore(baseStats, amount, timeFactor, bankIsUp) {
    // CRITICAL: If bank is DOWN, override failure rate to 100%
    const liveFailureRate = bankIsUp ? baseStats.failureRate : 1.0;
    const liveLatency = bankIsUp ? baseStats.avgLatency : 9999;

    const adjustedFailure = Math.min(1, liveFailureRate * timeFactor);
    const successRate = Math.round((1 - adjustedFailure) * 1000) / 10; // e.g. 98.5%

    let score = 100;
    score -= (adjustedFailure * 100 * 2);       // Heavy penalty for failure rate
    score -= (liveLatency / 1000);               // Penalty for latency
    if (amount > 20000) score -= 5;              // High-value risk premium
    if (!bankIsUp) score = 0;                    // Bank is DOWN = score = 0
    score = Math.max(0, Math.min(100, Math.round(score)));

    // Risk level — consistent with /health endpoint logic
    let riskLevel = 'LOW';
    if (!bankIsUp || adjustedFailure > 0.10) riskLevel = 'HIGH';
    else if (adjustedFailure > 0.04) riskLevel = 'MEDIUM';

    return {
        shieldScore: score,
        successRate,
        riskLevel,
        avgSpeed: bankIsUp ? (liveLatency / 1000).toFixed(1) + 's' : '∞',
        avgLatencyMs: liveLatency,
        liveFailureRate: adjustedFailure,
    };
}

// ─── Recommendation Engine ──────────────────────────────────────────────────────
// NOW ACCEPTS liveBankState from server.js to ensure consistency
function getRecommendation(amount, liveBankState) {
    const timeFactor = getTimeFactor();
    let recommendations = [];

    for (const bank in bankStats) {
        const bankIsUp = liveBankState?.[bank]?.up !== false;

        for (const channel in bankStats[bank]) {
            const baseStats = bankStats[bank][channel];
            const { shieldScore, successRate, riskLevel, avgSpeed, avgLatencyMs, liveFailureRate } =
                calculateShieldScore(baseStats, amount, timeFactor, bankIsUp);

            // Specific penalty: UPI cap risk
            let finalScore = shieldScore;
            if (channel === 'UPI' && amount > 20000) finalScore -= 30;

            recommendations.push({
                bank,
                channel,
                score: Math.max(0, finalScore),
                shieldScore: Math.max(0, finalScore),
                successRate,
                riskLevel,
                avgSpeed,
                risk: Math.round(liveFailureRate * 100) + '%',
                reason: !bankIsUp
                    ? '🔴 Bank is DOWN — payment will fail'
                    : riskLevel === 'HIGH'
                        ? '⚠️ High failure rate — proceed with caution'
                        : riskLevel === 'MEDIUM'
                            ? '🟡 Moderate risk — monitor closely'
                            : '✅ Stable — recommended route',
                bestTimeToday: timeFactor > 1 ? '2:00 AM' : null,
                currentTimeFactor: timeFactor,
                bankStatus: bankIsUp ? 'ONLINE' : 'OFFLINE',
            });
        }
    }

    recommendations.sort((a, b) => b.score - a.score);
    return recommendations;
}

module.exports = { getRecommendation, bankStats };
