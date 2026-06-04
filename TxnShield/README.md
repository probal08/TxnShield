# 🛡️ TxnShield Project Setup Guide

Your project is fully coded! Follow these simple steps to run it.

## 1. Start the Backend Server
This simulates the banks, wallet, and NPCI logic.

1. Open a terminal.
2. Navigate to the backend folder:
   ```bash
   cd TxnShield/backend
   ```
3. Install dependencies (if not already done):
   ```bash
   npm install
   ```
4. Start the server:
   ```bash
   node server.js
   ```
   You should see: `TxnShield Backend running on http://localhost:3000`

---

## 2. Start the Mobile App
This is your Expo app.

1. Open a **new** terminal.
2. Navigate to the mobile app folder:
   ```bash
   cd TxnShield/mobile-app
   ```
3. **IMPORTANT**: Install the navigation dependencies (run this once):
   ```bash
   npm install axios @react-navigation/native @react-navigation/stack react-native-screens react-native-safe-area-context react-native-gesture-handler
   ```
4. Start the app:
   ```bash
   npx expo start
   ```
5. Scan the QR code with your phone (using Expo Go app) or press `a` to run on Android Emulator.

---

## 3. How to Demo

1. **Check Dashboard**: Value in Wallet should be ₹10,000.
2. **Bank Health**: See the green/red status indicators.
3. **Make Payment**:
   - Go to "Make Payment".
   - Enter `5000`.
   - See "Smart Routing Suggestions".
   - Select a channel and Pay.
4. **Simulate Failure**:
   - In backend terminal, you can simpler toggle failure by editing `server.js` or using Postman to call `/api/admin/toggle-bank`.
   - OR just pick a "High Risk" channel if one appears (randomized in code).

🚀 **Good luck with your presentation!**
