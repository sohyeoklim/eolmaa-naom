import React from 'react';
import {Stack,useLocalSearchParams} from 'expo-router';
import AccountPages,{pageTitles} from '../../src/screens/AccountPages';
import {ServicePage} from '../../src/screens/service-ui';
export default function Route(){const {section}=useLocalSearchParams<{section:string}>();return <><Stack.Screen options={{title:(pageTitles as Record<string,string>)[section]||'마이페이지'}}/><ServicePage><AccountPages section={section}/></ServicePage></>;}
