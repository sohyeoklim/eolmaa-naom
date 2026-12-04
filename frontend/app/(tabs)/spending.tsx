import React from 'react';
import Screen from '../../src/features/account/components/Screen';
import SpendingScreen from '../../src/pages/spending/SpendingScreen';
export default function Route() { return <Screen scroll={false}><SpendingScreen/></Screen>; }
