import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import HomeScreen from './screens/HomeScreen';
import PaymentScreen from './screens/PaymentScreen';
import HistoryScreen from './screens/HistoryScreen';
import AdminScreen from './screens/AdminScreen';
import BankStatusScreen from './screens/BankStatusScreen';
import HowItWorksScreen from './screens/HowItWorksScreen';
import GrievanceScreen from './screens/GrievanceScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const screenOptions = {
    headerStyle: { backgroundColor: '#0A0A1A', elevation: 0, shadowOpacity: 0 },
    headerTintColor: '#4FC3F7',
    headerTitleStyle: { fontWeight: 'bold', color: '#FFF' },
};

function MainTabs() {
    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerShown: true,
                headerStyle: { backgroundColor: '#0A0A1A', elevation: 0, borderBottomWidth: 1, borderBottomColor: '#1E1E2E' },
                headerTintColor: '#4FC3F7',
                tabBarStyle: {
                    backgroundColor: '#0A0A1A',
                    borderTopColor: '#1E1E2E',
                    paddingBottom: 5,
                    height: 60,
                    elevation: 10,
                    shadowOpacity: 0.1
                },
                tabBarActiveTintColor: '#4FC3F7',
                tabBarInactiveTintColor: '#555',
                tabBarIcon: ({ color, size }) => {
                    let iconName;
                    if (route.name === 'Home') iconName = 'shield-home';
                    else if (route.name === 'Pay') iconName = 'send';
                    else if (route.name === 'History') iconName = 'history';
                    else if (route.name === 'Track') iconName = 'shield-alert';
                    else if (route.name === 'Status') iconName = 'bank-check';
                    return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
                },
            })}
        >
            <Tab.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
            <Tab.Screen name="Pay" component={PaymentScreen} options={{ title: 'Protect Pay' }} />
            <Tab.Screen name="History" component={HistoryScreen} options={{ title: 'Transactions' }} />
            <Tab.Screen name="Track" component={GrievanceScreen} options={{ title: 'Money Tracker' }} />
            <Tab.Screen name="Status" component={BankStatusScreen} options={{ title: 'Live Health' }} />
        </Tab.Navigator>
    );
}

export default function App() {
    return (
        <NavigationContainer>
            <Stack.Navigator screenOptions={screenOptions}>
                <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
                <Stack.Screen name="HowItWorks" component={HowItWorksScreen} options={{ title: 'How It Works' }} />
                <Stack.Screen name="Admin" component={AdminScreen} options={{ title: 'Demo Panel' }} />
            </Stack.Navigator>
        </NavigationContainer>
    );
}
